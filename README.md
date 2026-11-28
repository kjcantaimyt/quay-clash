# QUAY CLASH

An original 8-bit-style 2D fighting game set in **Port Nsuo**, a fictional Atlantic port city in present-day West Africa. Eight working people from the same waterfront settle their arguments in the street, the market, the boatyard and on the rooftops.

It runs in any modern browser, needs no install, and plays with keyboard, controller or touch. It includes rollback netcode for online matches.

**▶ Play it now: https://kjcantaimyt.github.io/quay-clash/**

## The fighters

| Fighter | Who they are | Style | Signature power | Super |
|---|---|---|---|---|
| **Ato "Anchor" Quaye** (54) | Dockside boxing coach, Seabreak Boxing Club | Close-range pressure | **Impact:** block to store force, then release it | Seabreak Rush |
| **Adjoa "Spokes" Mensah** (23) | Bicycle courier, Nsuo Express co-op | Footwork and long kicks | **Updraft / Wind Burst:** air control across the screen | Rush Hour |
| **Efua "Live Wire" Owusu** (31) | Harbour electrician, Berth 9 | Lane control | **Live Node:** a planted node that zaps on a rhythm | Blackout Grid |
| **Nana Yaw "Big Signal" Darko** (45) | Host of a late-night call-in show on Nsuo FM 98.3 | Midrange pulses | **Sound Pulse:** rolls along the floor (jump it) | On Air |
| **Kwame "Keel" Tetteh** (63) | Canoe builder | Heavy grappler | **Plank Barrier:** absorbs hits while he walks in | Launch Day (grab) |
| **Akua "Green Thumb" Sarpong** (67) | Rooftop gardener above the market | Traps and planning | **Vine Trap:** seeds a snare where you must walk | Harvest Season |
| **Esi "Fare" Boateng** (29) | Trotro mate (minibus conductor) | Rushdown and cross-ups | **Next Stop:** sprints straight through you and elbows you from behind | Full Load |
| **Kofi "Beacon" Ansah** (58) | Keeper of the Old Quay lighthouse | Zoning and overheads | **Lamp Sweep:** a head-height beam that you have to crouch under | Lighthouse |
| **Captain Naa Adjeley** (41) · *shop exclusive* | Captain of the Salt Wind fleet | Long reach and pull | **Anchor Chain:** a long chain lash that reels the opponent in | Full Sail |
| **Kwesi "Tugboat" Asante** (49) · *shop exclusive* | Skipper of the Iron Tug company | Armoured grappler | **Full Steam:** a charge that shrugs off hits, plus the Tow Line grab | Bow Wave |

Every fighter has two more specials, a follow-up (press Special again mid-move), and a cinematic Super: when it connects, the camera swings to a front shot and then over the shoulder. They all have rivalries with each other, and each has an Arcade ending.

## What's in the game

- **Story mode: Tides of Old Quay.** Two rival crews, Salt Wind and Iron Tug, want the harbour's berth leases, and Old Quay fights back. It has 10 levels in 3 chapters. Each level has a story scene, a clear objective and its own challenge: a full-meter opponent, beating the clock, starting hurt, two-fight gauntlets, a flawless win, finishing with a Super, and sudden death. The CPU gets tougher as you go. Winning unlocks the next level, and you can replay any cleared level. **Continue Story** resumes from your latest checkpoint, including mid-gauntlet with your carried-over health.
- **Accounts and saved progress.** Create an account, sign in, sign out and reset your password. Story progress, checkpoints, Quay Coins and owned fighters save to your account automatically, so you can continue on another device. The screen shows whether each save worked, and offers **Retry save** if it didn't. Without an account (or on a static host) you play as a guest, and progress saves in that browser.
- **Quay Coins and the shop.** You earn coins from story levels (a full first-time clear earns 2,240) and can unlock two exclusive fighters at 1,500 each. The shop shows each fighter's price, abilities and owned status, asks before spending, and won't sell you a fighter twice. Optional coin packs are sold through a hosted checkout (see **Payments** below). Every story level is playable without spending anything.

