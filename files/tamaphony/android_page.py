#!/usr/bin/env python3
"""Publish and verify the Android download page on GitHub Pages.

The canonical files/tamaphony/android.html is the pending template. A published
page is built only from the matching GitHub release whose APK size and SHA-256
are verified against the actual downloaded APK and BUILD-INFO.json. If the
matching release is not published, the page stays in its pending state.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REPO = "treytomes/tamaphony"
HIDDEN_CSS = "[hidden] { display: none !important; }"
OLD_SIGNER_SHA256 = "c8ff93666f558bdbb89fb9fe77ee26e8c0e9975a2226ff6446a482ae12ffc4e7"
USER_AGENT = "Tamaphony-Android-Page/1.0"


def read_text(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def read_bytes(path):
    with open(path, "rb") as f:
        return f.read()


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def element_tag(html, element_id):
    match = re.search(r'<[^>]*\bid="' + re.escape(element_id) + r'"[^>]*>', html)
    return match.group(0) if match else None


def element_text(html, element_id):
    match = re.search(
        r'<[^>]*\bid="' + re.escape(element_id) + r'"[^>]*>([^<]*)<', html
    )
    return match.group(1).strip() if match else None


def tag_attr(tag, name):
    match = re.search(r'\b' + re.escape(name) + r'="([^"]*)"', tag)
    return match.group(1) if match else None


def has_hidden(tag):
    return bool(re.search(r"\s+hidden(?=[\s>/])", tag))


def set_hidden(html, element_id, hidden):
    match = re.search(r'<[^>]*\bid="' + re.escape(element_id) + r'"[^>]*>', html)
    if not match:
        raise ValueError("android.html is missing #" + element_id)
    tag = re.sub(r"\s+hidden(?=[\s>/])", "", match.group(0))
    if hidden:
        tag = tag[:-1].rstrip() + " hidden>"
    return html[:match.start()] + tag + html[match.end():]


def replace_between(html, pattern, value, label):
    new_html, count = re.subn(pattern, lambda m: m.group(1) + value + m.group(2), html)
    if count != 1:
        raise ValueError("android.html must contain exactly one " + label + " field")
    return new_html


def load_rules(path=None):
    return json.loads(read_text(path or os.path.join(HERE, "rules.json")))


def expected_release(rules, repo=DEFAULT_REPO, tag=None):
    app = rules["facts"]["androidApp"]
    publish = app.get("publish", {})
    version = app["versionName"]
    version_code = app["versionCode"]
    asset = "tamaphony-" + version + ".apk"
    release_tag = "v" + version
    repo = (repo or DEFAULT_REPO).strip()
    if not repo or repo.count("/") != 1:
        raise ValueError("repository must look like owner/name")
    if tag:
        tag = str(tag).strip()
        if tag != release_tag:
            raise ValueError(
                "release tag " + tag + " does not match the current version " + release_tag
            )
    else:
        tag = release_tag
    if publish.get("releaseTag") != release_tag:
        raise ValueError("rules.json publish.releaseTag must match " + release_tag)
    if publish.get("releaseAsset") != asset:
        raise ValueError("rules.json publish.releaseAsset must match " + asset)
    release_url = "https://github.com/" + repo + "/releases/tag/" + tag
    download_url = "https://github.com/" + repo + "/releases/download/" + tag + "/" + asset
    build_info_url = "https://github.com/" + repo + "/releases/download/" + tag + "/BUILD-INFO.json"
    if publish.get("releaseUrl") != release_url:
        raise ValueError("rules.json publish.releaseUrl must match " + release_url)
    if publish.get("downloadUrl") != download_url:
        raise ValueError("rules.json publish.downloadUrl must match " + download_url)
    return {
        "repo": repo,
        "tag": tag,
        "version": version,
        "versionCode": version_code,
        "package": app["package"],
        "asset": asset,
        "releaseUrl": release_url,
        "downloadUrl": download_url,
        "buildInfoUrl": build_info_url,
    }


def validate_page_version(html, rules, expected=None):
    expected = expected or expected_release(rules)
    version = expected["version"]
    asset = expected["asset"]
    if HIDDEN_CSS not in html:
        raise ValueError("android.html must keep the [hidden] visibility rule")
    for token, label in (
        ("Version " + version, "version " + version),
        ("Download Tamaphony " + version + " (APK)", "download label for " + version),
        (asset, "APK file name " + asset),
        (expected["releaseUrl"], "release link " + expected["releaseUrl"]),
        (expected["downloadUrl"], "download link " + expected["downloadUrl"]),
    ):
        if token not in html:
            raise ValueError("android.html is missing the matching " + label)
    tag = element_tag(html, "apkDownload")
    if not tag or tag_attr(tag, "href") != expected["downloadUrl"]:
        raise ValueError("android.html download link must match " + expected["downloadUrl"])
    return expected


def validate_build_info(info, rules, expected=None):
    expected = expected or expected_release(rules)
    if not isinstance(info, dict):
        raise ValueError("BUILD-INFO.json must be a JSON object")
    if info.get("file") != expected["asset"]:
        raise ValueError("BUILD-INFO.json file must match " + expected["asset"])
    if info.get("package") != expected["package"]:
        raise ValueError("BUILD-INFO.json package must match " + expected["package"])
    if info.get("versionName") != expected["version"]:
        raise ValueError("BUILD-INFO.json versionName must match " + expected["version"])
    if info.get("versionCode") != expected["versionCode"]:
        raise ValueError("BUILD-INFO.json versionCode must match version " + str(expected["versionCode"]))
    if not isinstance(info.get("bytes"), int) or info["bytes"] <= 0:
        raise ValueError("BUILD-INFO.json bytes must be a positive integer")
    sha = str(info.get("sha256", ""))
    if not re.fullmatch(r"[0-9a-f]{64}", sha):
        raise ValueError("BUILD-INFO.json sha256 must be 64 lower-case hex characters")
    signer = str(info.get("signerSha256", "")).strip().lower().replace(":", "")
    if not re.fullmatch(r"[0-9a-f]{64}", signer) or signer == OLD_SIGNER_SHA256:
        raise ValueError("BUILD-INFO.json signerSha256 must be a valid non-retired signer")
    configured_signer = str(
        rules["facts"]["androidApp"].get("signing", {}).get("signerSha256", "")
    ).strip().lower().replace(":", "")
    if configured_signer and signer != configured_signer:
        raise ValueError("BUILD-INFO.json signer does not match rules.json")
    expected_signer = os.environ.get("TAMAPHONY_EXPECTED_SIGNER_SHA256", "").strip().lower().replace(":", "")
    if expected_signer and signer != expected_signer:
        raise ValueError("BUILD-INFO.json signer does not match the expected signer")
    if info.get("permissions") != [] or info.get("signingScheme") != "v2":
        raise ValueError("BUILD-INFO.json must record no permissions and the v2 signature scheme")
    return info


def validate_pending_page(html, rules, *, repo=DEFAULT_REPO, tag=None):
    expected = validate_page_version(html, rules, expected_release(rules, repo, tag))
    state = element_text(html, "apkState")
    pending = element_tag(html, "apkPending")
    if state != "signing pending":
        raise ValueError("pending android.html must show signing pending")
    if not pending or has_hidden(pending):
        raise ValueError("pending android.html must show apkPending")
    for element_id in ("apkDownload", "apkFile"):
        tag_html = element_tag(html, element_id)
        if not tag_html or not has_hidden(tag_html):
            raise ValueError("pending android.html must hide " + element_id)
    if "Signing is being prepared" not in html:
        raise ValueError("pending android.html must keep the pending notice")
    return expected


def validate_published_page(html, rules, info, *, repo=DEFAULT_REPO, tag=None):
    expected = validate_page_version(html, rules, expected_release(rules, repo, tag))
    validate_build_info(info, rules, expected)
    state = element_text(html, "apkState")
    pending = element_tag(html, "apkPending")
    if state != "signed release APK":
        raise ValueError("published android.html must show signed release APK")
    if not pending or not has_hidden(pending):
        raise ValueError("published android.html must hide apkPending")
    for element_id in ("apkDownload", "apkFile"):
        tag_html = element_tag(html, element_id)
        if not tag_html or has_hidden(tag_html):
            raise ValueError("published android.html must show " + element_id)
    if ">" + info["sha256"] + "<" not in html:
        raise ValueError("published android.html must show the verified SHA-256")
    if ">" + str(info["bytes"]) + " bytes<" not in html:
        raise ValueError("published android.html must show the verified byte size")
    if ">" + format(info["bytes"] / 1048576, ".2f") + "<" not in html:
        raise ValueError("published android.html must show the verified MB size")
    return expected


def fill_published_page(html, info, rules, *, repo=DEFAULT_REPO, tag=None):
    expected = validate_page_version(html, rules, expected_release(rules, repo, tag))
    validate_build_info(info, rules, expected)
    megabytes = format(info["bytes"] / 1048576, ".2f")
    html = replace_between(html, r'(<span id="apkSize">)[^<]*(</span>)', megabytes, "apkSize")
    html = replace_between(html, r'(<span id="apkState">)[^<]*(</span>)', "signed release APK", "apkState")
    html = replace_between(html, r'(<code id="apkBytes">)[^<]*(</code>)',
                           str(info["bytes"]) + " bytes", "apkBytes")
    html = replace_between(html, r'(<code id="apkSha">)[^<]*(</code>)', info["sha256"], "apkSha")
    html = set_hidden(html, "apkDownload", False)
    html = set_hidden(html, "apkFile", False)
    html = set_hidden(html, "apkPending", True)
    validate_published_page(html, rules, info, repo=repo, tag=tag)
    return html


def verify_release_dir(rules, release_dir, *, repo=DEFAULT_REPO, tag=None, asset_sizes=None):
    expected = expected_release(rules, repo, tag)
    build_info_path = os.path.join(release_dir, "BUILD-INFO.json")
    apk_path = os.path.join(release_dir, expected["asset"])
    if not os.path.isfile(build_info_path):
        raise ValueError("release is missing BUILD-INFO.json")
    if not os.path.isfile(apk_path):
        raise ValueError("release is missing " + expected["asset"])
    try:
        info = json.loads(read_text(build_info_path))
    except ValueError as exc:
        raise ValueError("BUILD-INFO.json is not valid JSON: " + str(exc))
    validate_build_info(info, rules, expected)
    data = read_bytes(apk_path)
    if len(data) != info["bytes"]:
        raise ValueError(
            "BUILD-INFO.json size " + str(info["bytes"]) + " does not match APK size " + str(len(data))
        )
    actual_sha = sha256_bytes(data)
    if actual_sha != info["sha256"]:
        raise ValueError("BUILD-INFO.json sha256 does not match the actual APK")
    if not zipfile.is_zipfile(apk_path):
        raise ValueError("release APK is not a valid APK archive")
    with zipfile.ZipFile(apk_path) as archive:
        names = set(archive.namelist())
    if "AndroidManifest.xml" not in names or "classes.dex" not in names:
        raise ValueError("release APK is missing AndroidManifest.xml or classes.dex")
    if asset_sizes:
        if expected["asset"] in asset_sizes and asset_sizes[expected["asset"]] != len(data):
            raise ValueError("release asset size for the APK does not match the download")
        if "BUILD-INFO.json" in asset_sizes and asset_sizes["BUILD-INFO.json"] != os.path.getsize(build_info_path):
            raise ValueError("release asset size for BUILD-INFO.json does not match the download")
    return info


def _download_if_exists(url, destination):
    request = urllib.request.Request(
        url, headers={"Accept": "application/octet-stream", "User-Agent": USER_AGENT}
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            with open(destination, "wb") as target:
                shutil.copyfileobj(response, target)
        return True
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            return False
        raise RuntimeError("download failed with HTTP " + str(exc.code) + ": " + url)
    except urllib.error.URLError as exc:
        raise RuntimeError("download failed: " + str(exc.reason))


def _release_exists(url):
    request = urllib.request.Request(url, method="HEAD", headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return 200 <= response.status < 400
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            return False
        raise RuntimeError("release page check failed with HTTP " + str(exc.code))
    except urllib.error.URLError as exc:
        raise RuntimeError("release page check failed: " + str(exc.reason))


def resolve_github_release(rules, *, repo=DEFAULT_REPO, tag=None):
    expected = expected_release(rules, repo, tag)
    temp_dir = tempfile.mkdtemp(prefix="tamaphony-android-release-")
    try:
        apk_path = os.path.join(temp_dir, expected["asset"])
        if not _download_if_exists(expected["downloadUrl"], apk_path):
            if _release_exists(expected["releaseUrl"]):
                raise ValueError(
                    "published release " + expected["tag"] + " is missing " + expected["asset"]
                )
            return None
        if not _download_if_exists(
            expected["buildInfoUrl"], os.path.join(temp_dir, "BUILD-INFO.json")
        ):
            raise ValueError(
                "published release " + expected["tag"] + " is missing BUILD-INFO.json"
            )
        return verify_release_dir(rules, temp_dir, repo=expected["repo"], tag=expected["tag"])
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)


def prepare_page(page_path, rules, *, repo=DEFAULT_REPO, tag=None, release_dir=None):
    html = read_text(page_path)
    expected = expected_release(rules, repo, tag)
    if release_dir:
        info = verify_release_dir(rules, release_dir, repo=expected["repo"], tag=expected["tag"])
    else:
        info = resolve_github_release(rules, repo=expected["repo"], tag=expected["tag"])
    if info is None:
        validate_pending_page(html, rules, repo=expected["repo"], tag=expected["tag"])
        return "pending", None
    published = fill_published_page(html, info, rules, repo=expected["repo"], tag=expected["tag"])
    with open(page_path, "w", encoding="utf-8") as f:
        f.write(published)
    return "published", info


def fetch_live_page(url, *, attempts=12, delay=5):
    last_error = None
    for attempt in range(max(1, attempts)):
        separator = "&" if "?" in url else "?"
        request_url = url + separator + "verify=" + str(int(time.time())) + "-" + str(attempt)
        try:
            request = urllib.request.Request(request_url, headers={"User-Agent": USER_AGENT, "Cache-Control": "no-cache"})
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.read().decode("utf-8")
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as exc:
            last_error = exc
            if attempt + 1 < attempts:
                time.sleep(delay)
    raise RuntimeError("could not fetch the deployed Android page: " + str(last_error))


def verify_deployed_url(url, rules, *, repo=DEFAULT_REPO, tag=None, attempts=12, delay=5):
    expected = expected_release(rules, repo, tag)
    info = resolve_github_release(rules, repo=expected["repo"], tag=expected["tag"])
    last_error = None
    for attempt in range(max(1, attempts)):
        try:
            html = fetch_live_page(url, attempts=1)
            if info is None:
                validate_pending_page(html, rules, repo=expected["repo"], tag=expected["tag"])
                return "pending"
            validate_published_page(html, rules, info, repo=expected["repo"], tag=expected["tag"])
            return "published"
        except (ValueError, RuntimeError) as exc:
            last_error = exc
            if attempt + 1 < attempts:
                time.sleep(delay)
    raise RuntimeError("deployed Android page did not match after publication: " + str(last_error))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    prepare = commands.add_parser("prepare", help="fill _site/android.html from the matching published release")
    prepare.add_argument("--page", required=True, help="built android.html to update or leave pending")
    prepare.add_argument("--repo", default=os.environ.get("GITHUB_REPOSITORY") or DEFAULT_REPO)
    prepare.add_argument("--tag", default=None)
    prepare.add_argument("--release-dir", help="use already downloaded release assets instead of GitHub")
    verify = commands.add_parser("verify-url", help="verify the deployed URL against the actual release")
    verify.add_argument("--url", required=True)
    verify.add_argument("--repo", default=os.environ.get("GITHUB_REPOSITORY") or DEFAULT_REPO)
    verify.add_argument("--tag", default=None)
    verify.add_argument("--attempts", type=int, default=12)
    verify.add_argument("--delay", type=int, default=5)
    args = parser.parse_args(argv)
    rules = load_rules()
    tag = args.tag.strip() if isinstance(args.tag, str) and args.tag.strip() else None
    try:
        if args.command == "prepare":
            state, info = prepare_page(args.page, rules, repo=args.repo, tag=tag,
                                       release_dir=args.release_dir)
            if state == "published":
                print("Published verified Android metadata for " + info["file"]
                      + " (" + str(info["bytes"]) + " bytes, sha256 " + info["sha256"] + ").")
            else:
                print("No matching published release " + expected_release(rules, args.repo, tag)["tag"]
                      + "; kept the pending Android page.")
            return 0
        state = verify_deployed_url(args.url, rules, repo=args.repo, tag=tag,
                                    attempts=args.attempts, delay=args.delay)
        print("Deployed Android page verified in " + state + " state: " + args.url)
        return 0
    except (ValueError, RuntimeError, OSError) as exc:
        print("android_page: " + str(exc), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
