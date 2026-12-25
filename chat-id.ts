const res = await fetch(
  `https://api.telegram.org/bot${process.env.BOT_TOKEN}/getUpdates`,
);
const data: any = await res.json();
console.log(data.result?.at(-1)?.message?.chat.id ?? data);
