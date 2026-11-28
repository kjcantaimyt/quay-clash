# QUAY CLASH

An original 8-bit-style 2D fighting game set at dusk on **Lantern Quay**, a waterfront courtyard in the fictional West African port city of **Port Nsuo**.

This vertical slice has two mechanically distinct fighters, one animated arena, local versus, versus CPU, training mode, and online play with rollback netcode.

| | **ATO "ANCHOR" QUAYE** (54) | **ADJOA "SPOKES" MENSAH** (23) |
|---|---|---|
| Job | Dockside boxing coach, Seabreak Boxing Club | Bicycle courier, Nsuo Express co-op |
| Wins neutral by | Walking in behind a +3 jab. Tidal Hook slips through parcels. Corner Counter punishes predictable pokes. Big 130-damage throw | Holding max range with the 55 px Courier Roundhouse and Express Parcel projectile. Fast walk and dash |
| Weakness | Short reach, slow walk, few tools vs zoning, Tidal Hook −9 on block | 950 HP (vs 1100), slower lights, big kicks unsafe (Roundhouse −8, Spoke Wheel −43) |
| Practical combo | `2L > 5L > 5H > Tidal Hook` (185) | `2L > 5H > Spoke Wheel` (168) or `5L > 5H > Express Parcel` (151) |
| Why they fight | Fix the club roof before the rains | Fund the co-op's repair workshop, and prove her own style works |

The two have history. Adjoa was Ato's best junior boxer until she quit at seventeen to ride.

---

## Running the game

You need Node.js 18 or newer. The game has no npm dependencies.

```powershell
node server.js
```

Then open **http://localhost:8787/**. The server serves the game and provides the online relay at `ws://<host>:8787/ws`. Pass a port to use a different one: `node server.js 9000`.

Any static file server also works (for example `npx serve .`), but online play then uses WebRTC only (see below).

Tests (headless, about 1 minute):

```powershell
node tests/run-all.mjs
```

## Controls

All bindings can be remapped under **CONTROLS**, per player, for keyboard and gamepad. Each player slot reads one keyboard layout plus one gamepad slot (PAD 1–4 or NONE), so two people can share a keyboard, use two pads, or mix the two.

| Action | Player 1 keys | Player 2 keys | Gamepad (standard layout) |
|---|---|---|---|
| Move / jump / crouch | W A S D | Arrow keys | D-pad or left stick |
| Light | J | , or Num1 | X / Square, A / Cross |
| Heavy | K | . or Num2 | Y / Triangle |
| Special | L | / or Num3 | B / Circle, RB |
| Pause | Esc | Backspace | Start |

Menus: directions to move, **Light** or **Enter** to confirm, **Heavy** or **Esc** to go back.

**Moves** (also in-game under MOVE LIST):

- **Block**: hold back. Lows must be blocked crouching (down-back), and jump-ins must be blocked standing.
- **Dash / backdash**: tap forward twice, or back twice (the backdash is briefly invincible).
- **Throw**: L+H up close. Back+L+H throws the other way. Tech a throw by pressing L+H as you're grabbed.
- **Specials**: `S` = special 1, `Down+S` = special 2. Motion inputs also work: `236+L/H` (down, down-forward, forward) and `214+L/H` (down, down-back, back).
- **Cancels**: lights chain into lights and heavies, and normals cancel into specials on hit or block.

Training mode: **Esc / Start** opens the training menu (dummy block mode NONE / ALL / AFTER HIT / RANDOM, stance, hitboxes, frame data, input display, position reset). **R** or the gamepad **Select** button resets position. Health refills automatically.

## Playing online

1. Both players open the same build of the game, from the same server or any copy of the same version.
2. Player 1 picks **ONLINE → CREATE ROOM**. A 5-character room code appears and is copied to the clipboard if the browser allows it.
3. Player 2 picks **ONLINE → JOIN ROOM**, types the code (or pastes it with Ctrl+V) and presses Enter.
4. Both pick a fighter and press **Light** to ready up. The match starts when both are ready.
5. After the match, choose **REMATCH** (starts when both choose it), **BACK TO ROOM** (character select again) or **LEAVE ROOM**.

The **CONNECTION** option chooses how the two clients reach each other:

| Option | How it works | What you need |
|---|---|---|
| **RELAY** | Both clients connect by WebSocket to `server.js`, which relays messages within a room. | The server must be reachable by both players: run it on a VPS or cloud host, or on one player's machine with port 8787 forwarded. Serve over HTTPS/WSS in production (see `docs/NETCODE.md`). Use `?relay=wss://host/ws` to point a static copy at a remote relay. |
| **WEBRTC** | Peer-to-peer DataChannels: one unordered channel with no retransmits for inputs, one reliable channel for control. Signalling goes through the free public **PeerJS** broker (`0.peerjs.com`), with the PeerJS library loaded from jsDelivr on demand. | Nothing to host. Some strict or symmetric NATs need a TURN relay. PeerJS's default ICE config includes Google STUN and PeerJS's public TURN, which is best-effort and not guaranteed. If a direct connection fails, the game says so; switch to RELAY. |
| **AUTO** | Uses RELAY if the page was served by `server.js` (it checks `/health`), otherwise WEBRTC. | |

