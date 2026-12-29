#!/usr/bin/env python3
"""Browser test for the Android download page visibility.

Checks computed styles in headless Chrome/Chromium for both the pending page and
a published page: the hidden controls must really be display:none.

Run from the repository root:
  python3 files/tamaphony/test_android_page_browser.py
"""
import html as html_module
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import android_page

RESULT_ATTR = "data-visibility-result"


def find_browser():
    candidates = []
    env_bin = os.environ.get("CHROME_BIN")
    if env_bin:
        candidates.append(env_bin)
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome"):
        path = shutil.which(name)
        if path:
            candidates.append(path)
    candidates.extend([
        "/usr/bin/google-chrome",
        "/usr/bin/google-chrome-stable",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/opt/google/chrome/chrome",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ])
    for candidate in candidates:
        if candidate and os.path.isfile(candidate) and os.access(candidate, os.X_OK):
            return candidate
    raise RuntimeError("No Chrome or Chromium browser found; set CHROME_BIN")


def instrument(page_html):
    script = """<script>
(function () {
  var ids = ["apkDownload", "apkFile", "apkPending", "apkState", "apkSize", "apkBytes", "apkSha"];
  var out = {};
  for (var i = 0; i < ids.length; i++) {
    var id = ids[i];
    var el = document.getElementById(id);
    if (!el) { out[id] = null; continue; }
    var style = window.getComputedStyle(el);
    out[id] = {
      text: (el.textContent || "").trim(),
      display: style.display,
      visibility: style.visibility,
      hidden: !!el.hidden,
      href: el.getAttribute("href")
    };
  }
  document.body.setAttribute("%s", JSON.stringify(out));
})();
</script>""" % RESULT_ATTR
    if "</body>" in page_html:
        return page_html.replace("</body>", script + "\n</body>", 1)
    return page_html + script


def read_visibility(browser, page_path, profile_dir):
    uri = pathlib.Path(page_path).resolve().as_uri()
    last = None
    for headless in ("--headless=new", "--headless"):
        command = [
            browser, headless, "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
            "--hide-scrollbars", "--user-data-dir=" + profile_dir, "--dump-dom", uri,
        ]
        result = subprocess.run(command, capture_output=True, text=True, timeout=60)
        last = result
        match = re.search(RESULT_ATTR + r'="([^"]*)"', result.stdout)
        if result.returncode == 0 and match:
            return json.loads(html_module.unescape(match.group(1)))
    raise RuntimeError(
        "headless browser did not return computed visibility: "
        + (last.stderr[-500:] if last and last.stderr else "no output")
    )


class AndroidPageBrowserTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="tamaphony-android-browser-")
        self.browser = find_browser()
        self.rules = android_page.load_rules()
        self.app = self.rules["facts"]["androidApp"]
        self.version = self.app["versionName"]
        self.tag = "v" + self.version
        self.repo = "treytomes/tamaphony"
        self.template = android_page.read_text(os.path.join(HERE, "android.html"))

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def write_and_inspect(self, name, page_html):
        path = os.path.join(self.tmp, name)
        with open(path, "w", encoding="utf-8") as f:
            f.write(instrument(page_html))
        profile = os.path.join(self.tmp, "profile-" + name)
        return read_visibility(self.browser, path, profile)

    def test_pending_page_hides_download_and_file_panel(self):
        data = self.write_and_inspect("pending.html", self.template)
        self.assertEqual(data["apkDownload"]["display"], "none")
        self.assertEqual(data["apkFile"]["display"], "none")
        self.assertNotEqual(data["apkPending"]["display"], "none")
        self.assertEqual(data["apkPending"]["visibility"], "visible")
        self.assertEqual(data["apkState"]["text"], "signing pending")

    def test_published_page_shows_verified_controls_and_hides_pending(self):
        data_apk = b"fake-apk-for-browser-test"
        info = {
            "file": "tamaphony-" + self.version + ".apk",
            "package": self.app["package"],
            "versionName": self.version,
            "versionCode": self.app["versionCode"],
            "bytes": len(data_apk),
            "sha256": android_page.sha256_bytes(data_apk),
            "signerSha256": "b" * 64,
            "permissions": [],
            "signingScheme": "v2",
        }
        published = android_page.fill_published_page(
            self.template, info, self.rules, repo=self.repo, tag=self.tag
        )
        data = self.write_and_inspect("published.html", published)
        self.assertNotEqual(data["apkDownload"]["display"], "none")
        self.assertNotEqual(data["apkFile"]["display"], "none")
        self.assertEqual(data["apkDownload"]["visibility"], "visible")
        self.assertEqual(data["apkFile"]["visibility"], "visible")
        self.assertEqual(data["apkPending"]["display"], "none")
        self.assertEqual(data["apkState"]["text"], "signed release APK")
        self.assertEqual(data["apkSize"]["text"], format(len(data_apk) / 1048576, ".2f"))
        self.assertEqual(data["apkBytes"]["text"], str(len(data_apk)) + " bytes")
        self.assertEqual(data["apkSha"]["text"], info["sha256"])
        self.assertEqual(data["apkDownload"]["href"], self.app["publish"]["downloadUrl"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
