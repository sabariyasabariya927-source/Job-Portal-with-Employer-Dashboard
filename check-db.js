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

  let password = process.env.DB_PASSWORD;
  if (!password) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    password = await rl.question("Database password: ");
    rl.close();
  }

  const sslMode = (process.env.DB_SSL_MODE || "DISABLED").toUpperCase();
  const ssl = sslMode === "REQUIRED" && fs.existsSync("ca.pem")
    ? { ca: fs.readFileSync("ca.pem") }
    : sslMode === "REQUIRED"
      ? { rejectUnauthorized: true }
      : undefined;

  const connection = await mysql.createConnection({ host, port, user, password, database, ssl });
  const [tables] = await connection.query("SHOW TABLES");
  console.log("\nDatabase tables:");
  console.table(tables);
  const [columns] = await connection.query("DESCRIBE users");
  console.log("\nUsers table columns:");
  console.table(columns.map(c => ({ Field: c.Field, Type: c.Type })));
  await connection.end();
}

main().catch(err => {
  console.error("Connection error:", err.message);
  process.exitCode = 1;
});
