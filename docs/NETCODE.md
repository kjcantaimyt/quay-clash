# Netcode: design, hosting and test report

## Design

**Deterministic simulation** (`src/sim/sim.js`)
- Fixed 60 ticks per second. Positions are integer sub-pixels (1/100 px). All maths is integer: no `Math.random`, no clock, and no floats in the state.
- The whole game state is one plain JSON object. It's saved with `cloneState()` and hashed with FNV-1a over its JSON text (`hashState()`).
- Move data is converted to integers once at load time, so tuning the data in `src/data/fighters.js` can't break determinism.
- `step(state, [p1Bits, p2Bits], events)` writes presentation events (hits, blocks, KO and so on) into a *separate* array. Audio, sparks, shake and flashes are never part of the state.

**Rollback session** (`src/net/rollback.js`)
- **Input delay.** Default 2 frames, adjustable 0–6. The host's value is used for the match.
- **Redundant inputs.** Each input packet carries every local input the peer hasn't acknowledged yet (up to 64), plus an ack, the sender's frame and its frame advantage. Lost packets are covered by the next one.
- **Prediction.** A missing remote input is predicted by repeating the last confirmed one.
- **Rollback.** A state is saved before every simulated frame. When a confirmed remote input differs from the input used, the session restores the saved state from that frame and re-simulates up to the present in the same tick.
- **Recovery window.** At most 8 frames of prediction. Past that the session *stalls*: it freezes, keeps sending, and shows "WAITING FOR OPPONENT… n.nS".
- **Timeout.** After 300 stalled ticks (5 s), or 6 s without any packet, the match ends with "CONNECTION LOST". The other client is told through the transport closing ("YOUR OPPONENT DISCONNECTED").
- **Time sync.** Every 40 frames each side compares its own frame advantage with the advantage the peer reported. If it's ahead by a frame or more, it idles 1–3 frames so neither client drifts into constant rollbacks.
- **Desync detection.** Every 30 confirmed frames, both sides hash the state and exchange hashes. A mismatch is flagged in the debug overlay (`DESYNC @frame`) and in the room log.
- **Effects outside the simulation.** Events from re-simulated frames are passed to the FX layer, which de-duplicates them by `(frame, type, player, move)`. A replayed frame never plays a sound or spawns a spark twice. Limitation: an effect from a *mispredicted* frame has already played and isn't taken back. The same trade-off is common in shipped rollback games.

**Room protocol** (`src/net/online.js`)
- `hello` carries the version and protocol number. On a mismatch, both sides show "INCOMPATIBLE VERSIONS: YOU 0.9.0 P3, OPPONENT 0.9.0 P2" and disconnect.
- After that the room handles `sel` (fighter + ready), `start` (host-authoritative: chars, input delay, round time, match id), `in` and `hash` (tagged with the match id, so stale packets from a previous match are ignored), `ping`/`pong` (RTT, shown in the match HUD), `rematch` (starts when both choose it), `lobby` (both return to character select) and `bye`.

## Transports and hosting

| | RELAY (default when served by `server.js`) | WEBRTC |
|---|---|---|
| Path | Client → WebSocket → `server.js` → other client | Client ↔ client DataChannels |
| Signalling | Not needed | Public PeerJS broker `0.peerjs.com` (free, community-run, no SLA). PeerJS 1.5.4 is loaded from jsDelivr only when you choose WebRTC |
| Channels | One TCP stream (inputs are still sent redundantly) | `in`: unordered, no retransmits (`reliable:false`). `ctl`: reliable |
| NAT | Works wherever the server is reachable | STUN works for most home NATs. Symmetric or strict NATs need TURN; PeerJS's default config includes Google STUN and its public best-effort TURN |
| To host | Run `node server.js` on any machine both players can reach: a VPS, a cloud VM, or a home PC with TCP 8787 forwarded. For HTTPS pages, put it behind TLS (e.g. Caddy or nginx: `reverse_proxy /ws localhost:8787` and serve the folder), so the client uses `wss://`. A static copy of the game can target a remote relay with `?relay=wss://your.host/ws`. | Serve the folder from any static host (GitHub Pages, Netlify, `npx serve`). Nothing else to run. |

The relay adds one server hop, so RTT = player A → server → player B. The relay keeps no game state; it only pairs two sockets per 5-character room code. Unjoined rooms expire after an hour. `GET /health` reports `{ ok, rooms }`.

## What was tested

### 1. Headless determinism and two-client simulation (`node tests/run-all.mjs`)

