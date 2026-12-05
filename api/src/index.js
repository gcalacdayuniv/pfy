import { corsHeaders, jsonResponse } from "./modules/cors.js";
import { handleGetDashboard } from "./modules/dashboard.js";
import { handleRecordPost } from "./modules/records.js";
import { handleFinanceRequest } from "./modules/finance.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/v1/")) {
      return await handleFinanceRequest(request, env, url);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    try {
      if (request.method === "GET") {
        return await handleGetDashboard(env);
      }

      if (request.method === "POST") {
        const formData = await request.formData();
        const type = formData.get("type");
        return await handleRecordPost(type, formData, env);
      }

      return jsonResponse({ error: "Method Not Allowed" }, 405);
    } catch (e) {
      return jsonResponse({ error: e.message }, 500);
    }
  }
};
