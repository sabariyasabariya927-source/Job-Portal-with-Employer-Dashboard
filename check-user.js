const mysql = require("mysql2/promise");
const fs = require("fs");
const readline = require("readline/promises");

async function main() {
  const host = process.env.DB_HOST;
  const user = process.env.DB_USERNAME || process.env.DB_USER;
  const port = Number(process.env.DB_PORT || 3306);
  const database = process.env.DB_NAME || "jobportal";

  if (!host || !user) {
    throw new Error("Set DB_HOST and DB_USERNAME environment variables before running this script.");
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const password = process.env.DB_PASSWORD || await rl.question("Database password: ");
  const email = await rl.question("Registered email: ");
  rl.close();

  const sslMode = (process.env.DB_SSL_MODE || "DISABLED").toUpperCase();
  const ssl = sslMode === "REQUIRED" && fs.existsSync("ca.pem")
    ? { ca: fs.readFileSync("ca.pem") }
    : sslMode === "REQUIRED"
      ? { rejectUnauthorized: true }
      : undefined;

  const db = await mysql.createConnection({ host, port, user, password, database, ssl });
  const [rows] = await db.execute(
    "SELECT email, role, is_verified FROM users WHERE email = ?",
    [email]
  );
  console.table(rows.map(r => ({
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