Two complete `RollbackSession`s run in one Node process, joined by a simulated network with per-packet latency, jitter and loss. Deterministic bots play 7,200 ticks (2 minutes) per run, with 3 seeds per scenario. Each run checks three things:
- The confirmed-state hashes the two sides exchange never differ.
- Replaying the merged confirmed input log from a fresh state reproduces **every** hash either client reported.
- The stall and timeout behaviour.

| Scenario (one-way = latency/2) | Result (3 seeds each) | Rollbacks per client | Max rollback | Stalls |
|---|---|---|---|---|
| LAN 5 ms, no loss | pass, 480 hashes each, 0 desync | 0 | 0 | 0 |
| Regional 40 ms ±10, 2% loss | pass, 0 desync | ~100–130 | 2–3 frames | 0 |
| Cross-country 90 ms ±25, 5% loss | pass, 0 desync | ~640–720 | 4–5 frames | 0 |
| Bad Wi-Fi 120 ms ±60, 15% loss | pass, 0 desync | ~590–600 | 6–7 frames | ≤ 1 tick |
| Transatlantic 160 ms ±20, 3% loss, delay 3 | pass, 0 desync | ~880–970 | 5 frames | 0 |
| 1.5 s total outage mid-match | pass, 0 desync. Both froze about 82 ticks at the 8-frame limit, then resumed and re-converged | ~100–155 | 8 frames | ~82 ticks |
| 8 s total outage (beyond recovery) | pass. Both stalled 301 ticks and reported a timeout; confirmed history stayed identical | n/a | n/a | 301 ticks → timeout |

Other determinism checks in `tests/rules.test.mjs`:
- A full bot match (about 6,900 frames) replayed from its input log matches the original hash on **every frame**.
- Restoring a mid-match snapshot and re-simulating gives the same final hash.

### 2. Two real browser clients (`tools/dual.html`)

Two separate game instances, each in its own iframe and JS realm with its own transport, connected through the real `server.js` relay or real WebRTC. In `?bot=1` mode each client plays with a bot, auto-readies and auto-rematches. Impairment (`&lat=&jit=&loss=`) is applied to each client's outgoing packets.

| Test | Transport & conditions | Observed |
|---|---|---|
| Create room → join by code → version handshake → select → ready → match | Relay, LAN | Match started in under 2 s. RTT 3–5 ms, 0 rollbacks, 15+ hash checks equal |
| Full best-of-3 to the end, then automatic rematch | Relay, +120 ms RTT ±30 ms jitter, 8% loss each way, 20 s rounds | Rounds 1-1 then a decider, `MATCHEND`, then match 2 started on both. ~480 rollbacks per client, max 6–7 frames, **0 stall ticks**, 120 hash checks, **no desync** |
| Same over WebRTC | WebRTC via 0.peerjs.com, +60 ms ±20, 5% loss | Room via PeerJS broker. Match completed and rematch started. RTT 62–85 ms, max rollback 3–5, 0 stalls, no desync |
| Back to room → reselect → new match | WebRTC | Both clients returned to `RoomScreen`, re-readied, match 3 started |
| Opponent closes the game mid-match | Relay | Survivor shows "MATCH ENDED: YOUR OPPONENT DISCONNECTED." within ~1 s |
| Silent connection loss (one client stops sending, no close) | Relay | Survivor froze at confirmed+8 frames with "WAITING FOR OPPONENT…". At 5.0 s it showed "CONNECTION LOST (NO INPUT FOR 5 SECONDS)". The other side then showed "YOUR OPPONENT DISCONNECTED" |
| Incompatible versions (`fakeproto=2` on one client) | Relay | Both showed "INCOMPATIBLE VERSIONS…" and neither entered a match |

**No state divergence was observed in any run.**

### Known limits and untested areas

- **Separate networks.** Both browser clients ran on one machine. The relay is plain WebSocket, so it works across networks whenever the server is reachable. WebRTC across real NATs was **not** tested here. Symmetric NAT may need a TURN server, and the public PeerJS TURN is best-effort. Use RELAY for guaranteed connectivity.
- **Background tabs.** Browsers throttle `requestAnimationFrame` in background tabs. A client whose tab is hidden stops advancing and, after 5 s, times out its opponent. Keep the game tab visible.
- **Rollback depth.** Above roughly 260 ms RTT, the 8-frame window plus 2 frames of delay is exceeded and play stutters (stalls). Raise INPUT DELAY for such connections.
- **No spectators, ranked matchmaking or reconnect-after-drop.** A dropped player has to create or join a new room.
- **Public broker dependency.** If `0.peerjs.com` or jsDelivr is unavailable, WebRTC rooms can't be created. The relay has no third-party dependency.
