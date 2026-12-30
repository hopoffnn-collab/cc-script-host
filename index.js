require("dotenv").config();
const express = require("express");
const https = require("https");
const crypto = require("crypto");

const app = express();
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || "admin123";
const WEBHOOK = process.env.WEBHOOK_URL || "";
const BASE = process.env.BASE_URL || "";

const scripts = new Map();
const logs = [];
let totalExecs = 0;

function obfuscate(src) {
  const b64 = Buffer.from(src).toString("base64");
  return `local _=game:HttpGetAsync or game.HttpGet\nlocal function d(s) local b='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/' local t={} for i=1,#s do t[s:sub(i,i)]=i-1 end s=s:gsub('[^'..b..'=]','') return (s:gsub('.', function(x) if x=='=' then return '' end local r,f='',t[x] for i=6,1,-1 do r=r..(f%2^i-f%2^(i-1)>0 and '1' or '0') end return r end):gsub('%d%d%d%d%d%d%d%d', function(x) if #x~=8 then return '' end local c=0 for i=1,8 do c=c+(x:sub(i,i)=='1' and 2^(8-i) or 0) end return string.char(c) end)) end\nloadstring(d("${b64}"))()`;
}

function sendWebhook(payload) {
  if (!WEBHOOK) return;
  const data = JSON.stringify({
    embeds: [{
      title: "script executed",
      color: 0x57f287,
      fields: [
        { name: "script", value: payload.name || "unknown", inline: true },
        { name: "ip", value: payload.ip || "?", inline: true },
        { name: "total", value: String(payload.total), inline: true },
        { name: "ua", value: (payload.ua || "").slice(0, 200) || "-" },
      ],
      timestamp: new Date().toISOString(),
    }],
  });
  const url = new URL(WEBHOOK);
  const opts = {
    hostname: url.hostname,
    path: url.pathname + url.search,
    method: "POST",
    headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) },
  };
  const req = https.request(opts);
  req.on("error", () => {});
  req.write(data);
  req.end();
}

app.get("/", (req, res) => {
  if (req.query.key !== ADMIN_KEY) return res.status(404).send("not found");
  const list = [...scripts.values()].map(s => ({
    id: s.id,
    name: s.name,
    execs: s.execs,
    loadstring: `${BASE || req.protocol + "://" + req.get("host")}/s/${s.id}?k=${s.key}`,
  }));
  const recent = logs.slice(-50).reverse();
  res.type("html").send(`<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>script host</title>
<style>
body{font-family:system-ui;background:#0d0d0d;color:#eee;padding:24px}
input,textarea,button{background:#1a1a1a;color:#eee;border:1px solid #333;padding:8px;border-radius:4px;width:100%;box-sizing:border-box}
button{cursor:pointer;background:#222;margin-top:8px}
.card{background:#111;border:1px solid #222;border-radius:8px;padding:16px;margin:12px 0}
.mono{font-family:ui-monospace,monospace;font-size:12px;word-break:break-all}
</style></head><body>
<h1>script host</h1>
<p>total executions: <b>${totalExecs}</b></p>
<div class="card">
<h3>new script</h3>
<form method="POST" action="/admin/create?key=${ADMIN_KEY}">
<input name="name" placeholder="name" required><br><br>
<textarea name="source" rows="12" placeholder="paste lua" required></textarea><br>
<button>obfuscate + host</button>
</form>
</div>
<h3>scripts</h3>
${list.map(s => `<div class="card"><b>${s.name}</b> — ${s.execs} execs<br><div class="mono">${s.loadstring}</div></div>`).join("")}
<h3>recent logs</h3>
${recent.map(l => `<div class="card"><div class="mono">${l.time} | ${l.name} | ${l.ip} | ${l.ua}</div></div>`).join("")}
</body></html>`);
});

app.post("/admin/create", (req, res) => {
  if (req.query.key !== ADMIN_KEY) return res.status(404).send("not found");
  const id = crypto.randomBytes(6).toString("hex");
  const key = crypto.randomBytes(8).toString("hex");
  const name = (req.body.name || "script").slice(0, 40);
  const source = req.body.source || "";
  const obfuscated = obfuscate(source);
  scripts.set(id, { id, key, name, source, obfuscated, execs: 0, created: Date.now() });
  res.redirect(`/?key=${ADMIN_KEY}`);
});

app.get("/s/:id", (req, res) => {
  const s = scripts.get(req.params.id);
  if (!s || req.query.k !== s.key) {
    res.status(404).type("text/plain").send("not found");
    return;
  }
  s.execs++;
  totalExecs++;
  const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  const ua = req.headers["user-agent"] || "";
  const entry = { time: new Date().toISOString(), name: s.name, ip, ua };
  logs.push(entry);
  if (logs.length > 500) logs.shift();
  sendWebhook({ name: s.name, ip, ua, total: totalExecs });
  res.type("text/plain").send(s.obfuscated);
});

app.get("/health", (req, res) => res.type("text/plain").send("ok"));

app.listen(PORT, () => console.log("listening on", PORT));
