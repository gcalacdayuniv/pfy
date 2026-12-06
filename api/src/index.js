import { corsHeaders, jsonResponse } from "./modules/cors.js";
import { handleGetDashboard } from "./modules/dashboard.js";
import { handleRecordPost } from "./modules/records.js";
import { handleFinanceRequest } from "./modules/finance.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, "") || "/";
    const contentType = (request.headers.get("Content-Type") || "").toLowerCase();

    if (pathname === "/finance") {
      return await handleFinanceRequest(request, env);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method === "POST" && contentType.includes("application/json")) {
      return await handleFinanceRequest(request, env);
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
