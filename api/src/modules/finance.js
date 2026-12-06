const ALLOWED_REGULARITY = new Set(["Fixed", "Regular", "Occasional", "One-time"]);
const ALLOWED_NECESSITY = new Set(["Need", "Want", "Savings"]);
const MAX_TRANSACTIONS = 5000;

const DEFAULT_GROUPS = {
  fuel: {
    main_group: "Personal",
    sub_group_1: "Transportation",
    sub_group_2: "Gas"
  },
  maintenance: {
    main_group: "Personal",
    sub_group_1: "Transportation",
    sub_group_2: "Click 150i - PFY"
  }
};

const preflightHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

const postCorsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json"
};

function financeJson(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: postCorsHeaders
  });
}

function formatIsoDate(dateStr) {
  if (!dateStr) return null;
  const str = String(dateStr).trim();

  const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  }

  const usMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (usMatch) {
    return `${usMatch[3]}-${usMatch[1].padStart(2, "0")}-${usMatch[2].padStart(2, "0")}`;
  }

  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function pickGroup(cfgValue, fallback) {
  if (typeof cfgValue === "string" && cfgValue.trim()) {
    return cfgValue.trim();
  }
  return fallback;
}

function applyFinanceMeta(tx, cfg, defaults) {
  tx.main_group = pickGroup(cfg?.main_group, defaults.main_group);
  tx.sub_group_1 = pickGroup(cfg?.sub_group_1, defaults.sub_group_1);
  tx.sub_group_2 = pickGroup(cfg?.sub_group_2, defaults.sub_group_2);

  if (cfg && typeof cfg === "object") {
    if (ALLOWED_REGULARITY.has(cfg.regularity)) {
      tx.regularity = cfg.regularity;
    }

    if (ALLOWED_NECESSITY.has(cfg.necessity)) {
      tx.necessity = cfg.necessity;
    }

    if (cfg.exclude === true || cfg.exclude === "true") {
      tx.exclude = true;
    } else if (cfg.exclude === false || cfg.exclude === "false") {
      tx.exclude = false;
    }
  }

  return tx;
}

export async function handleFinanceRequest(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: preflightHeaders });
  }

  if (request.method !== "POST") {
    return financeJson({ success: false, message: "Method not allowed" }, 405);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return financeJson({ success: false, message: "Invalid JSON body" }, 400);
  }

  if (!body || body.action !== "ProfessionalFinanceDashboard") {
    return financeJson({ success: false, message: "Unsupported action" }, 400);
  }

  try {
    let financeConfig = { fuel: {}, maintenance: {} };
    try {
      const cfgRow = await env.DB.prepare(
        "SELECT Value FROM Settings WHERE Setting = 'FINANCE_CONFIG'"
      ).first();
      if (cfgRow && cfgRow.Value) {
        const parsed = JSON.parse(cfgRow.Value);
        financeConfig = {
          fuel: parsed.fuel || {},
          maintenance: parsed.maintenance || {}
        };
      }
    } catch {
      // Settings table or JSON not initialized yet; fall back to defaults
    }

    let fuelRows = [];
    try {
      const fuelRes = await env.DB.prepare(
        "SELECT id, Date, Odometer, Liters, Cost FROM FuelLog WHERE Cost IS NOT NULL AND Cost > 0 ORDER BY id DESC LIMIT ?"
      )
        .bind(MAX_TRANSACTIONS)
        .all();
      fuelRows = fuelRes.results || [];
    } catch (err) {
      if (!String(err.message).includes("no such column") && !String(err.message).includes("no such table")) {
        throw err;
      }
    }

    let maintRows = [];
    try {
      const maintRes = await env.DB.prepare(
        "SELECT id, Date, Component, Action, Remarks, Cost FROM MaintenanceLog WHERE Cost IS NOT NULL AND Cost > 0 ORDER BY id DESC LIMIT ?"
      )
        .bind(MAX_TRANSACTIONS)
        .all();
      maintRows = maintRes.results || [];
    } catch (err) {
      if (!String(err.message).includes("no such column") && !String(err.message).includes("no such table")) {
        throw err;
      }
    }

    const transactions = [];

    for (const r of fuelRows) {
      const amount = Number(r.Cost);
      const date = formatIsoDate(r.Date);
      if (!Number.isFinite(amount) || amount <= 0 || !date) continue;

      const liters = Number(r.Liters || 0);
      const odoText = r.Odometer ? ` @ ${Number(r.Odometer).toLocaleString("en-US")} km` : " - Booster";
      const tx = applyFinanceMeta(
        {
          id: `fuel-${r.id}`,
          date,
          type: "Expense",
          description: `Fuel (${liters.toFixed(2)} L${odoText})`,
          amount
        },
        financeConfig.fuel,
        DEFAULT_GROUPS.fuel
      );
      transactions.push(tx);
    }

    for (const r of maintRows) {
      const amount = Number(r.Cost);
      const date = formatIsoDate(r.Date);
      if (!Number.isFinite(amount) || amount <= 0 || !date) continue;

      const remarks = r.Remarks && String(r.Remarks).trim() ? ` (${String(r.Remarks).trim()})` : "";
      const tx = applyFinanceMeta(
        {
          id: `maint-${r.id}`,
          date,
          type: "Expense",
          description: `${r.Component} - ${r.Action}${remarks}`,
          amount
        },
        financeConfig.maintenance,
        DEFAULT_GROUPS.maintenance
      );
      transactions.push(tx);
    }

    transactions.sort((a, b) => b.date.localeCompare(a.date));

    return financeJson({
      success: true,
      data: {
        transactions: transactions.slice(0, MAX_TRANSACTIONS)
      }
    });
  } catch (err) {
    return financeJson({ success: false, message: err.message || "Database error" }, 500);
  }
}
