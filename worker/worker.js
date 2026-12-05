const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async fetch(request, env) {
    // Handle CORS preflight requests
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    // GET: Fetch all data
    if (request.method === "GET") {
      try {
        const maintenance = await env.DB.prepare("SELECT * FROM MaintenanceLog ORDER BY id DESC").all();
        const fuel = await env.DB.prepare("SELECT * FROM FuelLog ORDER BY id DESC").all();
        const config = await env.DB.prepare("SELECT * FROM Config").all();
        const settings = await env.DB.prepare("SELECT * FROM Settings").all();

        return new Response(JSON.stringify({
          maintenance: maintenance.results,
          fuel: fuel.results,
          config: config.results,
          settings: settings.results
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: corsHeaders });
      }
    }

    // POST: Save data
    if (request.method === "POST") {
      const formData = await request.formData();
      const type = formData.get("type");
      const cleanDate = new Date().toLocaleString("en-US", {timeZone: "Asia/Manila", hour12: false}).replace(',', '');

      try {
        if (type === "bulk_migrate") {
          const pin = formData.get("pin");
          const dbPinRow = await env.DB.prepare("SELECT Value FROM Settings WHERE Setting = 'PIN'").first();
          if (pin !== (dbPinRow ? dbPinRow.Value : "1234")) return new Response("Invalid PIN", { status: 403, headers: corsHeaders });

          const payload = JSON.parse(formData.get("payload"));
          let statements = [];
          statements.push(env.DB.prepare("DELETE FROM FuelLog"), env.DB.prepare("DELETE FROM MaintenanceLog"), env.DB.prepare("DELETE FROM Config"));

          payload.fuel.forEach(r => statements.push(env.DB.prepare("INSERT INTO FuelLog (Date, Odometer, Liters, IsFullTank) VALUES (?, ?, ?, ?)").bind(r.Date, r.Odometer, r.Liters, r.IsFullTank)));
          payload.maintenance.forEach(r => statements.push(env.DB.prepare("INSERT INTO MaintenanceLog (Date, Component, Action, Remarks, Odometer) VALUES (?, ?, ?, ?, ?)").bind(r.Date, r.Component, r.Action, r.Remarks, r.Odometer)));
          payload.config.forEach(r => statements.push(env.DB.prepare("INSERT INTO Config (Component, KM_Interval, Months_Interval) VALUES (?, ?, ?)").bind(r.Component, r.KM_Interval, r.Months_Interval)));

          const BATCH_SIZE = 90;
          for (let i = 0; i < statements.length; i += BATCH_SIZE) { await env.DB.batch(statements.slice(i, i + BATCH_SIZE)); }
          return new Response(JSON.stringify({ result: "success" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }

        if (type === "maintenance") {
          await env.DB.prepare("INSERT INTO MaintenanceLog (Date, Component, Action, Remarks, Odometer) VALUES (?, ?, ?, ?, ?)")
            .bind(cleanDate, formData.get("component"), formData.get("action"), formData.get("remarks"), Number(formData.get("odometer"))).run();
        } 
        else if (type === "fuel") {
          const odo = formData.get("odometer");
          await env.DB.prepare("INSERT INTO FuelLog (Date, Odometer, Liters, IsFullTank) VALUES (?, ?, ?, ?)")
            .bind(cleanDate, odo ? Number(odo) : null, Number(formData.get("liters")), odo ? 1 : 0).run();
        } 
        else if (type === "config_add" || type === "config_edit") {
          const comp = formData.get("component");
          const km = Number(formData.get("km")), mo = formData.get("mo") ? Number(formData.get("mo")) : null;
          const exists = await env.DB.prepare("SELECT * FROM Config WHERE Component = ?").bind(comp).first();
          if (exists) await env.DB.prepare("UPDATE Config SET KM_Interval = ?, Months_Interval = ? WHERE Component = ?").bind(km, mo, comp).run();
          else await env.DB.prepare("INSERT INTO Config (Component, KM_Interval, Months_Interval) VALUES (?, ?, ?)").bind(comp, km, mo).run();
        } 
        else if (type === "change_pin") {
          await env.DB.prepare("UPDATE Settings SET Value = ? WHERE Setting = 'PIN'").bind(formData.get("new_pin")).run();
        }

        return new Response(JSON.stringify({ result: "success" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500, headers: corsHeaders });
      }
    }

    return new Response("Not Found", { status: 404, headers: corsHeaders });
  }
};
