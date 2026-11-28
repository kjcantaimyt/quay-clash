# Test record — v1.0.0 update (what was actually tested)

## Builds
- **Primary:** the browser build served by `node server.js` (Chromium-based in-app browser on Windows 11).
- **Installable app:** the same build as a PWA (manifest, service worker, icons), with touch controls in landscape. **Not tested on a real phone, and installation was not exercised** (see below).

## Automated (Node, `node tests/run-all.mjs`)
- **Rules:** timeouts, double KO, best of 3, draw game, throw tech, low/high guarding, Tidal Hook vs projectile, Corner Counter, replay determinism — all PASS.
- **Powers:** Impact Store/Release and whiff punish, Updraft height, one Wind Burst per jump with 14-frame landing, node arm/zap/break/dark/detonate, Sound Pulse midrange/jumpable/fades, barrier absorbs 3 hits and expires, Keel Haul beats guard, vine trap visible sprout then arms at 43 frames, all six Supers need meter and connect, snapshot/restore with objects — all PASS.
- **Combo Trials:** all 24 (6 fighters × 2 beginner + 2 advanced) are played through by scripted solutions — PASS.
- **Matchup checks:** 8/8 PASS. Frame-data and combo checks PASS.
- **Rollback:** 7 impairment scenarios × 3 seeds, plus 6 runs covering every fighter with infinite meter at 120 ms ±40 ms and 8% loss, exercising every Special and Super. No desync; replaying the log reproduced every hash.
- **Voice de-duplication under rollback:** three pairings at 140 ms ±60 ms and 15% loss, about 900 rollbacks each. Super shouts, KO/time calls, FIGHT calls and intros each played exactly once per occurrence on both clients.

## Two online clients
- **Headless pair over the real relay** (`tools/headless-pair.mjs`): every arena, full match plus rematch, with infinite meter, at 80 ms ±20 ms and 5% loss. **PASS for all 7 arenas** (`tools/headless-pair.log`): each played a full match plus rematch, both clients agreed on the arena, there was no desync, 231–342 hash checks and 747–1,262 rollbacks per arena (max 6 frames), 30–51 Supers and 166–280 specials per arena, and every fighter appeared.
- **Browser two-client tests** (`tools/dual.html`) passed for the earlier 0.9 build (relay and WebRTC: match, rematch, disconnect, version mismatch). **They have not yet been repeated on this 1.0 build.**

## Controllers (simulated Gamepad API, standard mapping, Xbox ids)
Controller-only flow: launch → A claims P1 → menu → pad 2 A claims P2 and locks a fighter → P1 picks → arena → match. Both pads moved and attacked. Unplugging P2 paused the match ("P2 CONTROLLER LOST"); replugging at a different index reclaimed P2 and resumed. Match end → A on REMATCH → new match. All PASS.

## NOT tested (honest gaps)
- **Real Xbox One / Series X|S controllers over USB or Bluetooth.** No hardware was available here, so every controller test used simulated Gamepad API objects with Xbox ids. Please test with real pads.
- **Real phone / touch hardware, PWA installation, and a phone-vs-desktop online match.**
- **Remap persistence across a page reload, and keyboard + controller in one match, through the UI.** The code paths exist, but this update didn't test them end-to-end.
- **Voices:** placeholder Windows text-to-speech (George / Hazel / Susan voices), British and American accents. Replace them with recorded Ghanaian voice actors before any release.
- **Hearing the audio:** music loops, ducking and the final-round layer were checked as code and data (pattern lengths), not by listening in this environment.

# v1.1.0 additions (tested 2026-11-28)
- **Sim:** follow-up specials, multi-hit moves, cinematic Supers (scripted hit sequences inside the deterministic state), and match rule sets (Classic, Super Rush, Sudden Death, First to 3). Online protocol bumped to 5.
- **Automated:** all suites PASS after the changes (rules, powers including the 6 follow-ups and 6 cinematic Supers, matchups, 24 trials, combos, rollback scenarios with infinite meter, and voice de-duplication with cinematic Supers).
- **Browser:**
  - The cinematic camera was captured on frame: Super startup close-up then low angle with letterbox, banner and portrait; cut shots during the Super with a hit counter.
  - The three new arenas render: Nsuo Lagoon Stilts, Sandlot Pitch, Suya Smoke Row.
  - Survival: one-round fights, health carry-over, best streak saved.
