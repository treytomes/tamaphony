#!/usr/bin/env python3
"""Regression tests for the single web build and the deployment drift check.

Run from the repository root:
  python3 files/tamaphony/test_web_build.py
"""
import os
import shutil
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)

import build_web


class WebBuildTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="tamaphony-web-test-")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def make_site(self):
        site = os.path.join(self.tmp, "public")
        build_web.stage_web(site, source=HERE, preserve_published_android=False)
        return site

    def test_both_targets_include_entry_points_rules_sprites_and_offline_assets(self):
        files = build_web.expected_web_files(HERE)
        for name in ("index.html", "lcd-demo.html", "android.html", "rules.js", "rules.json",
                     "simulation.js", "save_files.js", "sw.js", "manifest.json", "manifest.webmanifest", "sfx.js",
                     "evolution-chart.svg", "preview.png"):
            self.assertIn(name, files)
        self.assertEqual(files["index.html"], "lcd-demo.html")
        sprites = [name for name in files if name.startswith("sprites/")]
        icons = [name for name in files if name.startswith("icons/")]
        self.assertEqual(len(sprites), 126)
        self.assertEqual(len(icons), 5)
        site_a = os.path.join(self.tmp, "pages")
        site_b = os.path.join(self.tmp, "freebuff")
        build_web.stage_web(site_a, source=HERE)
        build_web.stage_web(site_b, source=HERE)
        for name in files:
            with open(os.path.join(site_a, name), "rb") as fa, open(os.path.join(site_b, name), "rb") as fb:
                self.assertEqual(fa.read(), fb.read(), name + " differs between web targets")

    def test_fresh_deployment_copy_passes_the_drift_check(self):
        site = self.make_site()
        self.assertEqual(build_web.site_drift_errors(ROOT, site), [])

    def test_stale_rules_copy_fails_the_drift_check(self):
        site = self.make_site()
        rules = os.path.join(site, "rules.json")
        with open(rules, "a", encoding="utf-8") as f:
            f.write("\n")
        errors = build_web.site_drift_errors(ROOT, site)
        self.assertTrue(any("rules.json" in e and "differs" in e for e in errors), errors)

    def test_stale_game_page_fails_the_drift_check(self):
        site = self.make_site()
        page = os.path.join(site, "index.html")
        with open(page, "w", encoding="utf-8") as f:
            f.write("old page\n")
        errors = build_web.site_drift_errors(ROOT, site)
        self.assertTrue(any("index.html" in e and "differs" in e for e in errors), errors)

    def test_missing_offline_asset_fails_the_drift_check(self):
        site = self.make_site()
        os.remove(os.path.join(site, "sw.js"))
        errors = build_web.site_drift_errors(ROOT, site)
        self.assertTrue(any("missing sw.js" in e for e in errors), errors)

    def test_unexpected_old_file_fails_the_drift_check(self):
        site = self.make_site()
        with open(os.path.join(site, "BUILD-INFO.json"), "w", encoding="utf-8") as f:
            f.write("{}\n")
        errors = build_web.site_drift_errors(ROOT, site)
        self.assertTrue(any("BUILD-INFO.json" in e and "not part" in e for e in errors), errors)

    def test_sync_keeps_published_android_page_and_version(self):
        site = os.path.join(self.tmp, "public")
        os.makedirs(site)
        published = (
            '<p><span id="apkState">signed release APK</span></p>'
            '<a id="apkDownload" href="tamaphony.apk" download>Download</a>'
        )
        with open(os.path.join(site, "android.html"), "w", encoding="utf-8") as f:
            f.write(published)
        with open(os.path.join(site, "version.json"), "w", encoding="utf-8") as f:
            f.write('{"version": "2.0.0", "tag": "v2.0.0"}\n')
        with open(os.path.join(site, "stale.txt"), "w", encoding="utf-8") as f:
            f.write("old\n")
        source = os.path.join(self.tmp, "source")
        shutil.copytree(HERE, source, ignore=shutil.ignore_patterns("__pycache__"))
        with open(os.path.join(source, "android.html"), "w", encoding="utf-8") as f:
            f.write("<p>signing pending</p>\n")
        build_web.stage_web(site, source=source, preserve_published_android=True, preserve_version=True)
        with open(os.path.join(site, "android.html"), encoding="utf-8") as f:
            self.assertEqual(f.read(), published)
        with open(os.path.join(site, "version.json"), encoding="utf-8") as f:
            self.assertIn('"v2.0.0"', f.read())
        self.assertFalse(os.path.exists(os.path.join(site, "stale.txt")))


if __name__ == "__main__":
    unittest.main(verbosity=2)