- **Difficulty:** Easy, Normal, Hard or Master for Arcade, Survival and Versus CPU. Pick it with Left/Right on the Arcade or Survival screen, or under Settings → CPU DIFFICULTY.
- **Modes:** Arcade (5 fights and an ending), Survival (endless one-round fights; your health carries over), Versus local, Versus CPU (5 difficulty levels), Online, Training (dummy settings, hitboxes, frame data, input display), Combo Trials (32 trials) and a Tutorial.
- **Rule sets** for Versus and Online: Classic, Super Rush (infinite meter), Sudden Death (one round, 40% health), First to 3.
- **10 arenas,** each with its own music and ambience: Lantern Quay, Salt Lane Market, Auntie Akua's Roof, Nsuo FM Courtyard, Tetteh Boatyard, Berth 9 Cranes, Old Quay Lorry Park, Nsuo Lagoon Stilts, Sandlot Pitch and Suya Smoke Row. There's a stage select with a Random option; online, both players agree on the arena.
- **Cinematic camera:** Super cutaways, push-ins on specials and KO zooms. Settings → CINEMATIC CAMERA (Full / Supers only / Off).
- **Controllers:** press A on any controller to join. Rebind everything, set a stick dead zone, and see conflicts flagged. A controller that disconnects and reconnects returns to its own slot.
- **Phones:** an installable web app (PWA) with touch controls. It works offline after the first load.
- **Music:** an original **afrobeats** soundtrack made in the browser, with a different flavour per arena: afro-pop, amapiano log drums, afro-swing, afro-dance and afro-fusion highlife. It has syncopated kick and clap, shaker, congas, warm keys, sub bass and marimba or synth leads. You can swap any track for a real recording; see [assets/music/README.md](assets/music/README.md).
- **Sound:** music for every screen and arena, with a final-round layer and separate volume sliders for music, effects and voice. Voice lines have subtitles.
- **Online:** rollback netcode at a fixed 60 Hz, with rooms, ready-up, rematch, reconnect and desync checks.

## Running it

You need **Node.js 18 or newer**. There are no npm dependencies.

```powershell
node server.js
```

Then open **http://localhost:8787/**. The server serves the game and runs the online relay at `ws://<host>:8787/ws`. It also reads the `PORT` environment variable, so it runs as-is on hosts such as Render or Railway.

The game is static files, so any static host works too: itch.io (upload a zip with `index.html` at its root), GitHub Pages or Netlify. Without `server.js`, online play uses direct WebRTC connections (see below).

Tests (headless, a few minutes):

```powershell
node tests/run-all.mjs
```

## Accounts, saves and payments (server)

**To put the server online** (so accounts and coin packs work for everyone), follow [docs/DEPLOY.md](docs/DEPLOY.md). A Render blueprint (`render.yaml`) and a `Dockerfile` are included. In production the server needs `PUBLIC_URL`, keeps the free test checkout **off**, sends reset emails through Resend, and refuses live Stripe keys until you opt in.

Accounts, cloud saves and coin packs need the game server: `node server.js`. It stores everything in `data/quayclash.json`, which is kept out of Git, so back it up. The static GitHub Pages copy runs in **guest mode** (saves in the browser only, no coin packs).

**How it's secured**
- Passwords are hashed with scrypt.
- Sessions are random tokens in HttpOnly, SameSite cookies.
- Every change request needs an `X-QC` header, which blocks cross-site forms.
- Logins, sign-ups and password resets are rate-limited.
- Password reset links are single-use, last 30 minutes, and sign you out on every other device.
- Coins only ever change on the server:
  - Story rewards are awarded there.
  - Shop purchases are checked against the balance and against fighters you already own.
  - Retried requests carry an ID, so they can't be applied twice.
