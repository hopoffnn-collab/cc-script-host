require("dotenv").config();
const express = require("express");
const https = require("https");
const crypto = require("crypto");

const app = express();
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || "cc-hub";
const WEBHOOK = process.env.WEBHOOK_URL || "";
const BASE = process.env.BASE_URL || "";

const scripts = new Map();
const logs = [];
let totalExecs = 0;

function obfuscate(src) {
  const b64 = Buffer.from(src).toString("base64");
  return `local function d(s)local b='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'local t={}for i=1,#s do t[s:sub(i,i)]=i-1 end s=s:gsub('[^'..b..'=]','')return(s:gsub('.',function(x)if x=='='then return''end local r,f='',t[x]for i=6,1,-1 do r=r..(f%2^i-f%2^(i-1)>0 and'1'or'0')end return r end):gsub('%d%d%d%d%d%d%d%d',function(x)if#x~=8 then return''end local c=0 for i=1,8 do c=c+(x:sub(i,i)=='1'and 2^(8-i)or 0)end return string.char(c)end))end loadstring(d("${b64}"))()`;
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

function host(req) {
  return BASE || `${req.protocol}://${req.get("host")}`;
}

const DECOY = `-- public build
-- loader stub

local PUBLIC_BUILD = true
local CHANNEL = "stable"
local BUILD_ID = "${crypto.randomBytes(4).toString("hex")}"

local function log(msg)
    pcall(function()
        print("[loader] " .. tostring(msg))
    end)
end

log("init " .. BUILD_ID)
log("channel " .. CHANNEL)

local function fetch(url)
    local ok, res = pcall(function()
        return game:HttpGet(url)
    end)
    if not ok then
        log("fetch failed")
        return nil
    end
    return res
end

local function run(src)
    if type(src) ~= "string" or #src < 10 then
        log("empty payload")
        return
    end
    local fn, err = loadstring(src)
    if not fn then
        log("compile err")
        return
    end
    pcall(fn)
end

log("ready")

-- random noise
local _a = math.random(1000, 9999)
local _b = os.time() % 997
local _c = {_a, _b, _a + _b, _a * 2}
for i = 1, #_c do
    _c[i] = _c[i] + math.floor(math.sin(i) * 10)
end

local function noop()
    return true
end

noop()
log("done")
`;

app.get(["/loader.lua", "/public.lua", "/s.lua"], (req, res) => {
  res.type("text/plain").send(DECOY);
});

app.get("/", (req, res) => {
  if (req.query.key !== ADMIN_KEY) return res.status(404).send("not found");
  const list = [...scripts.values()];
  const recent = logs.slice(-30).reverse();
  const today = new Date().toISOString().slice(0, 10);
  const todayExecs = logs.filter(l => l.time.startsWith(today)).length;

  res.type("html").send(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CC Hub · Script Host</title>
<style>
*{box-sizing:border-box}
body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#f7f8fa;color:#111}
a{color:inherit;text-decoration:none}
.sidebar{position:fixed;left:0;top:0;bottom:0;width:220px;background:#fff;border-right:1px solid #e5e7eb;padding:20px 12px}
.brand{display:flex;align-items:center;gap:10px;font-weight:600;font-size:15px;padding:8px 12px;margin-bottom:24px}
.brand-dot{width:28px;height:28px;background:#111;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px}
.nav a{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:6px;font-size:14px;color:#444;margin-bottom:2px}
.nav a.active,.nav a:hover{background:#f3f4f6;color:#111}
.main{margin-left:220px;padding:28px 32px}
.header{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px}
.header h1{font-size:22px;font-weight:600;margin:0}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:24px}
.stat{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:18px}
.stat .label{font-size:13px;color:#6b7280;margin-bottom:6px}
.stat .value{font-size:28px;font-weight:600}
.stat .sub{font-size:12px;color:#9ca3af;margin-top:4px}
.card{background:#fff;border:1px solid #e5e7eb;border-radius:10px;padding:20px;margin-bottom:16px}
.card h3{margin:0 0 16px;font-size:15px;font-weight:600}
input,textarea,select{width:100%;padding:10px 12px;border:1px solid #e5e7eb;border-radius:6px;font-size:14px;font-family:inherit;background:#fff}
input:focus,textarea:focus{outline:none;border-color:#111}
button{background:#111;color:#fff;border:none;padding:10px 16px;border-radius:6px;font-size:14px;font-weight:500;cursor:pointer}
button:hover{background:#333}
.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;background:#f9fafb;padding:10px 12px;border-radius:6px;word-break:break-all;border:1px solid #e5e7eb}
.table{width:100%;border-collapse:collapse;font-size:13px}
.table th{text-align:left;padding:10px 12px;border-bottom:1px solid #e5e7eb;color:#6b7280;font-weight:500}
.table td{padding:10px 12px;border-bottom:1px solid #f3f4f6}
.script-row{display:flex;justify-content:space-between;align-items:flex-start;padding:16px 0;border-bottom:1px solid #f3f4f6}
.script-row:last-child{border:none}
</style>
</head>
<body>
<div class="sidebar">
<div class="brand"><div class="brand-dot">C</div> CC Hub</div>
<div class="nav">
<a class="active" href="/?key=${ADMIN_KEY}">Overview</a>
<a href="/?key=${ADMIN_KEY}#scripts">Scripts</a>
<a href="/?key=${ADMIN_KEY}#logs">Logs</a>
</div>
</div>
<div class="main">
<div class="header">
<h1>Overview</h1>
</div>
<div class="stats">
<div class="stat"><div class="label">Scripts</div><div class="value">${list.length}</div><div class="sub">hosted</div></div>
<div class="stat"><div class="label">Total executions</div><div class="value">${totalExecs}</div><div class="sub">all time</div></div>
<div class="stat"><div class="label">Today</div><div class="value">${todayExecs}</div><div class="sub">executions</div></div>
<div class="stat"><div class="label">Webhook</div><div class="value">${WEBHOOK ? "on" : "off"}</div><div class="sub">${WEBHOOK ? "sending" : "not set"}</div></div>
</div>

<div class="card" id="scripts">
<h3>New script</h3>
<form method="POST" action="/admin/create?key=${ADMIN_KEY}">
<input name="name" placeholder="Script name" required style="margin-bottom:10px">
<textarea name="source" rows="8" placeholder="Paste Lua source" required></textarea>
<div style="margin-top:12px"><button type="submit">Obfuscate & host</button></div>
</form>
</div>

<div class="card">
<h3>Scripts</h3>
${list.length === 0 ? '<p style="color:#6b7280">No scripts yet.</p>' : list.map(s => `
<div class="script-row">
<div>
<div style="font-weight:600;margin-bottom:4px">${s.name}</div>
<div style="font-size:13px;color:#6b7280;margin-bottom:8px">${s.execs} executions</div>
<div class="mono">loadstring(game:HttpGet("${host(req)}/s/${s.id}?k=${s.key}"))()</div>
</div>
</div>`).join("")}
</div>

<div class="card" id="logs">
<h3>Recent activity</h3>
${recent.length === 0 ? '<p style="color:#6b7280">No executions yet.</p>' : `
<table class="table">
<thead><tr><th>Time</th><th>Script</th><th>IP</th><th>User-Agent</th></tr></thead>
<tbody>
${recent.map(l => `<tr>
<td>${l.time.slice(11, 19)}</td>
<td>${l.name}</td>
<td>${l.ip}</td>
<td style="max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${l.ua}</td>
</tr>`).join("")}
</tbody>
</table>`}
</div>
</div>
</body>
</html>`);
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
  if (logs.length > 1000) logs.shift();
  sendWebhook({ name: s.name, ip, ua, total: totalExecs });
  res.type("text/plain").send(s.obfuscated);
});

app.get("/health", (req, res) => res.type("text/plain").send("ok"));

app.listen(PORT, () => console.log("listening on", PORT));
