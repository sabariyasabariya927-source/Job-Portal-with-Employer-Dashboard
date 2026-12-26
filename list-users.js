const mysql = require("mysql2/promise");
const fs = require("fs");
const path = require("path");
const readline = require("readline/promises");

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (key && !process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadDotEnv(path.join(__dirname, "backend", ".env"));

  const host = process.env.DB_HOST;
  const user = process.env.DB_USERNAME || process.env.DB_USER;
  const port = Number(process.env.DB_PORT || 4000);
  const database = process.env.DB_NAME || "jobportal";

  if (!host || !user || host.startsWith("your-") || user.startsWith("your-")) {
    throw new Error("Update DB_HOST, DB_USERNAME, and DB_PASSWORD in backend/.env first.");
  }

  let password = process.env.DB_PASSWORD;
  if (!password || password.startsWith("your-")) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    password = await rl.question("Database password: ");
    rl.close();
  }

  const sslMode = (process.env.DB_SSL_MODE || "REQUIRED").toUpperCase();
  const ssl = sslMode === "DISABLED"
    ? undefined
    : process.env.DB_SSL_CA && fs.existsSync(process.env.DB_SSL_CA)
      ? { ca: fs.readFileSync(process.env.DB_SSL_CA), rejectUnauthorized: true }
      : { rejectUnauthorized: true };

  const db = await mysql.createConnection({ host, port, user, password, database, ssl });
  const [rows] = await db.query("SELECT userid, email, role, is_verified FROM users");
  console.table(rows.map(r => ({
    userid: r.userid,
    email: r.email,
    role: r.role,
    is_verified: Buffer.isBuffer(r.is_verified) ? r.is_verified[0] !== 0 : Boolean(r.is_verified)
  })));
  await db.end();
}

main().catch(e => {
  console.error("Error:", e.message);
  process.exitCode = 1;
});
