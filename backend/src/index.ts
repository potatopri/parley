import http from 'http';
import { WebSocket, WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT) || 8080;
const MAX_PEERS = 2; // 1:1 calls (mesh/SFU needed for more)
// Plain HTTP responses so visiting the server in a browser shows status instead of a blank page.
const server = http.createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ ok: true, service: 'parley-signaling', rooms: rooms.size, connections: wss.clients.size }, null, 2));
});
const wss = new WebSocketServer({ server, maxPayload: 64 * 1024 });

const rooms = new Map<string, WebSocket[]>();
const roomOf = new WeakMap<WebSocket, string>();
const alive = new WeakSet<WebSocket>();

const send = (ws: WebSocket, m: object) => {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m));
};

function leave(ws: WebSocket) {
  const id = roomOf.get(ws);
  if (!id) return;
  roomOf.delete(ws);
  const peers = (rooms.get(id) ?? []).filter((p) => p !== ws);
  if (peers.length) {
    rooms.set(id, peers);
    peers.forEach((p) => send(p, { type: 'peer-left' }));
  } else rooms.delete(id);
}

wss.on('connection', (ws) => {
  alive.add(ws);
  ws.on('pong', () => alive.add(ws));
  ws.on('error', console.error);
  ws.on('message', (raw) => {
    let m: any;
    try { m = JSON.parse(raw.toString()); } catch { return; }

    if (m.type === 'join' && typeof m.room === 'string' && !roomOf.has(ws)) {
      const id = m.room.slice(0, 64);
      const peers = rooms.get(id) ?? [];
      if (peers.length >= MAX_PEERS) return send(ws, { type: 'full' });
      roomOf.set(ws, id);
      rooms.set(id, [...peers, ws]);
      if (peers.length) peers.forEach((p) => send(p, { type: 'peer-joined' }));
      else send(ws, { type: 'waiting' });
    } else if (m.type === 'signal') {
      const id = roomOf.get(ws);
      (rooms.get(id ?? '') ?? []).filter((p) => p !== ws).forEach((p) => send(p, { type: 'signal', data: m.data }));
    }
  });
  ws.on('close', () => leave(ws));
});

// Drop dead connections so ghost users never hold a room slot.
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!alive.has(ws)) return ws.terminate();
    alive.delete(ws);
    ws.ping();
  });
}, 30000);

server.listen(PORT, () => console.log(`Signaling server on http://localhost:${PORT} (ws + /health)`));
