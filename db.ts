import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync("history.db");
db.exec(`CREATE TABLE IF NOT EXISTS checks (
  time TEXT, url TEXT, ok INTEGER, status INTEGER, ms INTEGER
)`);

export function saveCheck(
  url: string,
  ok: boolean,
  status: number | null,
  ms?: number,
) {
  db.prepare("INSERT INTO checks VALUES (?, ?, ?, ?, ?)").run(
    new Date().toISOString(),
    url,
    Number(ok),
    status,
    ms ?? null,
  );
  const row = db
    .prepare("SELECT AVG(ok) * 100 AS uptime FROM checks WHERE url = ?")
    .get(url);
  return Number(row?.uptime).toFixed(1) + "%";
}
