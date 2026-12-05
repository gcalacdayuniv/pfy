export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api") {
      if (!env.API_URL) {
        return new Response(JSON.stringify({ error: "API_URL secret is not configured" }), {
          status: 500,
          headers: { "Content-Type": "application/json" }
        });
      }

      const targetUrl = env.API_URL.trim().replace(/\/+$/, "");
      const init = {
        method: request.method,
        headers: {}
      };

      const contentType = request.headers.get("Content-Type");
      if (contentType) {
        init.headers["Content-Type"] = contentType;
      }

      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = await request.arrayBuffer();
      }

      const upstream = await fetch(targetUrl, init);
      const body = await upstream.arrayBuffer();

      return new Response(body, {
        status: upstream.status,
        headers: {
          "Content-Type": upstream.headers.get("Content-Type") || "application/json"
        }
      });
    }

    return env.ASSETS.fetch(request);
  }
};
