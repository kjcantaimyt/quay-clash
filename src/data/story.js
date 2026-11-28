// Character and setting writing. Port Nsuo and everyone in it are fictional.
export const CITY = {
  name: 'PORT NSUO',
  blurb: 'A fictional Atlantic port city in present-day West Africa. Its oldest district, Old Quay, grew up around a whitewashed fort and a red-and-white lighthouse.',
};

export const BIOS = [
  { id: 'ato', name: 'ATO QUAYE', nick: 'ANCHOR', age: 54, job: 'DOCKSIDE BOXING COACH',
    lines: ['Runs Seabreak Boxing Club in an old', 'net shed by the fish market. Needs', 'the roof fixed before the rains.'],
    style: 'CLOSE-RANGE PRESSURE', plan: 'Walk in behind a +3 jab; block to store impact, then release it.',
    weak: 'Short reach; a whiffed Impact Release is punished.', combo: '2L > 5L > 5H > FWD+S' },
  { id: 'adjoa', name: 'ADJOA MENSAH', nick: 'SPOKES', age: 23, job: 'BICYCLE COURIER',
    lines: ['Rides a bamboo bike for the Nsuo', "Express co-op. Was Ato's best junior", 'boxer until she quit at 17 to ride.'],
    style: 'FOOTWORK + LONG KICKS', plan: 'Hold max range; Updraft and Wind Burst to cross the screen.',
    weak: 'Low health; lands slowly after a burst.', combo: '2L > 5H > DOWN+S' },
  { id: 'efua', name: 'EFUA OWUSU', nick: 'LIVE WIRE', age: 31, job: 'HARBOUR ELECTRICIAN',
    lines: ['Keeps the cranes at Berth 9 lit on', 'the night shift. Calm, exact, and', 'tired of people ignoring signs.'],
    style: 'LANE CONTROL', plan: 'Plant a Live Node, then fight around its zap rhythm.',
    weak: 'Node breaks to any hit; goes dark if she is pushed away.', combo: '5L > 5H > FWD+S' },
  { id: 'yaw', name: 'NANA YAW DARKO', nick: 'BIG SIGNAL', age: 45, job: 'COMMUNITY RADIO HOST',
    lines: ['Hosts the late call-in show on', 'Nsuo FM 98.3. Knows every rumour', 'in Old Quay, and repeats most.'],
    style: 'MIDRANGE PULSES', plan: 'Roll Sound Pulses along the floor and punish the jump.',
    weak: 'Pulses are jumpable; slow up close.', combo: '2L > 5L > 5H > S' },
  { id: 'kwame', name: 'KWAME TETTEH', nick: 'KEEL', age: 63, job: 'BOATBUILDER',
    lines: ['Carves fishing canoes from wawa logs', "on his family's beach yard. Slow to", 'anger. Slower to fall over.'],
    style: 'HEAVY GRAPPLER', plan: 'Raise a Plank Barrier, walk in, Keel Haul.',
    weak: 'Slow walk and jump; barrier rots in 2s.', combo: '2L > 5L > 5H > DOWN+S' },
  { id: 'akua', name: 'AKUA SARPONG', nick: 'GREEN THUMB', age: 67, job: 'ROOFTOP GARDENER',
    lines: ['Grows peppers, okra and garden eggs', 'in old tyres on a roof above the', 'market. Sells to every chop bar.'],
    style: 'TRAPS + PLANNING', plan: 'Seed a Vine Trap where they must walk, then punish.',
    weak: 'Sprout is visible for 45f; low health.', combo: 'TRAP > 2L > 5H > DOWN+S' },
  { id: 'esi', name: 'ESI BOATENG', nick: 'FARE', age: 29, job: 'TROTRO MATE',
    lines: ['Hangs off the side door of the "God', 'Never Sleeps" trotro, calling stops', 'and counting change at full speed.'],
    style: 'RUSHDOWN + CROSS-UPS', plan: 'Next Stop runs through them and hits from behind; mix it with low kicks.',
    weak: 'Low health; a whiffed run is a free punish.', combo: '2L > 5H > S (> S)' },
  { id: 'kofi', name: 'KOFI ANSAH', nick: 'BEACON', age: 58, job: 'LIGHTHOUSE KEEPER',
    lines: ['Keeps the red-and-white light on', 'Old Quay burning. Has logged every', 'storm and every ship for 30 years.'],
    style: 'ZONING + OVERHEADS', plan: 'Lamp Sweep at head height; flare the jumpers, lantern the crouchers.',
    weak: 'Slow walk; the beam is ducked under.', combo: '5L > 5H > S' },
  { id: 'naa', name: 'NAA ADJELEY', nick: 'CAPTAIN', age: 41, job: 'SALT WIND CAPTAIN',
    lines: ['Commands the Salt Wind fishing', 'fleet. Has outrun three storms and', 'never lost a crew member.'],
    style: 'LONG REACH + PULL', plan: 'Anchor Chain reels them in from half a screen; follow with Haul Aboard.',
    weak: 'A whiffed chain is slow to pull back.', combo: '5L > 5H > S > S' },
  { id: 'kwesi', name: 'KWESI ASANTE', nick: 'TUGBOAT', age: 49, job: 'IRON TUG SKIPPER',
    lines: ['Runs the Iron Tug company. Pulls', 'tankers into berth for a living', 'and never lets go of a rope.'],
    style: 'ARMOURED GRAPPLER', plan: 'Full Steam through their pokes, then Tow Line them from range.',
    weak: 'Huge and slow in the air.', combo: '5L > 5H > S' },
];

