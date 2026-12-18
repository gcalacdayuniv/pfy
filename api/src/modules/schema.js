let schemaReady = false;

export async function ensureSchema(env) {
  if (schemaReady) return;

  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS MaintenanceLog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      Date TEXT,
      Component TEXT,
      Action TEXT,
      Remarks TEXT,
      Odometer INTEGER,
      Cost REAL
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS FuelLog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      Date TEXT,
      Odometer INTEGER,
      Liters REAL,
      IsFullTank BOOLEAN,
      Cost REAL
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS Config (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      Component TEXT,
      KM_Interval INTEGER,
      Months_Interval INTEGER
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS InstantLog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      Date TEXT,
      Km REAL,
      Rate REAL,
      Cost REAL,
      Remarks TEXT
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS Settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      Setting TEXT,
      Value TEXT
    )`)
  ]);

  const fuelCols = await env.DB.prepare("PRAGMA table_info(FuelLog)").all();
  if (!fuelCols.results.some(c => c.name === "Cost")) {
    await env.DB.prepare("ALTER TABLE FuelLog ADD COLUMN Cost REAL").run();
  }

  const maintCols = await env.DB.prepare("PRAGMA table_info(MaintenanceLog)").all();
  if (!maintCols.results.some(c => c.name === "Cost")) {
    await env.DB.prepare("ALTER TABLE MaintenanceLog ADD COLUMN Cost REAL").run();
  }

  const instCols = await env.DB.prepare("PRAGMA table_info(InstantLog)").all();
  if (!instCols.results.some(c => c.name === "Alloc")) {
    await env.DB.prepare("ALTER TABLE InstantLog ADD COLUMN Alloc TEXT").run();
  }

  schemaReady = true;
}
