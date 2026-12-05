import { corsHeaders, jsonResponse } from "./modules/cors.js";
import { handleGetDashboard } from "./modules/dashboard.js";
import { handleRecordPost } from "./modules/records.js";
import { handleBulkMigrate } from "./modules/migrate.js";

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      if (request.method === "GET") {
        return await handleGetDashboard(env);
      }

      if (request.method === "POST") {
        const formData = await request.formData();
        const type = formData.get("type");

        if (type === "bulk_migrate") {
          return await handleBulkMigrate(formData, env);
        }

        return await handleRecordPost(type, formData, env);
      }

      return jsonResponse({ error: "Method Not Allowed" }, 405);
    } catch (e) {
      return jsonResponse({ error: e.message }, 500);
    }
  }
};