// Rivalry exchanges (first line: left fighter, second: right fighter)
const R = {
  'ato-adjoa': ['You had the best jab I ever taught. You traded it for a bicycle.', 'Still shouting "hands up", Coach? Watch my feet.'],
  'ato-efua': ['Your cables run across my gym roof, Efua.', 'And your gym runs on my power, Coach.'],
  'ato-yaw': ['You told the whole city my boxers were finished.', 'I said "struggling", Ato. On air. Twice.'],
  'ato-kwame': ['Old man, you promised me timber for the ring posts.', 'Good wood does not hurry. Neither do old men.'],
  'ato-akua': ['Auntie, your tyres are blocking my ring.', 'Your boxers break my peppers with their skipping.'],
  'adjoa-efua': ['The crane gate is shut again. I have parcels!', 'Then you wait like everybody else.'],
  'adjoa-yaw': ['You called my co-op "a gang of bicycles" on air.', 'Correct me, then. Live. Right now.'],
  'adjoa-kwame': ['Uncle, the co-op needs a boat for the lagoon run.', 'Win this, and I will think about it.'],
  'adjoa-akua': ['Your pepper order is late because your stairs are a maze.', 'My stairs keep thieves and lazy couriers out.'],
  'efua-yaw': ['Your transmitter keeps tripping my breakers.', 'Your breakers keep cutting my show.'],
  'efua-kwame': ['You took my good cable for tying canoes.', 'It was the best rope on the beach.'],
  'efua-akua': ['You water your garden straight onto my junction box.', 'And you string wires through my okra.'],
  'yaw-kwame': ['Kwame! One interview for the Friday show.', 'Talk is cheap. Canoes are not.'],
  'yaw-akua': ['Auntie Akua, the listeners want your secret.', 'The secret is minding my own business.'],
  'kwame-akua': ['Akua, your vines are in my wawa logs again.', 'Your logs are in my vines, Kwame.'],
  'ato-esi': ['Your trotro parks across my gym door every morning.', 'Then train faster, Coach. We leave at seven.'],
  'adjoa-esi': ['You squeezed me into the gutter on the Ring Road!', 'Bicycles ride the gutter. That is the law of the road.'],
  'efua-esi': ['Your driver hooked a lamp post again.', 'The lamp post moved, Efua. I saw it.'],
  'yaw-esi': ['Esi! Give my listeners the traffic report.', 'Traffic is bad. Same as yesterday. Pay me.'],
  'kwame-esi': ['You charge my apprentices double fare.', 'Your apprentices carry half a canoe on my roof.'],
  'akua-esi': ['My pepper sacks rode your roof and came back short.', 'The road takes its share, Auntie.'],
  'ato-kofi': ['Kofi, your light shines straight into my ring.', 'Thirty years it shone before your ring, Ato.'],
  'adjoa-kofi': ['Uncle Kofi, the lighthouse stairs are no place for a bike.', 'Then stop delivering up them.'],
  'efua-kofi': ['Your lamp pulls more power than the whole fish market.', 'My lamp keeps the boats off your cranes.'],
  'yaw-kofi': ['One interview, Kofi. One. About the storms.', 'Come up the stairs and ask. All 210 of them.'],
  'kwame-kofi': ['Your light shows the boats where my beach is.', 'It shows them where your rocks are, old friend.'],
  'akua-kofi': ['Your gulls are eating my garden eggs.', 'They are not my gulls, Akua. They visit.'],
  'esi-kofi': ['Lighthouse man! Fare is double past the fort.', 'I walk, young lady. I have always walked.'],
  'ato-naa': ['Captain, this is a boxing town, not a fish market.', 'Every town is a fish market, Coach. Some just smell better.'],
  'kwame-naa': ['Salt Wind wanted my canoes. They are not for sale.', 'Everything floats, old man. Everything has a price.'],
  'kofi-naa': ['You sailed past my light without signalling.', 'Salt Wind signals when it arrives, keeper. Not before.'],
  'ato-kwesi': ['Your tugs keep waking my boxers at four in the morning.', 'Then they will be up in time for training.'],
  'kwame-kwesi': ['You towed my best log out to sea!', 'It was blocking my berth, Kwame. It still is, out there.'],
  'efua-kwesi': ['Your tug rammed my crane fender again.', 'Your crane swung into my wheelhouse first.'],
  'naa-kwesi': ['Iron Tug hauls for anyone who pays. Even Salt Wind.', 'And Salt Wind still owes me for the last haul, Captain.'],
};
const MIRROR = {
  ato: ['Another old man in a red jacket?', 'Show me your guard.'],
  adjoa: ['Two couriers, one parcel.', 'Last one standing delivers.'],
  efua: ['Which one of us is earthed?', 'Not you.'],
  yaw: ['Two hosts, one frequency.', 'Clear the air.'],
  kwame: ['Same hands, same hammer.', 'Different wood.'],
  akua: ['Two gardeners on one roof?', 'Only one of us is pruning today.'],
  esi: ['Two mates, one door.', 'Only one of us is calling the stops.'],
  kofi: ['Two keepers, one light.', 'Then one of us goes home.'],
  naa: ['Two captains on one deck?', 'Mutiny, then.'],
  kwesi: ['Two tugs, one rope.', 'Pull.'],
};
// fallback lines for pairs without a written exchange
const OPENERS = {
  ato: 'Hands up, chin down.', adjoa: 'Keep up if you can.', efua: 'Mind the cables.', yaw: 'We are live. Say something.', kwame: 'Slow and steady.',
  akua: 'Mind where you step, my dear.', esi: 'Next stop: you.', kofi: 'Storms pass. So will you.', naa: 'Salt Wind takes what it wants.', kwesi: 'I never let go of a rope.',
};
export function quotesFor(a, b) {
  const ia = BIOS[a].id, ib = BIOS[b].id;
  if (a === b) return MIRROR[ia];
  if (R[`${ia}-${ib}`]) return R[`${ia}-${ib}`];
  const q = R[`${ib}-${ia}`];
  if (q) return [q[1], q[0]];
  return [OPENERS[ia] || '...', OPENERS[ib] || '...'];
}