- **Offline:** while the server was stopped, the browser kept running the game from the service-worker cache, confirming the installable build works offline. (This also served a stale build until the cache was cleared, so remember to bump the cache version in `sw.js` on each release.)
- **Recorded audio (v1.1.1):** the user downloaded the three Kenney CC0 packs (Voiceover Pack: Fighter, Impact Sounds, Interface Sounds; 277 audio files). `tools/import-audio.mjs` filled 33 of 35 slots with 70 files (996 KB); whoosh and "K.O." have no matching clip and stay synthesized. In the browser, all 33 slots decoded. Hooking `AudioBufferSourceNode.start` showed light/heavy hits, block, menu move, confirm and zap playing the recorded buffers. `playVoice` returned the recorded clip lengths for Round 1, Fight, Final round, Winner, Flawless victory and Sudden death, while K.O. fell back to TTS as expected. All Node suites PASS after the change (the sim now adds `perfect` and `sudden` flags to events only; state and hash are unchanged).
- **Online, v1.1.0, two headless clients over the real relay at 80 ms ±20 ms and 5% loss:**
  - **New arenas 7–9 with infinite meter:** each played a full match plus rematch with both clients agreeing on the arena. There were 40–49 cinematic Supers and 161–275 specials per arena, 232–368 hash checks and 875–1,448 rollbacks (max 7 frames), and **no desync**.
  - **Sudden Death rules (host-set) on arenas 2 and 6:** one-round matches plus rematch, with the guest adopting the host's rules. 103–111 hash checks, 401–409 rollbacks, **no desync**.

# v1.2.0: Super cutaways (tested 2026-11-28)
- New `src/render/cutaway.js`: front / reverse camera angles with swing transitions, used for every Super's hit sequence and for Kwame's grab Super. Render-only; the only sim change is exporting `cineDef`.
- **Browser:** a scripted match for each of the six fighters triggered a Super and captured frames. Every fighter produced the swing, the front shot with the strike prop and the reverse shot with the defender's hurt face. Timeline for Ato's Super: swing 1–6, front 7–26, swing 27–32, reverse 33–51, swing back 52–57, launch in side view at 64.
- **Automated:** all Node suites PASS.
- **Not checked:** real-time feel at 60 fps on a phone; the frames were stepped and captured, not watched live.

