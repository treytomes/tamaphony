// Static-assets Worker for the Tamaphony site.
// The host redirects .html paths to clean URLs by default (307). Serve the two
// page paths directly instead, so android.html and lcd-demo.html answer 200 and
// links such as the Android download page work the same here and on GitHub Pages.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if ((url.pathname === "/android.html" || url.pathname === "/lcd-demo.html") &&
        (request.method === "GET" || request.method === "HEAD")) {
      const target = new URL(request.url);
      target.pathname = url.pathname.replace(/\.html$/, "");
      return env.ASSETS.fetch(new Request(target.toString(), request));
    }
    return env.ASSETS.fetch(request);
  },
};