// Arcade endings
export const ENDINGS = {
  ato: ['The purse from Lantern Quay fixed the roof before the first storm.', 'Adjoa came by with a sack of new skipping ropes, "for the kids".', 'He hung her old gloves above the ring, next to the champions.', 'He still says she drops her left hand.'],
  adjoa: ['Nsuo Express opened its workshop in a shipping container by the lorry park.', 'Ato sent two of his boxers to learn bike repairs.', 'She sends him a parcel every Friday. It is always a jab, wrapped in tape.'],
  efua: ['With the prize she bought proper breakers for the whole of Old Quay.', 'Nana Yaw announced it on air as "the night the lights stayed on".', 'For once, everyone read the warning signs.'],
  yaw: ['Nsuo FM broadcast the final bout live to every speaker in the city.', 'The call-in lines stayed busy until sunrise.', 'He still has not let anyone else get a word in.'],
  kwame: ['He launched a new canoe on Monday, painted with a line from the fight.', 'Ato got his timber. Adjoa got her lagoon boat. Nobody hurried.', 'The canoe is called "Slow Wins".'],
  akua: ['She spent the prize on water tanks for three rooftops on her street.', 'Every chop bar in Old Quay now buys her peppers first.', 'Ato pays in skipping lessons for her grandchildren.'],
  esi: ['She bought her own trotro, painted "NEXT STOP: CHAMPION" across the back.', 'Ato rides it to the gym every morning and still argues the fare.', 'It always leaves at seven. Exactly.'],
  kofi: ['The prize paid for a new lens, the first since the old one cracked in a storm.', 'The light now reaches the lagoon stilts, where it never did before.', 'He logged the fight in the keeper\'s book, between two weather reports.'],
  naa: ['Salt Wind took the berth leases and the best fishing season in years.', "She hired Old Quay crews and paid them fairly, to everyone's surprise.", "Her ships now flash a signal to Kofi's lighthouse every night."],
  kwesi: ['Iron Tug won the harbour and repainted every bollard orange.', "He towed Kwame's lost log back to the beach, a year late.", 'The rope from the final hangs in his wheelhouse.'],
};