# v1.3.0: two new fighters, difficulty, West African soundtrack (tested 2026-11-28)
- **New fighters:** Esi "Fare" Boateng (index 6) and Kofi "Beacon" Ansah (index 7), each with move data, sprites, a portrait, a Super cutaway prop, story, rivalry lines with everyone, an ending, a CPU kit, 4 trials and placeholder TTS voices. The online protocol is bumped to 6 because the roster changed.
- **Sim:** new `phase: [from, to]` move field turns off push collision so Esi's Next Stop runs through the opponent. Probe results:
  - Next Stop crosses over and hits from gaps of 24, 40 and 60 px, and whiffs from 80 px.
  - Change Purse hits a crouch-guarding opponent (it's an overhead).
  - Lamp Sweep hits standing opponents and misses crouching ones.
  - Keeper's Lantern beats crouch guard.
  - Distress Flare hits a jumper.
- **Difficulty:** Easy / Normal / Hard / Master maps to CPU levels 0–5 (level 5 is new: 4-frame reaction, 90% guard). In head-to-head CPU matches, level 5 beat level 0 12/12 times, level 4 beat level 1 12/12, and level 5 beat level 4 9/12. In the browser, the Arcade screen cycles difficulty with Left/Right, and Master starts the first fight at level 5. The VS screen shows the difficulty.
- **Input fix:** a key tap shorter than one frame used to be missed by menus. Taps now stay down for one poll.
- **Music:** the sequencer gained 12/8 support, swing, and new voices: a double bell, shekere, a djembe with bass/tone/slap, a talking drum, highlife guitar picks with automatic harmony in thirds, afrobeat horns and a gyil. In the browser, all 12 tracks played and scheduled notes with no console errors. **They haven't been judged by ear.**
- **Browser:**
  - The title screen shows 8 portraits with staggered names.
  - The select grid is 4×2 with no overlap.
  - Esi vs Kofi plays with intro voice lines and subtitles.
  - Every sprite frame for both fighters bakes cleanly (`tools/sheet.html?id=esi` / `?id=kofi`).

# v1.4.0: afrobeats soundtrack + real-recording support (tested 2026-11-28)
- **Music:** all 12 tracks rewritten as afrobeats grooves: afro-pop, amapiano, afro-swing, afro-dance, chill and afro-fusion highlife.
  - New synth voices: clap, rim, amapiano log drum, sub bass, warm detuned keys, marimba and filtered synth leads.
  - A track-shape check passed for all 12 (pattern lengths, chords, melody bars).
  - In the browser all tracks scheduled notes with no console errors. **They haven't been judged by ear.**
- **Recorded music:** `assets/music/manifest.json` + `tools/import-music.mjs`. Tested with a generated 3-second tone imported as `menu`:
  - The game faded from the built-in track into the recording.
  - The loop started (buffer 3.00 s), and the sequencer scheduled 0 notes afterwards.
  - An arena without a recording (`crane`) kept its built-in track.
  - The test file was then removed.

# v1.5.0: accounts, story campaign, saves, Quay Coins, shop, payments (tested 2026-11-28)
- **New:**
  - Server API (`server/api.js`) with accounts, sessions, password reset, saves, story rewards, the shop and payments.
  - A 10-level campaign (`src/data/campaign.js`).
  - Coin economy (`src/data/economy.js`).
  - Two shop-exclusive fighters, Captain Naa and Kwesi "Tugboat". They're built on the Efua and Kwame rigs with new heads, colours, move sets, portraits, voices, trials and CPU plans.
  - Account forms as an HTML overlay.
  - Story, level select, shop, checkout-result and account screens.
  - Online protocol bumped to 7 because the roster changed.
- **Automated:** `tests/accounts.test.mjs` starts the real server with a throwaway database and checks 39 things over HTTP. All pass. They include:
  - Sign-up; duplicate email and weak password refused; requests without the CSRF header refused.
  - Locked levels refused; level 1 awards 100 coins and unlocks level 2; replay reward; a retried request isn't applied twice; checkpoints.
  - Signing out ends the session; a wrong password is refused; signing back in resumes coins and checkpoint.
  - **Two accounts have separate saves.**
  - Password reset by emailed link (dev outbox), with the same reply for unknown emails, and links working once only.
  - Buying with too few coins is refused; buying Captain Naa works; **a duplicate purchase is refused**; one account's purchase doesn't show on another.
  - **Coin pack checkout:** price and coins are shown first, and nothing is credited before payment. After the signed notification, 1,200 coins are credited. **A replayed notification and a second payment attempt don't credit twice**, and a forged signature is rejected.
  - **Cancel leaves the balance unchanged**, and a canceled order can't be paid later. A declined card leaves the balance unchanged.
  - One account can't read another's orders, and the database file is never served.
- **All 8 suites pass** (201 PASS lines), including online rollback runs for all 10 fighters.
- **Browser, against the real local server:**
  - Created an account through the form.
  - In Story Mode, the scene and objective showed, and the result screen showed "+100 Quay Coins, next level unlocked, saved to account". *The KO was forced through the debug hook rather than played.*
  - Signed out and back in, and **Continue Story resumed at level 2** with 100 coins.
  - Bought the 3,000-coin pack through the test checkout. The game came back with "Payment successful, balance 3,100".
  - Bought Captain Naa (confirm dialog showed balance after 1,600). A second buy said she's already owned.
  - **Canceled a pack checkout:** "No money was taken. Balance unchanged: 1,600."
  - **Created a second account:** 0 coins, level 1, Captain Naa locked on the select screen.
  - **Guest mode** on a plain static server (like GitHub Pages): cleared level 1 and it showed "Saved on this device".
  - **Save failure:** stopped the server before a level ended. The result showed "Not saved yet", hid Next Level and offered Retry save. After restarting the server, Retry save credited the clear exactly once.
- **Not tested:**
  - Real Stripe test-mode checkout (needs your `sk_test_` key and `stripe listen`).
  - Real email delivery (dev outbox only).
  - Playing the campaign through by hand (the browser runs forced the KO).

# v1.5.1: deployment setup (tested 2026-11-28)
- **Added:** `render.yaml` (web service, 1 GB persistent disk at /var/data, health check), `Dockerfile`, `.env.example` and `docs/DEPLOY.md`.
- **Production hardening:**
  - `PUBLIC_URL` is required, and reset links never use the request's Host header.
  - The built-in test checkout is off unless `ALLOW_TEST_CHECKOUT=1`.
  - Reset links aren't stored in the database.
  - Password-reset emails go through Resend.
  - `X-Forwarded-*` headers are trusted only with `TRUST_PROXY=1`.
  - Static files send `Referrer-Policy: no-referrer` and `nosniff`.
- **`tests/production.test.mjs` checks 12 things, all PASS:**
  - It refuses to start without PUBLIC_URL, and refuses a live Stripe key.
  - Payments are off by default, the test checkout returns 404, and checkout returns 503.
  - The cookie is Secure, HttpOnly and SameSite=Lax.
  - Forgot-password gives a generic reply, the dev outbox is hidden, and no reset link is stored.
  - Security headers are present, and the Stripe webhook is refused without a secret.
- **Not tested:** an actual Render deploy, Resend delivery and Stripe test checkout. These need the owner's accounts and keys (steps in docs/DEPLOY.md).
