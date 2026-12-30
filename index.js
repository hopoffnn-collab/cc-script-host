require("dotenv").config();
const http = require("http");
const https = require("https");
const urlMod = require("url");

const PORT = process.env.PORT || 3000;
const KEY = process.env.SCRIPT_KEY || "nx9k2p7q4w";
const GH_TOKEN = process.env.GITHUB_TOKEN;
const SCRIPT_OWNER = process.env.SCRIPT_OWNER || "hopoffnn-collab";
const SCRIPT_REPO = process.env.SCRIPT_REPO || "cc-hub";
const SCRIPT_PATH = process.env.SCRIPT_PATH || "script.lua";

if (!GH_TOKEN) {
  console.error("Missing GITHUB_TOKEN");
  process.exit(1);
}

let body = "";

function fetchScript() {
  return new Promise((resolve, reject) => {
    const path = `/repos/${SCRIPT_OWNER}/${SCRIPT_REPO}/contents/${SCRIPT_PATH}`;
    const opts = {
      hostname: "api.github.com",
      path,
      headers: {
        "User-Agent": "cc-script-host",
        Authorization: `Bearer ${GH_TOKEN}`,
        Accept: "application/vnd.github.raw",
      },
    };
    https.get(opts, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => {
        if (res.statusCode === 200) resolve(data);
        else reject(new Error(`fetch ${res.statusCode}: ${data.slice(0, 200)}`));
      });
    }).on("error", reject);
  });
}

async function load() {
  try {
    body = await fetchScript();
    console.log("loaded", body.length, "bytes");
  } catch (e) {
    console.error("load failed:", e.message);
    process.exit(1);
  }
}

load().then(() => {
  http.createServer((req, res) => {
    const parsed = urlMod.parse(req.url, true);
    if (parsed.pathname === "/script.lua" || parsed.pathname === "/s") {
      if (parsed.query.k !== KEY) {
        res.writeHead(404, { "Content-Type": "text/plain" });
        return res.end("not found");
      }
      res.writeHead(200, {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      });
      return res.end(body);
    }
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("ok");
  }).listen(PORT, () => console.log("listening on", PORT));
});
