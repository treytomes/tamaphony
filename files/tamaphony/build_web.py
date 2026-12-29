#!/usr/bin/env python3
"""Build the Tamaphony website from the canonical files in files/tamaphony.

One script makes both web targets:
  python3 files/tamaphony/build_web.py --out _site        GitHub Pages / release zip
  python3 files/tamaphony/build_web.py --sync-site        checkout copy in site/public
  python3 files/tamaphony/build_web.py --check            fail if site/public drifted

Run build_sprites.py first when rules.json or generated files changed.

The web build contains both game entry points (index.html and lcd-demo.html),
the Android download page (android.html), rules, sprites, icons, sound, the
service worker and the install manifest. Source docs, scripts and screenshots
stay out of the web targets.

site/public may keep a published android.html when the canonical page is the
signing-pending template. That page is filled by files/android/publish_apk.py
during a signed release; the build does not replace a published download with
the pending template.
"""
import argparse
import json
import os
import shutil
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SITE_PUBLIC = os.path.join(ROOT, "site", "public")

HTML_ENTRIES = {
    "index.html": "lcd-demo.html",
    "lcd-demo.html": "lcd-demo.html",
    "android.html": "android.html",
}
WEB_FILES = (
    "rules.js",
    "rules.json",
    "simulation.js",
    "save_files.js",
    "sfx.js",
    "sw.js",
    "manifest.json",
    "manifest.webmanifest",
    "evolution-chart.svg",
    "preview.png",
)
WEB_DIRS = (
    ("sprites", ".svg"),
    ("icons", ".png"),
)
VERSION_FILE = "version.json"