- The client still reports its own wins, so a determined cheater could fake story clears. Server-side match verification would be the next step.

**Password reset email:** in development the reset link is printed in the server console and shown at `/api/dev/outbox`. Before real players use it, connect an email service in `server/api.js` (the `forgot` route) and set `NODE_ENV=production`, which turns off the dev outbox.

### Payments (test mode first)
Coin packs: **Pocket Change** 500 coins for $0.99, **Trotro Fare Jar** 1,200 for $1.99, **Harbour Chest** 3,000 for $4.99. The game shows the real-money price and the coin amount before checkout.

- **No configuration:** the server uses its built-in **TEST CHECKOUT**, a hosted-style payment page clearly marked *test mode, no real money*. It has Pay, decline and cancel buttons, so you can try every outcome.
- **Stripe Checkout (test mode):** set these, then restart the server:
  ```powershell
  $env:STRIPE_SECRET_KEY = "sk_test_..."     # from your Stripe dashboard, test mode
  $env:STRIPE_WEBHOOK_SECRET = "whsec_..."   # from: stripe listen --forward-to localhost:8787/api/webhooks/stripe
  node server.js
  ```
  The server refuses live keys (`sk_live_`) unless you also set `STRIPE_ALLOW_LIVE=1`. Use Stripe's test card `4242 4242 4242 4242`.
- **When coins are credited:** only after the server **verifies a signed payment notification** (Stripe's `checkout.session.completed` webhook, or the test checkout's signed equivalent). Repeated notifications and repeated payment attempts credit an order **once**. A canceled or failed payment leaves the balance unchanged, and the game shows a clear success, canceled or failed screen when you return.
- **Note:** the Stripe path is implemented but has not been run against Stripe here (it needs your Stripe test keys). The built-in test checkout uses the same verification code.

## Controls

| Action | Player 1 | Player 2 (numpad) | Controller (Xbox / PlayStation) |
|---|---|---|---|
| Move / crouch / jump | W A S D | Arrow keys | D-pad or left stick |
| Light | F | Num 1 | X / Square |
| Heavy | G | Num 2 | Y / Triangle |
| Special | H | Num 3 | A / Cross |
| Guard (hold) | R | Num 4 | B / Circle |
| Throw | T | Num 5 | RB / R1 |
| Super (full meter) | Y | Num 6 | RT / R2 |
| Pause | Esc | Num Enter | Menu / Options |

Player 2 also has a compact layout for keyboards without a numpad (K L ; I O P, Backspace to pause). Everything can be remapped under **CONTROLS**. The full guide, with specials, follow-ups and touch controls, is in [docs/CONTROLS.md](docs/CONTROLS.md), and every move is listed in game under **MOVE LIST**.

## Playing online

1. Both players open the same version of the game.
2. Player 1 picks **ONLINE → CREATE ROOM**. A 5-character room code appears and is copied to the clipboard if the browser allows it.
3. Player 2 picks **ONLINE → JOIN ROOM**, types the code (or pastes it with Ctrl+V) and presses Enter.
4. Both pick a fighter and an arena, then ready up. The match starts when both are ready.
5. After the match, choose **REMATCH** (starts when both choose it), **BACK TO ROOM** (character select again) or **LEAVE ROOM**.

The **CONNECTION** option chooses how the two clients reach each other:

| Option | How it works | What you need |
|---|---|---|
| **RELAY** | Both clients connect by WebSocket to `server.js`, which relays messages within a room. | The server must be reachable by both players: run it on a VPS or cloud host, or on one player's machine with port 8787 forwarded. Serve over HTTPS/WSS in production (see `docs/NETCODE.md`). Use `?relay=wss://host/ws` to point a static copy at a remote relay. |
| **WEBRTC** | Peer-to-peer DataChannels: one unordered channel with no retransmits for inputs, one reliable channel for control. Signalling goes through the free public **PeerJS** broker (`0.peerjs.com`), with the PeerJS library loaded from jsDelivr on demand. | Nothing to host. Some strict or symmetric NATs need a TURN relay. PeerJS's default ICE config includes Google STUN and PeerJS's public TURN, which is best-effort and not guaranteed. If a direct connection fails, the game says so; switch to RELAY. |
| **AUTO** | Uses RELAY if the page was served by `server.js` (it checks `/health`), otherwise WEBRTC. | |

