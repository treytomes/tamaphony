#!/usr/bin/env python3
"""Unit tests for verified Android download metadata on the web page.

Run from the repository root:
  python3 files/tamaphony/test_android_page.py
"""
import io
import json
import os
import shutil
import sys
import tempfile
import unittest
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import android_page


def make_apk_bytes(extra=b""):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("AndroidManifest.xml", "<manifest/>")
        archive.writestr("classes.dex", "dex\n")
    return buffer.getvalue() + extra


class AndroidPageTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="tamaphony-android-page-test-")
        self.rules = android_page.load_rules()
        self.app = self.rules["facts"]["androidApp"]
        self.version = self.app["versionName"]
        self.tag = "v" + self.version
        self.repo = "treytomes/tamaphony"
        self.template = android_page.read_text(os.path.join(HERE, "android.html"))

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def make_release(self, name="release", apk_bytes=None, info_overrides=None):
        directory = os.path.join(self.tmp, name)
        os.makedirs(directory)
        data = make_apk_bytes() if apk_bytes is None else apk_bytes
        asset = "tamaphony-" + self.version + ".apk"
        with open(os.path.join(directory, asset), "wb") as f:
            f.write(data)
        info = {
            "file": asset,
            "package": self.app["package"],
            "versionName": self.version,
            "versionCode": self.app["versionCode"],
            "bytes": len(data),
            "sha256": android_page.sha256_bytes(data),
            "signerSha256": "a" * 64,
            "permissions": [],
            "signingScheme": "v2",
        }
        if info_overrides:
            info.update(info_overrides)
        with open(os.path.join(directory, "BUILD-INFO.json"), "w", encoding="utf-8") as f:
            json.dump(info, f)
        return directory, info

    def test_pending_template_has_css_guard_and_pending_state(self):
        self.assertIn(android_page.HIDDEN_CSS, self.template)
        android_page.validate_pending_page(self.template, self.rules, repo=self.repo, tag=self.tag)
        for element_id in ("apkDownload", "apkFile"):
            tag = android_page.element_tag(self.template, element_id)
            self.assertTrue(android_page.has_hidden(tag), element_id + " must be hidden")
        pending = android_page.element_tag(self.template, "apkPending")
        self.assertFalse(android_page.has_hidden(pending), "apkPending must show while pending")

    def test_published_page_uses_verified_release_details(self):
        directory, info = self.make_release()
        verified = android_page.verify_release_dir(
            self.rules, directory, repo=self.repo, tag=self.tag
        )
        self.assertEqual(verified["sha256"], info["sha256"])
        html = android_page.fill_published_page(
            self.template, verified, self.rules, repo=self.repo, tag=self.tag
        )
        android_page.validate_published_page(
            html, self.rules, verified, repo=self.repo, tag=self.tag
        )
        self.assertIn(">signed release APK<", html)
        self.assertIn(">" + info["sha256"] + "<", html)
        self.assertIn(">" + str(info["bytes"]) + " bytes<", html)
        self.assertIn(">" + format(info["bytes"] / 1048576, ".2f") + "<", html)
        self.assertIn('href="' + self.app["publish"]["downloadUrl"] + '"', html)
        self.assertTrue(android_page.has_hidden(android_page.element_tag(html, "apkPending")))
        self.assertFalse(android_page.has_hidden(android_page.element_tag(html, "apkDownload")))
        self.assertFalse(android_page.has_hidden(android_page.element_tag(html, "apkFile")))

    def test_prepare_page_writes_published_page_from_release_dir(self):
        directory, info = self.make_release()
        page = os.path.join(self.tmp, "android.html")
        with open(page, "w", encoding="utf-8") as f:
            f.write(self.template)
        state, prepared = android_page.prepare_page(
            page, self.rules, repo=self.repo, tag=self.tag, release_dir=directory
        )
        self.assertEqual(state, "published")
        self.assertEqual(prepared["sha256"], info["sha256"])
        written = android_page.read_text(page)
        android_page.validate_published_page(written, self.rules, info, repo=self.repo, tag=self.tag)

    def test_wrong_version_or_file_is_rejected(self):
        directory, _ = self.make_release("wrong-version", info_overrides={"versionName": "2.0.0"})
        with self.assertRaises(ValueError):
            android_page.verify_release_dir(self.rules, directory, repo=self.repo, tag=self.tag)
        directory, info = self.make_release("wrong-file", info_overrides={"file": "tamaphony-2.0.0.apk"})
        with self.assertRaises(ValueError):
            android_page.verify_release_dir(self.rules, directory, repo=self.repo, tag=self.tag)

    def test_size_and_hash_mismatch_are_rejected(self):
        directory, info = self.make_release()
        apk = os.path.join(directory, "tamaphony-" + self.version + ".apk")
        with open(apk, "ab") as f:
            f.write(b"tampered")
        with self.assertRaises(ValueError):
            android_page.verify_release_dir(self.rules, directory, repo=self.repo, tag=self.tag)

        directory, info = self.make_release("bad-sha", info_overrides={"sha256": "0" * 64})
        with self.assertRaises(ValueError):
            android_page.verify_release_dir(self.rules, directory, repo=self.repo, tag=self.tag)

    def test_wrong_tag_or_other_repository_is_rejected(self):
        with self.assertRaises(ValueError):
            android_page.expected_release(self.rules, repo=self.repo, tag="v2.0.0")
        directory, info = self.make_release()
        verified = android_page.verify_release_dir(self.rules, directory, repo=self.repo, tag=self.tag)
        with self.assertRaises(ValueError):
            android_page.fill_published_page(
                self.template, verified, self.rules, repo="someone/else", tag=self.tag
            )

    def test_retired_signer_or_bad_permissions_are_rejected(self):
        directory, _ = self.make_release(
            "old-signer", info_overrides={"signerSha256": android_page.OLD_SIGNER_SHA256}
        )
        with self.assertRaises(ValueError):
            android_page.verify_release_dir(self.rules, directory, repo=self.repo, tag=self.tag)
        directory, _ = self.make_release("permissions", info_overrides={"permissions": ["INTERNET"]})
        with self.assertRaises(ValueError):
            android_page.verify_release_dir(self.rules, directory, repo=self.repo, tag=self.tag)

    def test_pending_page_with_visible_download_is_rejected(self):
        broken = self.template.replace(" download hidden>", " download>", 1)
        with self.assertRaises(ValueError):
            android_page.validate_pending_page(broken, self.rules, repo=self.repo, tag=self.tag)


if __name__ == "__main__":
    unittest.main(verbosity=2)
