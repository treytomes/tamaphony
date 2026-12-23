// Static-assets Worker for the Tamaphony site.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