Other online options: **INPUT DELAY** (0–6 frames, default 2; the host's value is used), and **TEST: latency / jitter / packet loss** to impair your *outgoing* packets for testing. In online matches the host's rule set applies to both players. **Settings → NETWORK DEBUG OVERLAY**, or **F3** in a match, shows ping, rollbacks, prediction, stalls and hash checks.

## Project layout

```
index.html, style.css, sw.js     page shell (320×180 canvas, integer scaling), offline service worker
manifest.webmanifest             installable web app (PWA) manifest
server.js                        static server + WebSocket room relay (zero dependencies)
src/sim/sim.js                   deterministic 60 Hz simulation (integer math, JSON state, FNV hash)
src/data/fighters.js             editable move data: frames, damage, boxes, powers, Supers
src/data/story.js, trials.js     bios, rivalries, endings, move list text, combo trials
src/net/                         rollback session, room protocol, relay and WebRTC transports, /api client
src/data/campaign.js, economy.js story levels, rewards, coin packs and shop prices (shared with the server)
src/game/profile.js              account/guest profile: saves with status and retry
server/api.js, server/db.js      accounts, sessions, password reset, saves, story rewards, shop, payments
src/render/                      pixel art: pose sprites (cast/), portraits, arenas, camera, Super cutaways
src/audio/                       synthesized effects, chiptune sequencer and tracks, voice and announcer cues
src/input/                       keyboard / controller / touch mapping, CPU opponent, test bot
assets/                          icons, voice clips, recorded sound effects (Kenney, CC0)
tests/                           rules, powers, matchups, trials, frame data, network and voice tests
tools/                           sprite sheet viewer, two-client test pages, audio import, icon builder
docs/                            controls, design, netcode, culture sources, test record
```

## Credits

- **Original work:** design, characters, art, music and code were made for this project. Sprites are pose data plus drawing code, baked into pixels at load; open `tools/sheet.html` to view or export every frame as PNG. Research references for the setting are in [docs/CULTURE_SOURCES.md](docs/CULTURE_SOURCES.md). All characters and places are fictional.
- **Recorded sound effects and announcer:** [Kenney](https://kenney.nl): Impact Sounds, Interface Sounds and Voiceover Pack: Fighter (CC0 1.0). That's 70 clips in `assets/sfx/`. Sounds without a matching clip (whooshes, "K.O.") are synthesized.
- **Music:** original and made in the browser. Any real recordings you add with `tools/import-music.mjs` are listed with their credit and licence in `assets/music/manifest.json`.
- **Fighter voices** are placeholder text-to-speech clips and are due to be replaced with recorded voices.

More detail: [docs/DESIGN.md](docs/DESIGN.md) (combat design and frame data), [docs/NETCODE.md](docs/NETCODE.md) (rollback design), [docs/TEST_RECORD.md](docs/TEST_RECORD.md) (what was tested, and what wasn't).

### Re-importing the recorded sounds

1. Download these free CC0 packs from kenney.nl: **Voiceover Pack (Fighter)**, **Impact Sounds**, **Interface Sounds**.
2. Extract the zips, then run:
   ```powershell
   node tools/import-audio.mjs "C:\path\to\kenney_voiceover-pack-fighter" "C:\path\to\kenney_impact-sounds" "C:\path\to\kenney_interface-sounds"
   ```
3. Only the matched files are copied into `assets/sfx/` (with `manifest.json`).
