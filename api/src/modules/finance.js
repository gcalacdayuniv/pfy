const ALLOWED_REGULARITY = new Set(["Fixed", "Regular", "Occasional", "One-time"]);
const ALLOWED_NECESSITY = new Set(["Need", "Want", "Savings"]);
const SUB_GROUP_KEYS = ["sub_group_1", "sub_group_2", "sub_group_3", "sub_group_4", "sub_group_5"];
const MAX_TRANSACTIONS = 5000;

const DEFAULT_GROUPS = {
  fuel: {
    main_group: "Personal",
    sub_group_1: "Transportation",
    sub_group_2: "Gas",
    sub_group_3: "",
    sub_group_4: "",
    sub_group_5: ""
  },
  maintenance: {
    main_group: "Personal",
    sub_group_1: "Transportation",
    sub_group_2: "Click 150i - PFY",
    sub_group_3: "",
    sub_group_4: "",
    sub_group_5: ""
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

function cleanText(val) {
  return typeof val === "string" ? val.trim() : "";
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

function mergeSubGroups(baseArr, overrideObj) {
  if (!overrideObj || typeof overrideObj !== "object") return baseArr;
  const ovArr = SUB_GROUP_KEYS.map(k => cleanText(overrideObj[k]));
  const firstIdx = ovArr.findIndex(v => v !== "");
  if (firstIdx === -1) return baseArr;
  return SUB_GROUP_KEYS.map((_, i) => (i < firstIdx ? baseArr[i] : ovArr[i]));
}

function applyFinanceMeta(tx, cfg, defaults, override = null) {
  const mainGroup =
    cleanText(override?.main_group) ||
    cleanText(cfg?.main_group) ||
    cleanText(defaults?.main_group);

  if (mainGroup) {
    tx.main_group = mainGroup;
  }

  const defaultSubs = SUB_GROUP_KEYS.map(k => cleanText(defaults?.[k]));
  const cfgSubs = mergeSubGroups(defaultSubs, cfg);
  const finalSubs = mergeSubGroups(cfgSubs, override).filter(Boolean).slice(0, 5);

  if (finalSubs.length > 1) {
    tx.sub_groups = finalSubs;
  } else if (finalSubs.length === 1) {
    tx.sub_group = finalSubs[0];
  }

  const regularity = ALLOWED_REGULARITY.has(override?.regularity)
    ? override.regularity
    : (ALLOWED_REGULARITY.has(cfg?.regularity) ? cfg.regularity : "");

  const necessity = ALLOWED_NECESSITY.has(override?.necessity)
    ? override.necessity
    : (ALLOWED_NECESSITY.has(cfg?.necessity) ? cfg.necessity : "");

  if (regularity) {
    tx.regularity = regularity;
  }

  if (necessity) {
    tx.necessity = necessity;
  }

  if (cfg && typeof cfg === "object") {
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
    let financeConfig = { fuel: {}, maintenance: {}, components: {} };
    try {
      const cfgRow = await env.DB.prepare(
        "SELECT Value FROM Settings WHERE Setting = 'FINANCE_CONFIG'"
      ).first();
      if (cfgRow && cfgRow.Value) {
        const parsed = JSON.parse(cfgRow.Value);
        financeConfig = {
          fuel: parsed.fuel || {},
          maintenance: parsed.maintenance || {},
          components: parsed.components || {}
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
          amount: Number(amount.toFixed(2))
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

      const compOverride = financeConfig.components[r.Component] || null;
      const tx = applyFinanceMeta(
        {
          id: `maint-${r.id}`,
          date,
          type: "Expense",
          description: `${r.Component} - ${r.Action}`,
          amount: Number(amount.toFixed(2))
        },
        financeConfig.maintenance,
        DEFAULT_GROUPS.maintenance,
        compOverride
      );

      const remarks = r.Remarks ? String(r.Remarks).trim() : "";
      if (remarks) {
        tx.notes = remarks;
      }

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
