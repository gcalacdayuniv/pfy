<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" name="viewport"/>
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="theme-color" content="#2563eb" />
  <link rel="apple-touch-icon" href="https://img.freepik.com/premium-vector/motorcycle-icon-vector_535345-5750.jpg" />

  <title>Moto Tracker App</title>

  <style>
    :root {
      --bg-color: #f3f4f6; --card-bg: #ffffff; --primary: #2563eb; --primary-hover: #1d4ed8;
      --text-main: #1f2937; --text-muted: #6b7280; --border-color: #e5e7eb;
    }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; padding: 0; background-color: var(--bg-color); color: var(--text-main); margin: 0; -webkit-tap-highlight-color: transparent; }

    .container { max-width: 900px; margin: 0 auto; padding: 0 20px 20px 20px; }
    .header-wrapper { position: sticky; top: 0; background-color: var(--bg-color); padding: 20px 0 15px 0; z-index: 100; }

    .floating-menu {
      position: fixed; bottom: 30px; right: 30px; width: 56px; height: 56px;
      background-color: var(--primary); color: white; border-radius: 50%;
      display: flex; align-items: center; justify-content: center; font-size: 28px;
      box-shadow: 0 4px 10px rgba(0,0,0,0.3); cursor: pointer; z-index: 1000;
      transition: transform 0.2s, background-color 0.2s;
    }
    .floating-menu:active { transform: scale(0.92); background-color: var(--primary-hover); }

    .digital-panel {
      background: #0f172a; border: 4px solid #334155; border-radius: 16px;
      padding: 15px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px;
      box-shadow: inset 0 0 25px rgba(0,0,0,1), 0 4px 6px rgba(0,0,0,0.1);
      cursor: pointer; min-height: 150px;
    }
    .digital-panel:active { transform: scale(0.99); }
    .panel-box { background: #1e293b; padding: 12px; border-radius: 8px; border: 1px solid #0f172a; text-align: center; display: flex; flex-direction: column; justify-content: center; }
    .panel-box.full-width { grid-column: 1 / -1; flex-direction: row; justify-content: space-between; align-items: center; }
    .digital-val { font-family: 'Courier New', Courier, monospace; font-size: 26px; font-weight: bold; color: #38bdf8; text-shadow: 0 0 10px rgba(56, 189, 248, 0.4); display: block; }
    .digital-lbl { font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700; letter-spacing: 1px; margin-bottom: 4px; }

    .modal-overlay { display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.7); z-index: 10000; align-items: center; justify-content: center; overflow-y: auto; padding: 20px 0; }
    .modal-content { background: white; padding: 30px; border-radius: 16px; width: 90%; max-width: 400px; color: #1f2937; position: relative; margin: auto; }
    .close-modal { position: absolute; top: 15px; right: 20px; cursor: pointer; font-size: 28px; font-weight: bold; color: #6b7280; line-height: 1; }

    .form-group { margin-top: 15px; }
    label { font-weight: 600; display: block; margin-bottom: 6px; font-size: 14px; }
    input, select { width: 100%; padding: 12px; border: 1px solid var(--border-color); border-radius: 8px; box-sizing: border-box; font-size: 14px; }
    .btn-container { text-align: center; margin-top: 25px; }
    button { padding: 12px 28px; background-color: var(--primary); color: white; border: none; border-radius: 8px; cursor: pointer; font-size: 16px; font-weight: 600; width: 100%; margin-bottom: 10px; }
    button.secondary { background-color: #e5e7eb; color: #1f2937; }
    button.secondary:hover { background-color: #d1d5db; }
    button:hover { background-color: var(--primary-hover); }
    button:disabled { background-color: #9ca3af; cursor: not-allowed; }

    .logs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 15px; padding-bottom: 100px; margin-top: 15px; }

    .component-card { background: var(--card-bg); border-radius: 12px; padding: 15px; box-shadow: 0 2px 4px rgba(0,0,0,0.05); cursor: pointer; transition: transform 0.2s; }
    .component-card:active { transform: scale(0.98); }
    .comp-title { margin: 0 0 10px 0; font-size: 16px; display: flex; justify-content: space-between; align-items: center; font-weight: 700; }

    .progress-bar-container { position: relative; background: #e5e7eb; height: 24px; border-radius: 6px; overflow: hidden; margin-bottom: 8px; box-shadow: inset 0 1px 3px rgba(0,0,0,0.15); }
    .progress-bar-fill { height: 100%; transition: width 0.3s ease-in-out; }
    .progress-bar-text { position: absolute; top: 0; left: 0; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: bold; color: #ffffff; text-shadow: 1px 1px 2px rgba(0,0,0,0.8), -1px -1px 2px rgba(0,0,0,0.4); letter-spacing: 0.5px; z-index: 2; pointer-events: none; }

    .alert-badge { font-size: 10px; padding: 4px 8px; border-radius: 6px; font-weight: bold; margin-left: 5px; text-transform: uppercase; white-space: nowrap; }
    .alert-badge.good { background: #dcfce7; color: #166534; }
    .alert-badge.warning { background: #fef3c7; color: #b45309; }
    .alert-badge.neardue { background: #fee2e2; color: #ef4444; }
    .alert-badge.overdue { background: #7f1d1d; color: #fca5a5; }
    .alert-badge.replacement { background: #ffedd5; color: #ea580c; }
    .alert-badge.nodata { background: #f3f4f6; color: #4b5563; }

    .info-text { font-size: 13px; font-weight: 600; color: #374151; }
    .action-text { font-size: 12px; color: var(--text-muted); margin-top: 8px; }

    .skeleton-card { background: var(--card-bg); border-radius: 12px; padding: 15px; box-shadow: 0 2px 4px rgba(0,0,0,0.05); }
    .skeleton { background: linear-gradient(90deg, #e2e8f0 25%, #f1f5f9 50%, #e2e8f0 75%); background-size: 200% 100%; animation: skeleton-loading 1.5s infinite; border-radius: 4px; }
    @keyframes skeleton-loading { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
    .skel-title { height: 20px; width: 60%; margin-bottom: 15px; }
    .skel-text { height: 24px; width: 100%; margin-bottom: 8px; }
  </style>
</head>
<body>

  <div class="floating-menu" onclick="openMenuModal()">☰</div>

  <div id="appContainer" class="container">
    <div class="header-wrapper">
      <div class="digital-panel" onclick="openFuelModal()">
        <div class="panel-box full-width">
          <div style="text-align: left;">
            <span class="digital-lbl">ODO (KM)</span>
            <span class="digital-val" id="globalOdo">--</span>
          </div>
          <div style="text-align: right;">
            <span class="digital-lbl">Last Full Tank</span>
            <span class="digital-val" id="lastFullDate" style="font-size: 18px;">--</span>
          </div>
        </div>
        <div class="panel-box">
          <span class="digital-lbl">Avg KM/L</span>
          <span class="digital-val" id="avgCons" style="font-size: 20px;">--</span>
        </div>
        <div class="panel-box">
          <span class="digital-lbl">Est. Range</span>
          <span class="digital-val" id="estRange" style="font-size: 20px;">--</span>
        </div>
      </div>
    </div>

    <div id="logsContainer" class="logs-grid"></div>
  </div>

  <!-- MENU MODAL -->
  <div class="modal-overlay" id="menuModal">
    <div class="modal-content">
      <span class="close-modal" onclick='closeModal("menuModal")'>&times;</span>
      <h2 style="margin-top:0;">Menu</h2>
      <div class="btn-container">
        <button onclick="openAddCompModal()">Add New Component</button>
        <button onclick="openChangePinModal()" class="secondary">Change PIN</button>
      </div>
    </div>
  </div>

  <!-- ADD COMPONENT MODAL -->
  <div class="modal-overlay" id="addCompModal">
    <div class="modal-content">
      <span class="close-modal" onclick='closeModal("addCompModal")'>&times;</span>
      <h2 style="margin-top:0;">Add Component</h2>
      <form id="addCompForm">
        <div class="form-group"><label>Component Name</label><input name="component" required type="text"/></div>
        <div class="form-group"><label>KM Interval</label><input name="km" required type="number"/></div>
        <div class="form-group"><label>Months Interval (Optional)</label><input name="mo" type="number"/></div>
        <div class="form-group pin-group"><label>PIN Code</label><input name="pin" type="password" pattern="[0-9]*" inputmode="numeric"/></div>
        <div class="btn-container"><button type="submit" id="submitAddCompBtn">Save Component</button></div>
      </form>
      <div id="addCompStatus" style="text-align: center; margin-top: 15px; font-size: 14px;"></div>
    </div>
  </div>

  <!-- EDIT CONFIG MODAL -->
  <div class="modal-overlay" id="editCompModal">
    <div class="modal-content">
      <span class="close-modal" onclick='closeModal("editCompModal")'>&times;</span>
      <h2 style="margin-top:0;">Edit Intervals</h2>
      <h3 id="editCompTitle" style="color: var(--primary); margin-top: -10px;"></h3>
      <form id="editCompForm">
        <input type="hidden" id="editCompName" name="component" />
        <div class="form-group"><label>KM Interval</label><input id="editKm" name="km" required type="number"/></div>
        <div class="form-group"><label>Months Interval (Optional)</label><input id="editMo" name="mo" type="number"/></div>
        <div class="form-group pin-group"><label>PIN Code</label><input name="pin" type="password" pattern="[0-9]*" inputmode="numeric"/></div>
        <div class="btn-container"><button type="submit" id="submitEditCompBtn">Update</button></div>
      </form>
      <div id="editCompStatus" style="text-align: center; margin-top: 15px; font-size: 14px;"></div>
    </div>
  </div>

  <!-- CHANGE PIN MODAL -->
  <div class="modal-overlay" id="changePinModal">
    <div class="modal-content">
      <span class="close-modal" onclick='closeModal("changePinModal")'>&times;</span>
      <h2 style="margin-top:0;">Change PIN</h2>
      <form id="changePinForm">
        <div class="form-group"><label>Current PIN</label><input name="pin" required type="password" pattern="[0-9]*" inputmode="numeric"/></div>
        <div class="form-group"><label>New PIN</label><input name="new_pin" required type="password" pattern="[0-9]*" inputmode="numeric"/></div>
        <div class="btn-container"><button type="submit" id="submitChangePinBtn">Change PIN</button></div>
      </form>
      <div id="changePinStatus" style="text-align: center; margin-top: 15px; font-size: 14px;"></div>
    </div>
  </div>

  <!-- FUEL MODAL -->
  <div class="modal-overlay" id="fuelModal">
    <div class="modal-content">
      <span class="close-modal" onclick='closeModal("fuelModal")'>&times;</span>
      <h2 style="margin-top:0;">Fuel Up</h2>
      <form id="fuelForm">
        <div class="form-group"><label>Liters Added</label><input name="liters" step="0.01" required type="number"/></div>
        <div class="form-group"><label>Odometer (KM)</label><input name="odometer" type="number" placeholder="Blank if Booster"/></div>
        <div class="form-group pin-group"><label>PIN Code</label><input name="pin" type="password" pattern="[0-9]*" inputmode="numeric"/></div>
        <div class="btn-container"><button type="submit" id="submitFuelBtn">Save</button></div>
      </form>
      <div id="fuelStatus" style="text-align: center; margin-top: 15px; font-size: 14px;"></div>
    </div>
  </div>

  <!-- COMPONENT MAINTENANCE MODAL -->
  <div class="modal-overlay" id="compModal">
    <div class="modal-content">
      <span class="close-modal" onclick='closeModal("compModal")'>&times;</span>
      <h2 style="margin-top:0; border-bottom: 2px solid var(--primary); padding-bottom: 10px; display: flex; align-items: center; padding-right: 30px;">
        <span id="modalCompTitle"></span>
        <span style="cursor:pointer; font-size: 20px; color: #6b7280; margin-left: 10px;" onclick="openEditCompModal()" title="Edit Interval">⚙️</span>
      </h2>

      <button type="button" onclick="togglePrevRemark()" style="background: #e5e7eb; color: #1f2937; margin-bottom: 15px; font-size: 14px; padding: 8px; width: 100%; border: none; border-radius: 8px; cursor: pointer;">Show Previous Remark</button>
      <div id="prevRemarkText" style="display:none; font-size: 13px; color: #4b5563; background: #f9fafb; padding: 12px; border-radius: 8px; border: 1px solid #e5e7eb; margin-bottom: 15px;"></div>

      <form id="compForm">
        <input type="hidden" id="compName" name="component" />
        <div class="form-group">
          <label>Action</label>
          <select name="action" required>
            <option value="Inspect">Inspect</option>
            <option value="Cleaned">Cleaned</option>
            <option value="Replaced">Replaced</option>
            <option value="Not Working">Not Working</option>
          </select>
        </div>
        <div class="form-group"><label>Current Odometer (KM)</label><input id="compOdo" name="odometer" required type="number"/></div>
        <div class="form-group"><label>Remarks</label><input type="text" name="remarks" placeholder="Notes..." /></div>
        <div class="form-group pin-group"><label>PIN Code</label><input name="pin" type="password" pattern="[0-9]*" inputmode="numeric"/></div>
        <div class="btn-container"><button type="submit" id="submitCompBtn">Submit Record</button></div>
      </form>
      <div id="compStatus" style="text-align: center; margin-top: 15px; font-size: 14px;"></div>
    </div>
  </div>

  <script>
    const manifestData = {
      name: "Moto Tracker",
      short_name: "MotoApp",
      display: "standalone",
      start_url: window.location.href,
      background_color: "#f3f4f6",
      theme_color: "#2563eb",
      icons: [{ src: "https://img.freepik.com/premium-vector/motorcycle-icon-vector_535345-5750.jpg", sizes: "512x512", type: "image/jpeg" }]
    };
    const manifestBlob = new Blob([JSON.stringify(manifestData)], { type: "application/json" });
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = URL.createObjectURL(manifestBlob);
    document.head.appendChild(link);

    const WEB_APP_URL = "/api";

    let globalMaxOdo = 0;
    let globalMaintenanceData = [];
    let dynamicConfig = {};
    let appPin = "1234";
    const PIN_KEY = "motoAppSavedPin";

    function getValidPin() {
      try {
        const stored = JSON.parse(localStorage.getItem(PIN_KEY));
        if (stored && stored.expires > Date.now() && stored.pin === appPin) return stored.pin;
      } catch (e) {}
      return null;
    }

    function setValidPin(pin) {
      localStorage.setItem(PIN_KEY, JSON.stringify({ pin: pin, expires: Date.now() + 7 * 24 * 60 * 60 * 1000 }));
    }

    function updatePinUI() {
      const hasPin = getValidPin() !== null;
      document.querySelectorAll(".pin-group").forEach(el => {
        const input = el.querySelector("input");
        if (hasPin) {
          el.style.display = "none";
          if (input) input.removeAttribute("required");
        } else {
          el.style.display = "block";
          if (input) input.setAttribute("required", "required");
        }
      });
    }

    function closeModal(id) { document.getElementById(id).style.display = "none"; }
    window.onclick = function(e) { if (e.target.className === "modal-overlay") e.target.style.display = "none"; };

    function openMenuModal() { document.getElementById("menuModal").style.display = "flex"; }
    function openAddCompModal() {
      closeModal("menuModal");
      document.getElementById("addCompModal").style.display = "flex";
      document.getElementById("addCompStatus").innerText = "";
      updatePinUI();
    }
    function openChangePinModal() {
      closeModal("menuModal");
      document.getElementById("changePinModal").style.display = "flex";
      document.getElementById("changePinStatus").innerText = "";
    }
    function openFuelModal() {
      document.getElementById("fuelModal").style.display = "flex";
      document.getElementById("fuelStatus").innerText = "";
      updatePinUI();
    }
    function openCompModal(comp) {
      document.getElementById("compModal").style.display = "flex";
      document.getElementById("modalCompTitle").innerText = comp;
      document.getElementById("compName").value = comp;
      document.getElementById("compOdo").value = globalMaxOdo > 0 ? globalMaxOdo : "";
      document.getElementById("compStatus").innerText = "";
      document.getElementById("prevRemarkText").style.display = "none";
      updatePinUI();

      const logs = globalMaintenanceData
        .filter(r => r.Component === comp)
        .sort((a, b) => new Date(b.Date) - new Date(a.Date));
      const el = document.getElementById("prevRemarkText");
      if (logs.length > 0) {
        el.innerHTML = `<strong>${new Date(logs[0].Date).toLocaleDateString()} (${logs[0].Action}):</strong><br/>${logs[0].Remarks || "No remarks."}`;
      } else {
        el.innerHTML = "No previous records.";
      }
    }
    function openEditCompModal() {
      const comp = document.getElementById("modalCompTitle").innerText;
      closeModal("compModal");
      document.getElementById("editCompModal").style.display = "flex";
      document.getElementById("editCompTitle").innerText = comp;
      document.getElementById("editCompName").value = comp;
      document.getElementById("editKm").value = dynamicConfig[comp].km;
      document.getElementById("editMo").value = dynamicConfig[comp].mo || "";
      document.getElementById("editCompStatus").innerText = "";
      updatePinUI();
    }
    function togglePrevRemark() {
      const el = document.getElementById("prevRemarkText");
      el.style.display = el.style.display === "none" ? "block" : "none";
    }

    function handleFormSubmit(formId, typeStr, btnId, statusId) {
      document.getElementById(formId).addEventListener("submit", function(e) {
        e.preventDefault();
        const btn = document.getElementById(btnId);
        const status = document.getElementById(statusId);

        const pinInputEl = this.querySelector('input[name="pin"]');
        let enteredPin = (pinInputEl && pinInputEl.hasAttribute("required")) ? pinInputEl.value : (getValidPin() || appPin);
        if (typeStr === "change_pin") enteredPin = pinInputEl.value;

        if (enteredPin !== appPin) {
          status.style.color = "#ef4444";
          status.innerText = "Incorrect PIN!";
          return;
        }
        if (typeStr !== "change_pin") setValidPin(enteredPin);

        btn.disabled = true;
        status.style.color = "var(--text-main)";
        status.innerText = "Saving...";

        const data = new URLSearchParams(new FormData(this));
        data.append("type", typeStr);

        fetch(WEB_APP_URL, { method: "POST", body: data })
          .then(res => {
            if (!res.ok) throw new Error("Request failed");
            status.style.color = "#10b981";
            status.innerText = "Saved!";
            if (typeStr === "change_pin") {
              appPin = this.querySelector('input[name="new_pin"]').value;
              setValidPin(appPin);
            }
            setTimeout(() => {
              closeModal(formId.replace("Form", "Modal"));
              btn.disabled = false;
              this.reset();
              status.innerText = "";
              loadDashboardData();
            }, 800);
          })
          .catch(() => {
            status.style.color = "#ef4444";
            status.innerText = "Error saving record.";
            btn.disabled = false;
          });
      });
    }

    handleFormSubmit("fuelForm", "fuel", "submitFuelBtn", "fuelStatus");
    handleFormSubmit("compForm", "maintenance", "submitCompBtn", "compStatus");
    handleFormSubmit("addCompForm", "config_add", "submitAddCompBtn", "addCompStatus");
    handleFormSubmit("editCompForm", "config_edit", "submitEditCompBtn", "editCompStatus");
    handleFormSubmit("changePinForm", "change_pin", "submitChangePinBtn", "changePinStatus");

    function loadDashboardData() {
      const container = document.getElementById("logsContainer");
      container.innerHTML = `
        <div class="skeleton-card"><div class="skeleton skel-title"></div><div class="skeleton skel-text"></div><div class="skeleton skel-text"></div></div>
        <div class="skeleton-card"><div class="skeleton skel-title"></div><div class="skeleton skel-text"></div><div class="skeleton skel-text"></div></div>
      `;

      fetch(WEB_APP_URL)
        .then(res => res.json())
        .then(data => {
          if (data.settings) {
            const pinObj = data.settings.find(s => s.Setting === "PIN");
            if (pinObj) appPin = pinObj.Value.toString();
          }

          container.innerHTML = "";
          const fData = data.fuel || [];
          globalMaintenanceData = data.maintenance || [];
          const configData = data.config || [];

          dynamicConfig = {};
          configData.forEach(row => {
            dynamicConfig[row.Component] = {
              km: Number(row.KM_Interval) || 0,
              mo: row.Months_Interval ? Number(row.Months_Interval) : null
            };
          });

          globalMaxOdo = Math.max(
            0,
            ...fData.map(r => Number(r.Odometer || 0)),
            ...globalMaintenanceData.map(r => Number(r.Odometer || 0))
          );
          document.getElementById("globalOdo").innerText = globalMaxOdo.toLocaleString();

          if (fData.length > 0) {
            const fullTanks = fData
              .map((r, i) => {
                const hasOdo = r.Odometer !== null && r.Odometer !== "" && !isNaN(r.Odometer);
                const isFull = r.IsFullTank == 1 || String(r.IsFullTank).toLowerCase() === "true" || String(r.IsFullTank) === "1";
                return (hasOdo && isFull) ? i : -1;
              })
              .filter(i => i !== -1);

            if (fullTanks.length > 0) {
              document.getElementById("lastFullDate").innerText = new Date(fData[fullTanks[0]].Date).toLocaleDateString("en-US", {
                month: "short", day: "numeric", year: "numeric"
              });
            } else {
              document.getElementById("lastFullDate").innerText = "No Full Tanks";
            }

            if (fullTanks.length >= 2) {
              const latestIdx = fullTanks[0];
              const oldestIdx = fullTanks.length >= 3 ? fullTanks[2] : fullTanks[1];

              let totalLiters = 0;
              for (let k = latestIdx; k < oldestIdx; k++) {
                totalLiters += parseFloat(fData[k].Liters || 0);
              }

              const dist = parseFloat(fData[latestIdx].Odometer) - parseFloat(fData[oldestIdx].Odometer);

              if (totalLiters > 0 && dist > 0) {
                const avg = dist / totalLiters;
                document.getElementById("avgCons").innerText = avg.toFixed(2);

                let boosterLiters = 0;
                for (let j = 0; j < latestIdx; j++) {
                  boosterLiters += parseFloat(fData[j].Liters || 0);
                }
                document.getElementById("estRange").innerText = Math.round((5.5 + boosterLiters) * avg - 4).toLocaleString() + " km";
              } else {
                document.getElementById("avgCons").innerText = "Math Err";
                document.getElementById("estRange").innerText = "Math Err";
              }
            } else {
              document.getElementById("avgCons").innerText = "Need 2 Full";
              document.getElementById("estRange").innerText = "Need 2 Full";
            }
          } else {
            document.getElementById("avgCons").innerText = "No Data";
            document.getElementById("estRange").innerText = "No Data";
          }

          Object.keys(dynamicConfig).forEach(comp => {
            const logs = globalMaintenanceData
              .filter(r => r.Component === comp)
              .sort((a, b) => new Date(b.Date) - new Date(a.Date));
            const latest = logs[0];
            let cardStatus = { color: "#9ca3af", badge: "No Data", class: "nodata" };
            let barsHtml = "";

            if (latest) {
              const kmDiff = globalMaxOdo - Number(latest.Odometer);
              const mDiff = (new Date() - new Date(latest.Date)) / (1000 * 60 * 60 * 24 * 30.44);
              const getStat = p => {
                if (p >= 100) return { color: "#b91c1c", badge: "Overdue", class: "overdue" };
                if (p >= 90) return { color: "#ef4444", badge: "Near Due", class: "neardue" };
                if (p >= 70) return { color: "#f59e0b", badge: "Warning", class: "warning" };
                return { color: "#10b981", badge: "Good", class: "good" };
              };

              const kmPct = (kmDiff / dynamicConfig[comp].km) * 100;
              const kmStat = getStat(kmPct);
              cardStatus = kmStat;
              barsHtml += `<div class="progress-bar-container"><div class="progress-bar-fill" style="width:${Math.min(kmPct, 100)}%;background:${kmStat.color}"></div><div class="progress-bar-text">${(dynamicConfig[comp].km - kmDiff).toLocaleString()}/${dynamicConfig[comp].km.toLocaleString()} km - ${Math.round(kmPct)}%</div></div>`;

              if (dynamicConfig[comp].mo) {
                const moPct = (mDiff / dynamicConfig[comp].mo) * 100;
                const moStat = getStat(moPct);
                if (moPct > kmPct) cardStatus = moStat;
                barsHtml += `<div class="progress-bar-container"><div class="progress-bar-fill" style="width:${Math.min(moPct, 100)}%;background:${moStat.color}"></div><div class="progress-bar-text">${(dynamicConfig[comp].mo - mDiff).toFixed(1)}/${dynamicConfig[comp].mo} mo - ${Math.round(moPct)}%</div></div>`;
              }

              if (latest.Action === "Not Working") {
                cardStatus = { color: "#ea580c", badge: "For Replacement", class: "replacement" };
              }
            } else {
              barsHtml = `<div class="info-text" style="margin-bottom:15px;">Waiting for record.</div>`;
            }

            const card = document.createElement("div");
            card.className = "component-card";
            card.style.border = `1px solid ${cardStatus.color}`;
            card.onclick = () => openCompModal(comp);
            card.innerHTML = `<div class="comp-title"><span>${comp}</span><span class="alert-badge ${cardStatus.class}">${cardStatus.badge}</span></div>${barsHtml}<div class="action-text">Updated: ${latest ? latest.Action : "--"} @ ${latest ? Number(latest.Odometer).toLocaleString() : "--"} km</div>`;
            container.appendChild(card);
          });
        })
        .catch(() => {
          container.innerHTML = '<p style="text-align:center; color:#ef4444;">Error loading data.</p>';
        });
    }

    loadDashboardData();
  </script>
</body>
</html>