Other online options: **INPUT DELAY** (0–6 frames, default 2; the host's value is used), and **TEST: latency / jitter / packet loss** to impair your *outgoing* packets for testing. **Settings → NETWORK DEBUG OVERLAY**, or **F3** in a match, shows ping, rollbacks, prediction, stalls and hash checks.

## Project layout

```
index.html, style.css        page shell (320×180 canvas, integer scaling, letterboxing)
server.js                    static server + WebSocket room relay (zero dependencies)
src/sim/sim.js               deterministic 60 Hz simulation (integer math, JSON state, FNV hash)
src/data/fighters.js         EDITABLE move data: startup/active/recovery, damage, stun, boxes
src/data/story.js            bios, rivalry quotes, move list text
src/net/rollback.js          rollback session (prediction, restore + replay, time sync, hashes)
src/net/online.js            room protocol: hello/version check, select, ready, start, rematch
src/net/transport.js         RELAY (WebSocket) and WEBRTC (PeerJS) transports + impairment wrapper
src/render/*                 pixel art: palette, font, skeleton/pose sprites, portraits, stage, view
src/audio/audio.js           synthesised SFX and the original chiptune "Lantern Quay"
src/input/*                  keyboard/gamepad mapping, CPU sparring partner, test bot
tests/*                      rules, determinism, frame data, two-client network simulation
tools/sheet.html             view/export every baked sprite frame + portraits as PNG
tools/dual.html              two real game clients side by side for online testing
docs/                        netcode notes & test report, design notes, culture sources
```

All art, music and code were made for this project. Recorded impacts, menu sounds and announcer calls come from Kenney's CC0 packs (see below); everything else is synthesized in the browser. Sprites are authored as pose data plus drawing code (`src/render/sprites.js`, `portraits.js`, `stage.js`) and baked into pixels at load. Open `tools/sheet.html` to see or save every frame as PNG.

See **docs/NETCODE.md** for rollback design and multiplayer test results, **docs/DESIGN.md** for combat design and frame data, and **docs/CULTURE_SOURCES.md** for research and sources.

---

## Update 1.1: what's new

- **Cinematic camera:** Supers cut to a close-up, then a low-angle tilt with letterbox bars and a banner. When a Super connects, both fighters lock into a 5–8-hit sequence with camera cuts between shots. Specials get a quick push-in, and knockouts get a dramatic zoom. Settings → CINEMATIC CAMERA (Full / Supers only / Off). The camera is presentation only, so it never affects online sync.
- **Deeper specials:** every fighter has a follow-up (press Special again mid-move; see `docs/CONTROLS.md`), and several moves now hit more than once.
- **10 arenas:** added Nsuo Lagoon Stilts (misty dawn), Sandlot Pitch (sunset football pitch) and Suya Smoke Row (night grill street), each with its own music track and ambience.
- **Modes:** **Survival** (endless one-round fights, health carries over, high score per fighter) and **Versus rule sets** in Settings: Classic, Super Rush (infinite meter), Sudden Death (one round, 40% health), First to 3. Online, the host's rules apply to both players.

## Update 1.2: Super cutaways
When a Super connects, the camera leaves the side view. It swings around (a pseudo-3D rotation) to face the attacker head-on, and each strike flies at the screen: Ato's glove, Adjoa's wheel, Efua's charge orb, Yaw's broadcast rings, Kwame's plank and Akua's vine knot. It then swings to an over-the-shoulder reverse angle: the attacker is a back-lit silhouette in the foreground, and the opponent recoils from each hit. Last, it swings back to the side view for the launch. The backgrounds and floor are built from the arena you're on, with a perspective floor and speed lines in the fighter's Super colour. Kwame's grab Super gets the same treatment. The cutaway runs with CINEMATIC CAMERA set to Full or Supers only; Off disables it. It's drawn from the simulation state only, so it never affects online sync.

### Recorded sound effects (CC0, included)
This build ships with 70 clips from three free **Kenney** packs (kenney.nl, CC0 1.0) in `assets/sfx/`: punch and plate impacts, wood, footsteps and a metal zap; menu select, confirm, back and error clicks; and the announcer ("Round 1–5", "Final round", "Fight!", "Time", "Winner", "Flawless victory", "Sudden death", "Game over", "Choose your character", "Arcade mode", "Survival mode", "You win"). The packs have no whoosh or "K.O." clip, so those stay synthesized. Any slot with no recording falls back to the synthesized sound or TTS line. The fighters' own voices are still TTS placeholders.

To re-import or swap packs:
1. Download these free CC0 packs from kenney.nl: **Voiceover Pack (Fighter)**, **Impact Sounds**, **Interface Sounds**.
2. Extract the zips, then run:
   ```powershell
   node tools/import-audio.mjs "C:\path\to\kenney_voiceover-pack-fighter" "C:\path\to\kenney_impact-sounds" "C:\path\to\kenney_interface-sounds"
   ```
3. Only the matched files are copied into `assets/sfx/` (with `manifest.json`). Credit: Kenney (kenney.nl), CC0.
