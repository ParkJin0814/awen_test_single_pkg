import { WebSocketServer } from "ws";
import { randomUUID } from "crypto";

const PATH = "/ws/chat";
const clients = new Map();

function broadcast(payload, exceptId = null) {
  const data = JSON.stringify(payload);
  for (const [id, client] of clients) {
    if (id === exceptId) continue;
    if (client.ws.readyState === 1) client.ws.send(data);
  }
}

function send(ws, payload) {
  if (ws.readyState === 1) ws.send(JSON.stringify(payload));
}

export function attachChatWebSocket(server) {
  const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });

  server.on("upgrade", (req, socket, head) => {
    let pathname;
    try {
      pathname = new URL(req.url, `http://${req.headers.host}`).pathname;
    } catch {
      socket.destroy();
      return;
    }

    if (pathname !== PATH) {
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  });

  wss.on("connection", (ws, req) => {
    const id = randomUUID().slice(0, 8);
    const clientIp =
      req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
      req.socket.remoteAddress;

    clients.set(id, { ws, nickname: `guest-${id}`, clientIp });

    send(ws, {
      type: "welcome",
      id,
      nickname: `guest-${id}`,
      online: clients.size,
      ts: new Date().toISOString(),
    });

    broadcast(
      {
        type: "system",
        message: `guest-${id} 님이 입장했습니다.`,
        online: clients.size,
        ts: new Date().toISOString(),
      },
      id
    );

    ws.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        send(ws, { type: "error", message: "invalid json" });
        return;
      }

      const client = clients.get(id);
      if (!client) return;

      if (msg.type === "nickname" && typeof msg.nickname === "string") {
        const next = msg.nickname.trim().slice(0, 20);
        if (!next) return;
        const prev = client.nickname;
        client.nickname = next;
        broadcast({
          type: "system",
          message: `${prev} → ${next} 으로 닉네임 변경`,
          online: clients.size,
          ts: new Date().toISOString(),
        });
        send(ws, { type: "nickname_ok", nickname: next });
        return;
      }

      if (msg.type === "chat" && typeof msg.message === "string") {
        const text = msg.message.trim().slice(0, 500);
        if (!text) return;
        broadcast({
          type: "chat",
          id,
          nickname: client.nickname,
          message: text,
          ts: new Date().toISOString(),
        });
      }
    });

    ws.on("close", () => {
      const client = clients.get(id);
      clients.delete(id);
      broadcast({
        type: "system",
        message: `${client?.nickname || id} 님이 퇴장했습니다.`,
        online: clients.size,
        ts: new Date().toISOString(),
      });
    });

    ws.on("error", (err) => {
      console.error(`[WS] ${id} error:`, err.message);
    });
  });

  console.log(`[WS] chat endpoint ready: ${PATH}`);
}