def read_text(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def read_bytes(path):
    with open(path, "rb") as f:
        return f.read()


def expected_web_files(source=HERE):
    """Return {target relative path: source relative path} for the web build."""
    files = {}
    for target_name, source_name in HTML_ENTRIES.items():
        files[target_name] = source_name
    for name in WEB_FILES:
        files[name] = name
    for dirname, extension in WEB_DIRS:
        source_dir = os.path.join(source, dirname)
        if not os.path.isdir(source_dir):
            continue
        for name in sorted(os.listdir(source_dir)):
            if name.endswith(extension) and os.path.isfile(os.path.join(source_dir, name)):
                rel = dirname + "/" + name
                files[rel] = rel
    return files


def is_published_android(html):
    return 'id="apkState">signed release APK' in html or (
        'id="apkDownload"' in html and "signed release APK" in html
    )


def is_pending_android(html):
    return 'id="apkState">signing pending' in html or "Signing is being prepared" in html


def clear_directory(path):
    if os.path.isdir(path):
        for name in os.listdir(path):
            full = os.path.join(path, name)
            if os.path.isdir(full) and not os.path.islink(full):
                shutil.rmtree(full)
            else:
                os.remove(full)
    elif os.path.exists(path):
        os.remove(path)
    os.makedirs(path, exist_ok=True)


def version_info_for(rules, tag=None, commit=None, built_at=None):
    app = rules["facts"]["androidApp"]
    version = app["versionName"]
    if not tag:
        tag = os.environ.get("RELEASE_TAG") or ("v" + version)
    if commit is None:
        commit = os.environ.get("COMMIT") or os.environ.get("GITHUB_SHA") or ""
    if not commit:
        commit = ""
    if not built_at:
        built_at = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    return {
        "name": "Tamaphony",
        "version": version,
        "tag": tag,
        "commit": commit,
        "builtAt": built_at,
    }


def write_version_json(target, info):
    os.makedirs(target, exist_ok=True)
    with open(os.path.join(target, VERSION_FILE), "w", encoding="utf-8") as f:
        json.dump(info, f, indent=2)
        f.write("\n")


def stage_web(target, *, source=HERE, version_info=None, preserve_published_android=False,
              preserve_version=False):
    """Write one complete web target from the canonical source files."""
    target = os.path.abspath(target)
    old_android = None
    old_version = None
    if preserve_published_android:
        old_android_path = os.path.join(target, "android.html")
        source_android = read_text(os.path.join(source, "android.html"))
        if os.path.isfile(old_android_path):
            old_html = read_text(old_android_path)
            if is_published_android(old_html) and not is_published_android(source_android):
                old_android = read_bytes(old_android_path)
    if preserve_version:
        old_version_path = os.path.join(target, VERSION_FILE)
        if os.path.isfile(old_version_path):
            old_version = read_bytes(old_version_path)

    clear_directory(target)
    files = expected_web_files(source)
    for rel, source_rel in files.items():
        dst = os.path.join(target, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(os.path.join(source, source_rel), dst)

    if old_android is not None:
        with open(os.path.join(target, "android.html"), "wb") as f:
            f.write(old_android)

    if version_info is not None:
        write_version_json(target, version_info)
    elif old_version is not None:
        with open(os.path.join(target, VERSION_FILE), "wb") as f:
            f.write(old_version)
    else:
        rules = json.loads(read_text(os.path.join(source, "rules.json")))
        write_version_json(target, version_info_for(rules))
    return target


def site_drift_errors(root=ROOT, site_dir=None):
    """Compare the checked-in site/public copy with the canonical web build."""
    source = os.path.join(root, "files", "tamaphony")
    site = os.path.abspath(site_dir or os.path.join(root, "site", "public"))
    errors = []
    files = expected_web_files(source)
    source_android_path = os.path.join(source, "android.html")
    site_android_path = os.path.join(site, "android.html")
    keep_published_android = (
        os.path.isfile(site_android_path)
        and os.path.isfile(source_android_path)
        and is_published_android(read_text(site_android_path))
        and not is_published_android(read_text(source_android_path))
    )
    for rel, source_rel in files.items():
        if rel == "android.html" and keep_published_android:
            continue
        site_file = os.path.join(site, rel)
        source_file = os.path.join(source, source_rel)
        if not os.path.isfile(site_file):
            errors.append("web copy is missing " + rel + "; run python3 files/tamaphony/build_web.py --sync-site")
            continue
        if read_bytes(site_file) != read_bytes(source_file):
            errors.append(
                "site/public/" + rel + " differs from files/tamaphony/" + source_rel +
                "; run python3 files/tamaphony/build_web.py --sync-site"
            )
    allowed = set(files) | {VERSION_FILE}
    if os.path.isdir(site):
        for base, dirs, names in os.walk(site):
            dirs.sort()
            for name in sorted(names):
                rel = os.path.relpath(os.path.join(base, name), site).replace(os.sep, "/")
                if rel not in allowed:
                    errors.append("site/public/" + rel + " is not part of the canonical web build")
    else:
        errors.append("site/public folder is missing")
    version_path = os.path.join(site, VERSION_FILE)
    if not os.path.isfile(version_path):
        errors.append("site/public/version.json is missing; run python3 files/tamaphony/build_web.py --sync-site")
    else:
        try:
            version = json.loads(read_text(version_path))
            rules = json.loads(read_text(os.path.join(source, "rules.json")))
            want = rules["facts"]["androidApp"]["versionName"]
            if version.get("version") != want or version.get("tag") != "v" + want:
                errors.append(
                    "site/public/version.json must show version " + want + " and tag v" + want
                )
        except (OSError, ValueError, KeyError) as exc:
            errors.append("site/public/version.json is not valid build metadata: " + str(exc))
    return errors


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--out", help="write a complete web target to this folder (for example _site)")
    group.add_argument("--sync-site", action="store_true", help="rebuild site/public from files/tamaphony")
    group.add_argument("--check", action="store_true", help="fail if site/public drifted from files/tamaphony")
    parser.add_argument("--tag", help="version tag for version.json (default: RELEASE_TAG or v<version>)")
    parser.add_argument("--commit", help="commit for version.json (default: COMMIT, GITHUB_SHA or empty)")
    parser.add_argument("--built-at", help="build time for version.json (UTC, default: now)")
    parser.add_argument("--source", default=HERE, help=argparse.SUPPRESS)
    args = parser.parse_args(argv)

    rules = json.loads(read_text(os.path.join(args.source, "rules.json")))
    info = version_info_for(rules, tag=args.tag, commit=args.commit, built_at=args.built_at)

    if args.check:
        errors = site_drift_errors(ROOT, SITE_PUBLIC)
        if errors:
            print("WEB COPY DRIFT CHECK FAILED: " + str(len(errors)) + " problem(s)")
            for error in errors:
                print(" -", error)
            return 1
        print("Web copy drift check passed: site/public matches the canonical files/tamaphony web build.")
        return 0

    if args.sync_site:
        stage_web(SITE_PUBLIC, source=args.source, version_info=None,
                  preserve_published_android=True, preserve_version=True)
        print("Synced site/public from files/tamaphony.")
        return 0

    target = os.path.abspath(args.out)
    if target in (os.path.abspath(ROOT), os.path.abspath(HERE)):
        print("build_web: refusing to clear the repository root or source folder")
        return 1
    stage_web(target, source=args.source, version_info=info)
    count = len(expected_web_files(args.source))
    print(f"Built web target {args.out}: {count} files plus {VERSION_FILE}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
