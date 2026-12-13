# Parley

Browser video calls over WebRTC. React + Vite frontend, `ws` signaling server.

    cd backend  && npm install && npm run dev     # ws://localhost:8080
    cd frontend && npm install && npm run dev     # http://localhost:5173

Open `/`, click Start a call, send the room link to a second tab or person.

## Scaling notes
- Media is peer-to-peer; the server only relays small signaling messages, so one Node process handles thousands of sockets (hundreds of concurrent 1:1 rooms is trivial).
- Add a TURN server (see frontend/.env.example) or ~15-20% of users on strict networks won't connect.
- To run several signaling instances, share rooms through Redis pub/sub (rooms live in memory today).
- Calls larger than 2-4 people need an SFU (LiveKit, mediasoup), not a mesh.
- Serve over https/wss in production; browsers block camera access otherwise.
