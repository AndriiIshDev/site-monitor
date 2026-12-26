import { setTimeout as sleep } from "node:timers/promises";
import { saveCheck } from "./db.ts";
import { sites } from "./sites.ts";

const api = `https://api.telegram.org/bot${process.env.BOT_TOKEN}`;
const failures = new Map<string, number>();
const statuses = new Map<string, string>();

async function notify(text: string) {
  try {
    const res = await fetch(`${api}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: process.env.CHAT_ID, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.log("Ошибка Telegram:", res.status);
  } catch (error) {
    console.log("Telegram недоступен:", String(error));
  }
}

async function check(url: string, mustContain: string) {
  const start = performance.now();
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    const text = await r.text();
    const ms = Math.round(performance.now() - start);
    return { ok: r.ok && text.includes(mustContain), status: r.status, ms };
  } catch (error) {
    return { ok: false, status: null, error: String(error) };
  }
}

async function monitor() {
  for (const { url, mustContain } of sites) {
    const result = await check(url, mustContain);
    const uptime = saveCheck(url, result.ok, result.status, result.ms);
    console.log(new Date().toLocaleTimeString(), url, result.ok, uptime);

    statuses.set(
      url,
      `${result.ok ? "🟢" : "🔴"} ${url}
Ответ: ${result.ms ?? "—"} мс, аптайм: ${uptime}`,
    );

    const count = failures.get(url) ?? 0;
    if (result.ok) {
      if (count >= 3) await notify("✅ Сайт снова работает: " + url);
      failures.set(url, 0);
    } else {
      failures.set(url, count + 1);
      if (count + 1 === 3) await notify("🔴 Сайт не работает: " + url);
    }
  }

  setTimeout(monitor, 60_000);
}

async function listen() {
  let offset = 0;
  while (true) {
    try {
      const res = await fetch(`${api}/getUpdates?timeout=30&offset=${offset}`, {
        signal: AbortSignal.timeout(40_000),
      });
      const data: any = await res.json();
      if (!data.ok) {
        console.log("Ошибка Telegram:", data.description);
        await sleep(5000);
        continue;
      }
      for (const update of data.result) {
        offset = update.update_id + 1;
        const message = update.message;
        const isMine = String(message?.chat.id) === process.env.CHAT_ID;
        if (isMine && message.text === "/status") {
          await notify([...statuses.values()].join("\n\n"));
        }
      }
    } catch (error) {
      console.log("Telegram недоступен:", String(error));
      await sleep(5000);
    }
  }
}

await monitor();
await listen();
