// STORY CAMPAIGN — "Tides of Old Quay"
// The Harbour Board will hand the berth leases (control of the harbour) to
// whichever crew wins its Harbour Cup. Two rival crews arrive: the Salt Wind
// fleet under Captain Naa Adjeley and the Iron Tug company under Kwesi
// "Tugboat" Asante. The people of Old Quay fight for their own waterfront.
//
// Shared by the client (story screens) and the server (rewards, unlocks), so
// keep it pure data. Each level:
//   id, chapter, title, stage (arena index), cpu (difficulty level 0–5)
//   beat: [[speaker id, line], ...]          the story scene before the fight
//   objective: short text shown on screen
//   fights: [{ op: fighter id, ... }]        more than one = gauntlet with checkpoints
//   rules: per-fight challenge — opMeter (CPU starts with full Super meter),
//          roundSec, hpPct (both), playerHp (fraction of max), winsNeeded,
//          carryHp (health carries between gauntlet fights)
//   goal: 'win' | 'flawless' (win without losing a round) | 'superFinish'
//   reward: coins for the first clear (replays pay REPLAY_RATE of it)
export const REPLAY_RATE = 0.2;
export const CHAPTERS = ['LOW TIDE', 'SALT WIND', 'HARBOUR CUP'];

export const LEVELS = [
  { id: 'l1', chapter: 0, title: 'Morning at the Quay', stage: 0, cpu: 0, reward: 100,
    beat: [['ato', 'The Harbour Board posted it at dawn: the berth leases go to whoever wins the Harbour Cup.'],
      ['adjoa', 'Then Old Quay needs a crew. Show me you can still throw a punch before breakfast.']],
    objective: 'Win the fight.', goal: 'win', fights: [{ op: 'adjoa' }], rules: { winsNeeded: 1 } },
  { id: 'l2', chapter: 0, title: 'Rumour on the Radio', stage: 3, cpu: 1, reward: 120,
    beat: [['yaw', 'Breaking news, Old Quay: a fleet with salt-white sails is anchored past the breakwater.'],
      ['yaw', 'And I hear you think you can stop them. Prove it live on 98.3. I have been saving my best material.']],
    objective: 'Win. Nana Yaw starts with a full Super meter.', goal: 'win', fights: [{ op: 'yaw' }], rules: { opMeter: 1 } },
  { id: 'l3', chapter: 0, title: 'Lorry Park Rush', stage: 6, cpu: 1, reward: 140,
    beat: [['esi', 'Salt Wind sailors are paying my driver double to block the lorry park.'],
      ['esi', 'Beat me before the next trotro leaves and I will tell you where they are camped.']],
    objective: 'Beat the clock: 45-second rounds.', goal: 'win', fights: [{ op: 'esi' }], rules: { roundSec: 45 } },
  { id: 'l4', chapter: 1, title: 'Crane Gate', stage: 5, cpu: 2, reward: 160,
    beat: [['efua', 'Someone cut the floodlights at Berth 9. You came in through the dark, and you are hurt.'],
      ['efua', 'Nobody passes the crane gate without a word from me. Not tonight.']],
    objective: 'Win, starting at 60% health.', goal: 'win', fights: [{ op: 'efua' }], rules: { playerHp: 0.6 } },
  { id: 'l5', chapter: 1, title: 'The Boatyard Deal', stage: 4, cpu: 2, reward: 200,
    beat: [['kwame', 'Salt Wind offered me good money for my canoes. Akua says I should refuse.'],
      ['akua', 'Win against us both, one after the other, and Old Quay gets the canoes for the Cup.']],
    objective: 'Gauntlet: beat Kwame, then Akua. Health carries over.', goal: 'win', fights: [{ op: 'kwame' }, { op: 'akua' }], rules: { winsNeeded: 1, carryHp: 1 } },
  { id: 'l6', chapter: 1, title: 'Salt Wind Arrives', stage: 1, cpu: 3, reward: 220,
    beat: [['naa', 'I am Captain Naa Adjeley. Salt Wind has fished every coast from here to the delta.'],
      ['naa', 'A crew that drops a single round does not deserve a harbour. Show me a clean win.']],
    objective: 'Flawless: win without losing a round.', goal: 'flawless', fights: [{ op: 'naa' }], rules: {} },
  { id: 'l7', chapter: 1, title: 'Fog Signal', stage: 7, cpu: 3, reward: 240,
    beat: [['kofi', 'The fog is in, and Iron Tug boats are moving without lights. My lamp shows me everything.'],
      ['kofi', 'Finish this with something bright enough to see from the lighthouse.']],
    objective: 'Finish the match with a Super.', goal: 'superFinish', fights: [{ op: 'kofi' }], rules: {} },
  { id: 'l8', chapter: 2, title: 'Tug of War', stage: 8, cpu: 4, reward: 260,
    beat: [['kwesi', 'Kwesi Asante, Iron Tug company. My tugs pull ships ten times my size.'],
      ['kwesi', 'One round. Low health. Whoever lets go first loses the rope.']],
    objective: 'Sudden death: one round, 40% health.', goal: 'win', fights: [{ op: 'kwesi' }], rules: { winsNeeded: 1, hpPct: 40 } },
  { id: 'l9', chapter: 2, title: 'The Old Coach', stage: 0, cpu: 4, reward: 300,
    beat: [['ato', 'The Board says Old Quay sends one fighter to the final. I am not stepping aside for just anyone.'],
      ['ato', 'Full meter. Full strength. Show me you are ready.']],
    objective: 'Win. Ato starts with a full Super meter; you start at 70% health.', goal: 'win', fights: [{ op: 'ato' }], rules: { opMeter: 1, playerHp: 0.7 } },
  { id: 'l10', chapter: 2, title: 'Harbour Cup Final', stage: 9, cpu: 5, reward: 500,
    beat: [['naa', 'Salt Wind and Iron Tug have agreed on one thing: Old Quay does not leave this pier with the leases.'],
      ['kwesi', 'Two captains, back to back. Win both and the harbour is yours.']],
    objective: 'Final gauntlet: Kwesi, then Captain Naa. Health carries over.', goal: 'win', fights: [{ op: 'kwesi' }, { op: 'naa' }], rules: { winsNeeded: 1, carryHp: 1 } },
];
export const EPILOGUE = [
  ['naa', 'Salt Wind will be back next season. Keep your lanterns lit.'],
  ['kwesi', 'Iron Tug will haul your boats for a fair price. You earned that.'],
  ['ato', 'The leases stay with Old Quay. Now somebody fix my roof.'],
];
export const levelById = (id) => LEVELS.find((l) => l.id === id);
export const levelIndex = (id) => LEVELS.findIndex((l) => l.id === id);