// Signature power / special descriptions shown in move lists (inputs added at runtime)
export const SPECIAL_NOTES = {
  ato: { sp: 'Signature: release stored impact (pips). 2+ = knockdown.', spF: 'Lunging hook; slips through projectiles.', spD: 'Counter stance; catches strikes.', su: 'Charging straight. Invincible start.' },
  adjoa: { sp: 'Signature: wind-assisted leap.', jS: 'Signature (air): one wind dash per jump; slow landing after.', spF: 'Throws a parcel projectile.', spD: 'Invincible rising spin kick.', su: 'Dashing kick flurry across the screen.' },
  efua: { sp: 'Signature: plant one node; it zaps its lane in rhythm.', spF: 'Long lightning lash.', spD: 'Anti-air spark; detonates your node.', su: 'Lightning strikes where the opponent stands.' },
  yaw: { sp: 'Signature: sound pulse rolls along the floor. Jumpable.', spF: 'Point-blank feedback blast, big pushback.', spD: 'Hopping overhead mic drop.', su: 'A tall broadcast wave across the screen.' },
  kwame: { sp: 'Signature: timber barrier, stops 3 hits, rots in 2s.', spF: 'Slow, huge command throw (beats guard).', spD: 'Overhead mallet slam.', su: 'Unblockable super grab.' },
  akua: { sp: 'Signature: seed a vine trap; arms after a visible sprout.', spF: 'Arcing pepper pod.', spD: 'Thorn hedge anti-air.', su: 'A wave of vines along the floor. Jumpable.' },
  esi: { sp: 'Signature: sprint through them, back elbow from behind. Special again: Door Slam.', spF: 'Lobbed coin purse; an overhead, block it standing.', spD: 'Rising knee anti-air.', su: 'Packed-trotro rush.' },
  kofi: { sp: 'Signature: head-height lamp beam. Crouch under it.', spF: 'Flare up at jumpers.', spD: 'Slow overhead lantern. Special again: Wick Burst.', su: 'The lighthouse beam crosses the screen.' },
  naa: { sp: 'Signature: long anchor chain that reels them in. Special again: Haul Aboard.', spF: 'Boarding rush; slips through projectiles.', spD: 'Rising anti-air kick.', su: 'Full-sail rush.' },
  kwesi: { sp: 'Signature: armoured charge, shrugs off strikes early.', spF: 'Long-range command grab.', spD: 'Overhead bollard drop.', su: 'Bow-wave charge.' },
};
