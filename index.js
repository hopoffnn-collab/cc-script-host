require("dotenv").config();
const http = require("http");
const urlMod = require("url");
const fs = require("fs");

const PORT = process.env.PORT || 3000;
const KEY = process.env.SCRIPT_KEY || "nx9k2p7q4w";
const SCRIPT_PATH = process.env.SCRIPT_PATH || "./script.lua";

let body = "";
try {
  body = fs.readFileSync(SCRIPT_PATH, "utf8");
  console.log("loaded", body.length, "bytes");
} catch (e) {
  console.error("script missing:", e.message);
  process.exit(1);
}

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
