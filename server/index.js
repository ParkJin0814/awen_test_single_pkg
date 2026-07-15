import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import { attachChatWebSocket } from "./chat.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.APP_PORT || process.env.PORT || 3000);

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "awen-test-single-pkg" });
});

// 단일 package.json 구조라 build 산출물이 루트 dist/ 에 생성된다.
const clientDist = path.join(__dirname, "..", "dist");
app.use(express.static(clientDist));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/ws")) return next();
  res.sendFile(path.join(clientDist, "index.html"), (err) => {
    if (err) next();
  });
});

const server = http.createServer(app);
attachChatWebSocket(server);

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[HTTP] listening on 0.0.0.0:${PORT}`);
  console.log(`[WS]   endpoint: /ws/chat`);
});
