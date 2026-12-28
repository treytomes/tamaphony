#!/usr/bin/env python3
"""Copy the signed release APK to dist/, write BUILD-INFO.json and update android.html.

Run from the repository root after `./gradlew assembleRelease`:
  python3 files/android/publish_apk.py

Release signing is not read from this repository. The signer is read from the
built APK with apksigner, and the retired fingerprint is always rejected.
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
TAMA = os.path.join(ROOT, "files", "tamaphony")
DIST = os.path.join(HERE, "dist")
OLD_SIGNER_SHA256 = "c8ff93666f558bdbb89fb9fe77ee26e8c0e9975a2226ff6446a482ae12ffc4e7"


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def find_apksigner():
    candidates = []
    for env_name in ("ANDROID_HOME", "ANDROID_SDK_ROOT"):
        sdk = os.environ.get(env_name)
        if not sdk:
            continue
        build_tools = os.path.join(sdk, "build-tools")
        if os.path.isdir(build_tools):
            for version in sorted(os.listdir(build_tools), reverse=True):
                candidate = os.path.join(build_tools, version, "apksigner")
                if os.path.isfile(candidate):
                    candidates.append(candidate)
    on_path = shutil.which("apksigner")
    if on_path:
        candidates.append(on_path)
    return candidates[0] if candidates else None


def signer_sha256(apk_path):
    apksigner = find_apksigner()
    if not apksigner:
        raise RuntimeError("apksigner was not found; set ANDROID_HOME or put apksigner on PATH")
    result = subprocess.run(
        [apksigner, "verify", "--print-certs", apk_path],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise RuntimeError("apksigner failed: " + (result.stderr.strip() or "unknown error"))
    # Build-tools 35 prints "Signer #1 certificate SHA-256 digest: <hash>".
    # Build-tools 37 prints "V2 Signer: certificate SHA-256 digest: <hash>" (or V3.0/V3.1).
    digests = set()
    for line in result.stdout.splitlines():
        match = re.match(r"^\s*(?P<label>.+?)\s+certificate SHA-256 digest:\s*(?P<digest>[0-9A-Fa-f:]+)\s*$", line)
        if not match:
            continue
        label = match.group("label").lower()
        if "signer" not in label or "source stamp" in label:
            continue
        digest = match.group("digest").replace(":", "").lower()
        if not re.fullmatch(r"[0-9a-f]{64}", digest):
            raise RuntimeError("apksigner reported an invalid SHA-256 signer certificate: " + line.strip())
        digests.add(digest)
    if not digests:
        raise RuntimeError("apksigner did not report a SHA-256 signer certificate")
    if len(digests) > 1:
        raise RuntimeError("apksigner reported multiple signer certificates: " + ", ".join(sorted(digests)))
    return next(iter(digests))


def set_hidden(html, element_id, hidden):
    match = re.search(r'<[^>]*\bid="' + re.escape(element_id) + r'"[^>]*>', html)
    if not match:
        return html
    tag = re.sub(r"\s+hidden(?=[\s>/])", "", match.group(0))
    if hidden:
        tag = tag[:-1] + " hidden>"
    return html[:match.start()] + tag + html[match.end():]


def main():
    rules = json.loads(read(os.path.join(TAMA, "rules.json")))
    app = rules["facts"]["androidApp"]
    signing = app.get("signing", {})
    publish = app.get("publish", {})
    name = f"tamaphony-{app['versionName']}.apk"
    src = os.path.join(HERE, "app", "build", "outputs", "apk", "release", name)
    if not os.path.isfile(src):
        print(f"publish_apk: missing {os.path.relpath(src, ROOT)}; run ./gradlew assembleRelease first")
        return 1

    try:
        signer = signer_sha256(src)
    except RuntimeError as exc:
        print(f"publish_apk: {exc}")
        return 1
    if not signer or signer == OLD_SIGNER_SHA256:
        print("publish_apk: refusing the retired signing key")
        return 1
    expected = os.environ.get("TAMAPHONY_EXPECTED_SIGNER_SHA256", "").strip().lower().replace(":", "")
    rules_signer = str(signing.get("signerSha256", "")).strip().lower().replace(":", "")
    if expected and signer != expected:
        print(f"publish_apk: signer {signer} does not match expected {expected}")
        return 1
    if rules_signer and signer != rules_signer:
        print(f"publish_apk: signer {signer} does not match rules.json signer {rules_signer}")
        return 1

    os.makedirs(DIST, exist_ok=True)
    dst = os.path.join(DIST, name)
    shutil.copyfile(src, dst)
    with open(dst, "rb") as f:
        data = f.read()
    apk_sha = sha256_bytes(data)

    with zipfile.ZipFile(dst) as z:
        names = z.namelist()
        assets = sorted(n[len("assets/www/"):] for n in names if n.startswith("assets/www/"))
        bundled = {
            path: sha256_bytes(z.read("assets/www/" + path))
            for path in ("lcd-demo.html", "rules.js", "rules.json", "simulation.js", "sfx.js", "manifest.webmanifest")
            if "assets/www/" + path in names
        }
        sprites = [a for a in assets if a.startswith("sprites/") and a.endswith(".svg")]
        icons = [a for a in assets if a.startswith("icons/") and a.endswith(".png")]

    forbidden = [a for a in assets if a.endswith("sw.js") or a.endswith(".apk")]
    info = {
        "file": name,
        "package": app["package"],
        "versionName": app["versionName"],
        "versionCode": app["versionCode"],
        "minSdk": app["minSdk"],
        "targetSdk": app["targetSdk"],
        "compileSdk": app["compileSdk"],
        "bytes": len(data),
        "sha256": apk_sha,
        "signerSha256": signer,
        "signingScheme": "v2",
        "permissions": [],
        "assetCount": len(assets),
        "sprites": len(sprites),
        "icons": len(icons),
        "bundledAssets": bundled,
        "excludedFromAssets": forbidden,
        "note": "Generated by publish_apk.py from the signed release build. The audit checks this file, the APK in dist/ and the bundled game files in files/tamaphony.",
    }
    with open(os.path.join(DIST, "BUILD-INFO.json"), "w", encoding="utf-8") as f:
        json.dump(info, f, indent=2)
        f.write("\n")

    # Fill the download facts on the Android page (never bundled in the APK).
    html_path = os.path.join(TAMA, "android.html")
    html = read(html_path)
    megabytes = f"{len(data) / 1048576:.2f}"
    html = re.sub(r'(<span id="apkSize">)[^<]*(</span>)', r"\g<1>" + megabytes + r"\g<2>", html)
    html = re.sub(r'(<span id="apkState">)[^<]*(</span>)', r"\g<1>signed release APK\g<2>", html)
    html = re.sub(r'(<code id="apkBytes">)[^<]*(</code>)', r"\g<1>" + f"{len(data)} bytes" + r"\g<2>", html)
    html = re.sub(r'(<code id="apkSha">)[^<]*(</code>)', r"\g<1>" + apk_sha + r"\g<2>", html)
    html = set_hidden(html, "apkDownload", False)
    html = set_hidden(html, "apkFile", False)
    html = set_hidden(html, "apkPending", True)
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(html)

    print(f"publish_apk: {os.path.relpath(dst, ROOT)} ({len(data)} bytes, sha256 {apk_sha})")
    print(f"publish_apk: assets {len(assets)} (sprites {len(sprites)}, icons {len(icons)}), signer {signer}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
