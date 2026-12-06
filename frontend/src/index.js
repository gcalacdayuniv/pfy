export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api") {
      if (!env.API && !env.API_URL) {
        return new Response(JSON.stringify({ error: "Neither API service binding nor API_URL secret is configured" }), {
          status: 500,
          headers: { "Content-Type": "application/json" }
        });
      }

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

      try {
        const upstream = env.API
          ? await env.API.fetch(new Request("https://pfy-api.internal/", init))
          : await fetch(env.API_URL.trim().replace(/\/+$/, ""), init);

        const body = await upstream.arrayBuffer();

        return new Response(body, {
          status: upstream.status,
          headers: {
            "Content-Type": upstream.headers.get("Content-Type") || "application/json"
          }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: `Proxy error: ${err.message}` }), {
          status: 502,
          headers: { "Content-Type": "application/json" }
        });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
