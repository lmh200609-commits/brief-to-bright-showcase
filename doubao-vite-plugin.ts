import { WebSocket, WebSocketServer } from "ws";
import type { Plugin } from "vite";
import type { VoiceSocket } from "./src/lib/voice/doubao-relay.server";
function adapter(socket: WebSocket): VoiceSocket {
  return { send(data) { if (socket.readyState === WebSocket.OPEN) socket.send(data); }, close() { socket.terminate(); }, onMessage(cb) { socket.on("message", (data) => cb(data.toString())); }, onClose(cb) { socket.on("close", cb); socket.on("error", cb); } };
}
export function doubaoVoiceDev(): Plugin {
  return { name: "doubao-voice-dev", apply: "serve", configureServer(server) {
    const http = server.httpServer;
    if (!http) return;
    const sockets = new WebSocketServer({ noServer: true, maxPayload: 50000 });
    http.on("upgrade", (request, socket, head) => {
      if (request.url?.split("?")[0] !== "/api/doubao-voice") return;
      socket.on("error", () => {});
      void (async () => {
        const relay = await server.ssrLoadModule("/src/lib/voice/doubao-relay.server.ts") as typeof import("./src/lib/voice/doubao-relay.server");
        const protocol = await server.ssrLoadModule("/src/lib/voice/doubao-protocol.ts") as typeof import("./src/lib/voice/doubao-protocol");
        const key = process.env["DOUBAO_VOICE_API_KEY"];
        const origin = request.headers.origin;
        const localRequest = new Request(`http://${request.headers.host}${request.url}`, { headers: origin ? { origin } : {} });
        const auth = await server.ssrLoadModule("/src/lib/auth.server.ts") as typeof import("./src/lib/auth.server");
        const token = new URL(localRequest.url).searchParams.get("token");
        if (!key || !protocol.validVoiceOrigin(localRequest, true) || !(await auth.verifyToken(token))) { socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n"); return; }
        const upstream = new WebSocket(protocol.DOUBAO_VOICE_URL.replace("https:", "wss:"), { headers: { "X-Api-Key": key }, handshakeTimeout: 15000 });
        upstream.once("error", () => socket.destroy());
        upstream.once("open", () => {
          if (socket.destroyed) { upstream.terminate(); return; }
          sockets.handleUpgrade(request, socket, head, (browser) => relay.bindDoubao(adapter(browser), adapter(upstream)));
        });
      })().catch(() => socket.destroy());
    });
    http.once("close", () => { for (const socket of sockets.clients) socket.terminate(); sockets.close(); });
  } };
}