const $ = id => document.getElementById(id);
const KEY = 'beanliner-v1';
/* ================= timer rules (no page access in here, so they can be tested alone) ================= */
//<logic>
const S = {beans: 0, stars: 0, flights: 0, focusMin: 25, breakMin: 5, rounds: 1, round: 0, phase: 'idle', startAt: 0, endAt: 0, pausedAt: 0, began: 0, over: false, ext: 0, last: false, sat: 0, lastAt: 0,
           light: 'auto', sound: 'plane', vol: 50, view: 'cabin', seat: 'window', little: true, silent: true, desk: false, lamp: true, night: '', asked: '', blue: false, shader: true, hand: false, perf: 'high', quality: 'auto', fps: 'auto', blur: true, beams: true, blind: 'open', blind2: '', screen: 'on', music: true, own: [], wear: {}, wish: [], mins: 0, knownM: 0, ropes: 0, bag: [], name: '', who: 'b100', once: 0, pid: '', flew: 0, known: 0, knownF: 0, changed: 0, addMin: 15, subject: '', log: {}, trips: [], parked: [], bowl: 0, treat: 0, rotAt: 0, rotTreat: 0, msg: 'Boarding complete. Set your times and take off.'};      // bowl: beans served on your tray, treat: 1 when a dessert (a star) came with them, rotAt: when they went bad
const MIN = 60000, EXTRA_BREAKS = 2, OVER_MAX = 180;
const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const clockNow = (s, now) => s.pausedAt || now;                             // a paused flight stands still
const left = (s, now) => s.endAt - clockNow(s, now), gone = (s, now) => clockNow(s, now) - s.startAt;
const tired = (s, now) => s.sat ? Math.min(1, Math.max(0, ((s.phase === 'idle' ? s.lastAt : now) - s.sat) / (180 * MIN))) : 0;      // 0 = fresh, 1 = three hours in this plane
function enter(s, phase, now) { s.phase = phase; s.startAt = s.began = now; s.endAt = now + (phase === 'focus' ? s.focusMin : phase === 'break' ? s.once || s.breakMin : 0) * MIN; if (phase !== 'focus') s.once = 0; s.pausedAt = 0; s.over = s.last = false; s.ext = 0; if (phase === 'idle') s.lastAt = now; }
/* beans and stars only come for the first 4 hours of study in a day (today, or the last 12 hours when you study past midnight), so leaving the timer on brings nothing.
   The logbook and the study time for the cabinet keep counting. shortcut: only the app holds this limit, the server doesn't know days; give the bank a day counter when cheating through the server matters */
const DAY_CAP = 240; let unpaid = 0; const capNote = () => unpaid ? ' (4 hours a day is the limit)' : '';
function earn(s, ms, kind, now) {                                           // 1 bean per studied minute, +5 for finishing at least 5 minutes. The server checks the same. kind = landed | early | over
  const m = Math.max(0, Math.floor(ms / MIN)), paid = Math.max(0, Math.min(m, DAY_CAP - studied(s, now))), n = paid + (kind === 'landed' && m >= 5 && paid ? 5 : 0), name = s.subject.trim() || 'Studying'; if (kind === 'early') s.beans += n; else s.bowl += n; unpaid = m - paid;      // landing early is your own tap, so that pays at once. Everything else is served
  if (m) {
    s.mins += m; const d = s.log[dayKey(now)] ||= {}; d[name] = (d[name] || 0) + m;
    const was = s.trips[s.trips.length - 1];
    if (kind === 'over' && was) { was.m += m; was.x = (was.x || 0) + m; } else s.trips.push({at: s.began, m, s: name, e: kind === 'early' ? 1 : 0});
    s.trips = s.trips.slice(-200);
  }
  return n;
}
function takeOff(s, now) { if (!s.sat || now - s.lastAt > 45 * MIN) s.sat = now; s.round = 1; enter(s, 'focus', now); s.msg = 'you\'re buckled in now, now lock in'; }
function togglePause(s, now) {
  if (s.pausedAt) { const d = now - s.pausedAt; s.startAt += d; s.endAt += d; s.pausedAt = 0; s.msg = s.phase === 'break' ? 'Break goes on.' : 'aight we\'re back in the air, thats nice'; }
  else { s.pausedAt = now; s.msg = s.phase === 'break' ? 'paused, take your time <3' : 'Paused. The cabin waits for you.'; }
}
function addTime(s, min) { if (s.phase !== 'focus' || s.over || !(min > 0)) return false; s.endAt += min * MIN; s.msg = `${min} more minutes of flight time.`; return true; }
function moreBreak(s) { if (s.phase !== 'break' || s.ext >= EXTRA_BREAKS) return false; s.ext++; s.endAt += 5 * MIN; s.last = false; s.msg = s.ext < EXTRA_BREAKS ? '5 more minutes of break.' : '5 more minutes. That was the last extension.'; return true; }
function keepGoing(s, now) {                                                // study on; the break waits. Pressed within a minute, it counts from the landing
  if (s.phase !== 'break') return false; collect(s);
  const from = !s.pausedAt && now - s.startAt <= MIN ? s.startAt : now; enter(s, 'focus', now); s.startAt = from; s.endAt = from + OVER_MAX * MIN; s.over = true; s.msg = 'ok you\'re locked in, keep going. your break waits'; return true;
}
/* a star: only luck brings one, when a flight of at least 25 minutes is flown to the end. Always 1 in 10, however long the flight was (the user's choice) */
let luck = () => Math.random(); const STAR_MIN = 25, starChance = m => m < STAR_MIN ? 0 : .1;
/* What a flight earns is served in a bowl on your tray, and it is only yours once you take it during the break. When the clock ends the break and nobody took it, the beans rot
   and the dessert (the star) breaks: somebody who is asleep earns nothing. Ending the break yourself takes the bowl for you, because then you are there */
function toBreak(s, now, kind, ms) {
  const n = earn(s, ms, kind, now), star = kind === 'landed' && n > 0 && luck() < starChance(Math.floor(ms / MIN) - unpaid); if (kind === 'landed') s.flights++; if (star) s.treat = 1; enter(s, 'break', now);
  s.msg = !n ? (kind === 'landed' ? `landed, +0 beans${capNote()}. you can unbuckle now` : `extra time done, +0 beans${capNote()}. now take a break fr`)
    : kind === 'landed' ? `landed. ${n} beans${star ? ' and a dessert' : ''} are on your tray${capNote()}. take them before the break ends` : `extra time done. ${n} more beans are on your tray${capNote()}. now take a break fr`;
}
function collect(s) { const n = s.bowl, star = s.treat; if (s.phase !== 'break' || !n && !star) return false; s.beans += n; s.stars += star; s.bowl = s.treat = 0; s.msg = `+${n} beans${star ? ' and a star' : ''}. enjoy your break`; return true; }
function spoil(s, now) { const n = s.bowl, star = s.treat; if (!n && !star) return ''; s.bowl = s.treat = 0; s.rotAt = now; s.rotTreat = star; return ` Your ${n} beans went bad${star ? ' and the dessert broke' : ''}. Nobody took them.`; }
function skipBreak(s, now) { collect(s); nextFlight(s, now); }
function landEarly(s, now) { const n = earn(s, gone(s, now), 'early', now); enter(s, 'idle', now); s.msg = `Landed early: +${n} beans${capNote()}, no landing bonus this time cuz you lazy <3`; }
function nextFlight(s, now) {                                               // break over or skipped
  if (s.round < s.rounds) { s.round++; enter(s, 'focus', now); s.msg = `Flight ${s.round} of ${s.rounds}. Buckle up.`; }
  else { enter(s, 'idle', now); s.msg = 'all flights done, you did good. go again if you want'; }
}
/* the clock of the computer was set back: everything moves with it, so the flight goes on where it was */
function clockBack(s, d) { for (const k of ['startAt', 'endAt', 'pausedAt', 'began', 'sat', 'lastAt', 'flew', 'rotAt']) if (s[k]) s[k] -= d; }
/* takes over saved data. Only what has the right type, so a broken save can never break the page */
function take(s, d, keys = Object.keys(s)) {
  if (!d || typeof d !== 'object') return; const ok = (a, b) => typeof a === typeof b && Array.isArray(a) === Array.isArray(b) && a !== null && (typeof a !== 'number' || Number.isFinite(a));
  for (const k of keys) if (has(d, k) && ok(d[k], s[k])) s[k] = d[k]; if (!['idle', 'focus', 'break'].includes(s.phase)) s.phase = 'idle'; for (const k of ['beans', 'stars', 'flights', 'mins']) s[k] = Math.max(0, s[k]); const on = s.phase === 'break'; s.bowl = on ? Math.min(725, Math.max(0, Math.floor(s.bowl))) : 0; s.treat = on && s.treat ? 1 : 0;      // a bowl only stands there on a break, and never holds more than the longest flight
  const log = {}; for (const [day, l] of Object.entries(s.log)) if (l && typeof l === 'object') { const o = Object.entries(l).filter(([, m]) => Number.isFinite(m) && m > 0); if (o.length) log[day] = Object.fromEntries(o); } s.log = log;
}
const late = (s, now) => now - s.endAt < 90000 ? s.endAt : now;             // in the background a browser may only look once a minute. The break still starts when the flight really ended
function advance(s, now) {                                                  // returns how many chimes to play, 3 = the big dong
  if (s.phase === 'idle' || s.pausedAt) return 0;
  if (s.phase === 'break') {
    if (now >= s.endAt) { const lost = spoil(s, now); nextFlight(s, now); s.msg += lost; return 3; }
    if (!s.last && left(s, now) <= Math.min(MIN, (s.endAt - s.startAt) * .3)) { s.last = true; s.msg = s.bowl || s.treat ? 'The break is almost over. Your beans are still on the tray.' : 'Please return to your seats. The break is almost over.'; return 1; }
    return 0;
  }
  if (now < s.endAt) return 0;
  toBreak(s, late(s, now), s.over ? 'over' : 'landed', s.endAt - s.startAt); return 3;
}
/* the shop: id: [name, beans, shelf, place, styles, hours of studying it needs]. Things with the same place replace each other. The server rules are made from this list too */
const ITEMS = {
  cap: ['Cap', 60, 'Hats', 'head', 'cool'], beanie: ['Beanie', 60, 'Hats', 'head', 'cute cozy'], beret: ['Beret', 60, 'Hats', 'head', 'cute'], propeller: ['Propeller hat', 180, 'Hats', 'head', 'funny'],
  pilot: ['Pilot hat', 480, 'Hats', 'head', 'cool'], crown: ['Flower crown', 480, 'Hats', 'head', 'cute cozy'], frog: ['Frog hat', 120, 'Hats', 'head', 'cute funny'], bearhat: ['Bear hat', 120, 'Hats', 'head', 'cute cozy'],
  bunny: ['Bunny hat', 180, 'Hats', 'head', 'cute'], duck: ['Duck hat', 120, 'Hats', 'head', 'cute funny'], puppy: ['Puppy hat', 120, 'Hats', 'head', 'cute cozy'], penguin: ['Penguin hat', 120, 'Hats', 'head', 'cute'],
  raccoon: ['Raccoon hat', 180, 'Hats', 'head', 'cute cool'], capybara: ['Capybara hat', 180, 'Hats', 'head', 'cute funny cozy'], shark: ['Shark beanie', 180, 'Hats', 'head', 'cool funny'], dino: ['Dino cap', 180, 'Hats', 'head', 'cool cute'],
  cactus: ['Cactus hat', 180, 'Hats', 'head', 'funny cute'], mushroom: ['Mushroom hat', 180, 'Hats', 'head', 'cute cozy'], strawberry: ['Strawberry beret', 120, 'Hats', 'head', 'cute'], acorn: ['Acorn hat', 120, 'Hats', 'head', 'cute cozy'],
  blueberry: ['Blueberry hat', 120, 'Hats', 'head', 'cute'], pineapple: ['Pineapple hat', 180, 'Hats', 'head', 'funny'], friedegg: ['Fried egg hat', 120, 'Hats', 'head', 'funny'], toast: ['Toast hat', 120, 'Hats', 'head', 'funny cute'],
  cowbucket: ['Cow bucket hat', 120, 'Hats', 'head', 'cute cool'], blackbucket: ['Black bucket hat', 120, 'Hats', 'head', 'cool'], straw: ['Straw hat', 120, 'Hats', 'head', 'cozy'], explorer: ['Explorer hat', 180, 'Hats', 'head', 'cool'],
  cowboy: ['Cowboy hat', 180, 'Hats', 'head', 'cool'], tophat: ['Top hat', 180, 'Hats', 'head', 'cool'], witch: ['Witch hat', 180, 'Hats', 'head', 'cool cute'], chef: ['Chef hat', 120, 'Hats', 'head', 'funny'],
  detective: ['Detective hat', 180, 'Hats', 'head', 'cool'], flatcap: ['Flat cap', 120, 'Hats', 'head', 'cool cozy'], backcap: ['Backwards cap', 60, 'Hats', 'head', 'cool'], santa: ['Santa hat', 120, 'Hats', 'head', 'cute cozy'],
  sleepcap: ['Sleeping cap', 120, 'Hats', 'head', 'cute cozy'], party: ['Party hat', 60, 'Hats', 'head', 'funny'], cone: ['Traffic cone', 120, 'Hats', 'head', 'funny'], umbrella: ['Umbrella hat', 180, 'Hats', 'head', 'funny'],
  paperboat: ['Paper boat hat', 60, 'Hats', 'head', 'cute funny'], shower: ['Shower cap', 60, 'Hats', 'head', 'funny'], viking: ['Viking helmet', 180, 'Hats', 'head', 'cool funny'], bluebobble: ['Baby blue bobble hat', 60, 'Hats', 'head', 'cute cozy'],
  bearbeanie: ['Beanie with bear ears', 120, 'Hats', 'head', 'cute cozy'], tinycrown: ['Tiny crown', 180, 'Hats', 'head', 'cute funny'], graduation: ['Graduation cap', 300, 'Hats', 'head', 'cool', 10], lamphelmet: ['Explorer helmet', 300, 'Hats', 'head', 'cool', 10],
  knight: ['Knight helmet', 680, 'Hats', 'head', 'cool', 25], tiara: ['Tiara', 680, 'Hats', 'head', 'cute', 25], goldcrown: ['Golden crown', 1200, 'Hats', 'head', 'cool', 50], halo: ['Halo', 2000, 'Hats', 'head', 'cute', 100],
  samuraihelmet: ['Samurai helmet', 680, 'Hats', 'head', 'cool', 25], diver: ['Diver helmet', 680, 'Hats', 'head', 'cool funny', 25], icecrown: ['Ice crown', 680, 'Hats', 'head', 'cute cool', 25], stormcloud: ['Storm cloud', 1200, 'Hats', 'head', 'funny cool', 50],
  planetring: ['Planets round your head', 2000, 'Hats', 'head', 'cute cool', 100],
  bigribbon: ['Big satin ribbon', 120, 'Hair', 'head', 'cute'], smallbows: ['Two small bows', 60, 'Hair', 'head', 'cute'], starclips: ['Star clips', 60, 'Hair', 'head', 'cute'], cherryclips: ['Cherry hair clips', 60, 'Hair', 'head', 'cute'],
  butterflyclips: ['Butterfly clips', 120, 'Hair', 'head', 'cute'], daisyclips: ['Daisy clips', 60, 'Hair', 'head', 'cute cozy'], beanclips: ['Bean hair clips', 60, 'Hair', 'head', 'cute funny'], catears: ['Cat ears', 120, 'Hair', 'head', 'cute'],
  foxears: ['Fox ears', 120, 'Hair', 'head', 'cute cool'], antlers: ['Antlers', 120, 'Hair', 'head', 'cute funny'], devilhorns: ['Little devil horns', 120, 'Hair', 'head', 'cool funny'], unicorn: ['Unicorn horn', 180, 'Hair', 'head', 'cute'],
  sweatband: ['Sweatband', 60, 'Hair', 'head', 'cool funny'], bandana: ['Bandana', 60, 'Hair', 'head', 'cool'], pencilhair: ['Pencil in the hair', 60, 'Hair', 'head', 'funny'], leafhair: ['A leaf in the hair', 60, 'Hair', 'head', 'cute cozy'],
  swept: ['Side part', 120, 'Hairstyles', 'hairdo', 'cool'], fringe: ['Fringe', 120, 'Hairstyles', 'hairdo', 'cute'], buzz: ['Buzz cut', 120, 'Hairstyles', 'hairdo', 'cool'], middle: ['Middle part', 120, 'Hairstyles', 'hairdo', 'cool'],
  bob: ['Bob', 120, 'Hairstyles', 'hairdo', 'cute'], ponytail: ['Ponytail', 120, 'Hairstyles', 'hairdo', 'cute cool'], braid: ['Braid', 180, 'Hairstyles', 'hairdo', 'cute cozy'], halfup: ['Half up', 180, 'Hairstyles', 'hairdo', 'cute'],
  round: ['Round glasses', 60, 'Glasses', 'eyes', 'cute'], mask: ['Sleep mask', 60, 'Glasses', 'eyes', 'funny cozy'], retro: ['3D glasses', 60, 'Glasses', 'eyes', 'funny'], shades: ['Sunglasses', 180, 'Glasses', 'eyes', 'cool'],
  aviator: ['Aviators', 180, 'Glasses', 'eyes', 'cool'], hearts: ['Heart glasses', 180, 'Glasses', 'eyes', 'cute funny'], starglasses: ['Star glasses', 180, 'Glasses', 'eyes', 'cute funny'], cateye: ['Cat eye glasses', 180, 'Glasses', 'eyes', 'cute cool'],
  nerd: ['Huge nerd glasses', 60, 'Glasses', 'eyes', 'funny cute'], skigoggles: ['Ski goggles', 180, 'Glasses', 'eyes', 'cool'], monocle: ['Monocle', 120, 'Glasses', 'eyes', 'funny cool'], tinyglasses: ['Tiny round glasses', 60, 'Glasses', 'eyes', 'cute'],
  tapedglasses: ['Taped glasses', 60, 'Glasses', 'eyes', 'funny cute'], flowerglasses: ['Flower glasses', 180, 'Glasses', 'eyes', 'cute funny'], swimgoggles: ['Swimming goggles', 120, 'Glasses', 'eyes', 'funny cool'], pixelshades: ['Pixel sunglasses', 180, 'Glasses', 'eyes', 'cool funny'],
  eyepatch: ['Eye patch', 60, 'Glasses', 'eyes', 'cool'], goldaviator: ['Golden aviators', 300, 'Glasses', 'eyes', 'cool', 10], laservisor: ['Laser visor', 680, 'Glasses', 'eyes', 'cool', 25], inventor: ['Inventor goggles', 680, 'Glasses', 'eyes', 'cool', 25],
  holo: ['Holo glasses', 1200, 'Glasses', 'eyes', 'cool', 50],
  moustache: ['Small moustache', 60, 'Faces', 'face', 'funny'], curlystache: ['Big curly moustache', 120, 'Faces', 'face', 'funny cool'], longbeard: ['Long beard', 120, 'Faces', 'face', 'funny cozy'], milkstache: ['Milk moustache', 60, 'Faces', 'face', 'cute funny'],
  freckles: ['Freckles', 60, 'Faces', 'face', 'cute'], plaster: ['Plaster on the nose', 60, 'Faces', 'face', 'cute cool'], starcheeks: ['Stars on the cheeks', 60, 'Faces', 'face', 'cute'], heartcheeks: ['Hearts on the cheeks', 60, 'Faces', 'face', 'cute'],
  whiskers: ['Cat whiskers', 60, 'Faces', 'face', 'cute funny'], clownnose: ['Clown nose', 60, 'Faces', 'face', 'funny'], bubblegum: ['Bubble gum', 60, 'Faces', 'face', 'cute funny'], facemask: ['Face mask', 60, 'Faces', 'face', 'cozy'],
  beantee: ['Bean T-shirt', 60, 'Clothes', 'top', 'cute funny'], sweater: ['Striped sweater', 180, 'Clothes', 'top', 'cute cozy'], hoodie: ['Hoodie', 180, 'Clothes', 'top', 'cool cozy'], dungarees: ['Dungarees', 180, 'Clothes', 'top', 'cute'],
  uniform: ['Pilot uniform', 480, 'Clothes', 'top', 'cool'], creamsweater: ['Cream knitted sweater', 180, 'Clothes', 'top', 'cute cozy'], bluehoodie: ['Baby blue hoodie', 180, 'Clothes', 'top', 'cute cozy'], teddyhoodie: ['Teddy hoodie', 180, 'Clothes', 'top', 'cute cozy'],
  stripedlong: ['Striped long sleeve', 120, 'Clothes', 'top', 'cute cozy'], sweatervest: ['Sweater vest', 120, 'Clothes', 'top', 'cute cozy'], fleece: ['Fleece jacket', 180, 'Clothes', 'top', 'cute cozy'], cordjacket: ['Corduroy jacket', 180, 'Clothes', 'top', 'cute cozy'],
  planettee: ['Planet T-shirt', 60, 'Clothes', 'top', 'cute cool'], mushroomcardigan: ['Mushroom cardigan', 180, 'Clothes', 'top', 'cute cozy'], duckpolo: ['Polo shirt with a duck', 120, 'Clothes', 'top', 'cute funny'], woodcoat: ['Coat with wooden buttons', 180, 'Clothes', 'top', 'cute cozy'],
  scout: ['Scout uniform', 180, 'Clothes', 'top', 'cute cool'], denimjacket: ['Denim jacket', 180, 'Clothes', 'top', 'cool'], leatherjacket: ['Leather jacket', 180, 'Clothes', 'top', 'cool'], puffer: ['Puffer jacket', 180, 'Clothes', 'top', 'cool cozy'],
  flannel: ['Flannel shirt', 120, 'Clothes', 'top', 'cool cozy'], footballshirt: ['Football shirt', 120, 'Clothes', 'top', 'cool'], cathoodie: ['Cat hoodie', 180, 'Clothes', 'top', 'cute cozy'], cardigan: ['Knitted cardigan', 120, 'Clothes', 'top', 'cute cozy'],
  turtleneck: ['Turtleneck', 120, 'Clothes', 'top', 'cool cozy'], ducksweater: ['Duck sweater', 180, 'Clothes', 'top', 'cute cozy'], xmassweater: ['Christmas sweater', 180, 'Clothes', 'top', 'funny cozy'], pyjamas: ['Pyjamas', 120, 'Clothes', 'top', 'cozy cute'],
  karate: ['Karate suit', 180, 'Clothes', 'top', 'cool'], labcoat: ['Lab coat', 180, 'Clothes', 'top', 'cool'], safetyvest: ['Safety vest', 60, 'Clothes', 'top', 'funny'], skeleton: ['Skeleton shirt', 120, 'Clothes', 'top', 'funny cool'],
  attendant: ['Attendant uniform', 480, 'Clothes', 'top', 'cool'], blackhoodie: ['Black hoodie', 180, 'Clothes', 'top', 'cool cozy'], dinohoodie: ['Dino hoodie', 180, 'Clothes', 'top', 'cute cozy'], bearsweater: ['Bear sweater', 180, 'Clothes', 'top', 'cute cozy'],
  varsity: ['College jacket', 180, 'Clothes', 'top', 'cool'], raincoat: ['Raincoat', 120, 'Clothes', 'top', 'cute'], hawaii: ['Hawaiian shirt', 120, 'Clothes', 'top', 'funny cool'], cloudshirt: ['Cloud shirt', 60, 'Clothes', 'top', 'cute'],
  blacksuit: ['Black suit', 300, 'Clothes', 'top', 'cool', 10], bomber: ['Bomber jacket', 300, 'Clothes', 'top', 'cool cozy', 10], neonjacket: ['Neon jacket', 680, 'Clothes', 'top', 'cool', 25], samuraiarmour: ['Samurai armour', 1200, 'Clothes', 'top', 'cool', 50],
  knightarmour: ['Knight armour', 1200, 'Clothes', 'top', 'cool', 50], captaincoat: ['Captain coat with gold', 1200, 'Clothes', 'top', 'cool', 50], dragonhoodie: ['Black dragon hoodie', 1200, 'Clothes', 'top', 'cool', 50], galaxyhoodie: ['Galaxy hoodie', 2000, 'Clothes', 'top', 'cool cute', 100],
  flowerdress: ['Flower dress', 180, 'Dresses', 'top', 'cute'], strawberrydress: ['Strawberry dress', 180, 'Dresses', 'top', 'cute'], sunflowerdress: ['Sunflower dress', 180, 'Dresses', 'top', 'cute'], blackdress: ['Black dress', 180, 'Dresses', 'top', 'cute cool'],
  denimdress: ['Denim dress', 180, 'Dresses', 'top', 'cute cool'], sailordress: ['Sailor dress', 180, 'Dresses', 'top', 'cute'], schoolskirt: ['School skirt with shirt', 180, 'Dresses', 'top', 'cute cool'], tutu: ['Tutu', 180, 'Dresses', 'top', 'cute funny'],
  clouddress: ['Cloud dress', 300, 'Dresses', 'top', 'cute', 10], princessdress: ['Princess dress', 680, 'Dresses', 'top', 'cute', 25],
  widejeans: ['Wide jeans', 120, 'Trousers', 'legs', 'cool'], rippedjeans: ['Ripped jeans', 120, 'Trousers', 'legs', 'cool'], shorts: ['Shorts', 60, 'Trousers', 'legs', 'cute cozy'], joggers: ['Joggers', 60, 'Trousers', 'legs', 'cozy cool'],
  cargo: ['Cargo trousers', 120, 'Trousers', 'legs', 'cool'], checkered: ['Checkered trousers', 120, 'Trousers', 'legs', 'cool funny'], cordpants: ['Corduroy trousers', 120, 'Trousers', 'legs', 'cute cozy'], starjeans: ['Jeans with a star', 120, 'Trousers', 'legs', 'cute cool'],
  suspendershorts: ['Shorts with suspenders', 120, 'Trousers', 'legs', 'cute'],
  blacksneakers: ['Black sneakers', 60, 'Shoes', 'feet', 'cool'], rainboots: ['Rain boots', 60, 'Shoes', 'feet', 'cute'], frogboots: ['Frog boots', 120, 'Shoes', 'feet', 'cute funny'], bunnyslippers: ['Bunny slippers', 120, 'Shoes', 'feet', 'cute cozy'],
  dinoslippers: ['Dino slippers', 120, 'Shoes', 'feet', 'cute cozy'], boots: ['Boots', 60, 'Shoes', 'feet', 'cool'], cowboyboots: ['Cowboy boots', 120, 'Shoes', 'feet', 'cool'], flipflops: ['Flip flops', 60, 'Shoes', 'feet', 'funny cozy'],
  sockssandals: ['Socks with sandals', 60, 'Shoes', 'feet', 'funny cozy'], oddsocks: ['Two different socks', 60, 'Shoes', 'feet', 'funny cozy'], cloudsocks: ['Cloud socks', 60, 'Shoes', 'feet', 'cute cozy'], bearslippers: ['Bear slippers', 120, 'Shoes', 'feet', 'cute cozy'],
  whaleboots: ['Rain boots with a whale', 120, 'Shoes', 'feet', 'cute'], rollerskates: ['Roller skates', 300, 'Shoes', 'feet', 'cute cool', 10], lightsneakers: ['Light-up sneakers', 680, 'Shoes', 'feet', 'cool', 25], lavasneakers: ['Lava sneakers', 1200, 'Shoes', 'feet', 'cool', 50],
  scarf: ['Scarf', 60, 'Neck', 'neck', 'cozy'], bowtie: ['Bow tie', 60, 'Neck', 'neck', 'cute funny'], pillow: ['Neck pillow', 180, 'Neck', 'neck', 'cozy'], longscarf: ['Long striped scarf', 120, 'Neck', 'neck', 'cute cozy'],
  tie: ['Tie', 60, 'Neck', 'neck', 'cool'], crookedtie: ['Crooked tie', 60, 'Neck', 'neck', 'funny'], bluescarf: ['Puffy blue scarf', 120, 'Neck', 'neck', 'cute cozy'], snakescarf: ['Snake scarf', 180, 'Neck', 'neck', 'cute funny'],
  dotbow: ['Dotted bow tie', 60, 'Neck', 'neck', 'cute'], beannecklace: ['Bean necklace', 60, 'Neck', 'neck', 'cute'], flowernecklace: ['Flower necklace', 60, 'Neck', 'neck', 'cute'], goldchain: ['Gold chain', 180, 'Neck', 'neck', 'cool'],
  pearls: ['Pearl necklace', 180, 'Neck', 'neck', 'cute cool'], choker: ['Choker', 60, 'Neck', 'neck', 'cute cool'], whistle: ['Whistle', 60, 'Neck', 'neck', 'funny'], stethoscope: ['Stethoscope', 180, 'Neck', 'neck', 'cool'],
  studymedal: ['Study medal', 680, 'Neck', 'neck', 'cool', 25],
  bag: ['Bean backpack', 480, 'Backs', 'bag', 'cute funny'], frogbag: ['Frog backpack', 180, 'Backs', 'bag', 'cute funny'], schoolbag: ['School bag', 180, 'Backs', 'bag', 'cute'], teddybag: ['Teddy backpack', 180, 'Backs', 'bag', 'cute cozy'],
  dinobag: ['Dino backpack', 180, 'Backs', 'bag', 'cute'], turtleshell: ['Turtle shell', 180, 'Backs', 'bag', 'cute funny'], guitar: ['Guitar', 480, 'Backs', 'bag', 'cool'], woodsword: ['Wooden sword', 120, 'Backs', 'bag', 'cool funny'],
  balloon: ['Balloon', 120, 'Backs', 'bag', 'cute funny'], beewings: ['Bee wings', 180, 'Backs', 'bag', 'cute'], butterflywings: ['Butterfly wings', 180, 'Backs', 'bag', 'cute'], batwings: ['Bat wings', 180, 'Backs', 'bag', 'cool'],
  redcape: ['Red cape', 180, 'Backs', 'bag', 'cool'], parachute: ['Parachute', 300, 'Backs', 'bag', 'cool', 10], starcape: ['Cape with stars', 680, 'Backs', 'bag', 'cute cool', 25], angelwings: ['Angel wings', 1200, 'Backs', 'bag', 'cute', 50],
  dragonwings: ['Dragon wings', 1200, 'Backs', 'bag', 'cool', 50], crystalwings: ['Crystal wings', 1200, 'Backs', 'bag', 'cute cool', 50], jetpack: ['Jetpack', 2000, 'Backs', 'bag', 'cool', 100], phoenix: ['Phoenix wings', 2000, 'Backs', 'bag', 'cool cute', 100],
  northerncape: ['Cape of the northern lights', 3600, 'Backs', 'bag', 'cool cute', 200],
  penguinonesie: ['Penguin onesie', 480, 'Costumes', 'suit', 'cute cozy'], capyonesie: ['Capybara onesie', 480, 'Costumes', 'suit', 'cute cozy'], puppyonesie: ['Puppy onesie', 480, 'Costumes', 'suit', 'cute cozy'], frogonesie: ['Frog onesie', 480, 'Costumes', 'suit', 'cute funny'],
  dinoonesie: ['Dino onesie', 480, 'Costumes', 'suit', 'cute cozy'], sharkonesie: ['Shark onesie', 480, 'Costumes', 'suit', 'cute funny'], cowonesie: ['Cow onesie', 480, 'Costumes', 'suit', 'cute funny'], bearonesie: ['Bear onesie', 480, 'Costumes', 'suit', 'cute cozy'],
  banana: ['Banana costume', 480, 'Costumes', 'suit', 'funny'], hotdog: ['Hot dog costume', 480, 'Costumes', 'suit', 'funny'], ghost: ['Ghost costume', 480, 'Costumes', 'suit', 'cute funny'], baker: ['Baker costume', 480, 'Costumes', 'suit', 'cute cozy'],
  gardener: ['Gardener costume', 480, 'Costumes', 'suit', 'cute cozy'], beekeeper: ['Beekeeper costume', 480, 'Costumes', 'suit', 'cute'], pirate: ['Pirate costume', 480, 'Costumes', 'suit', 'cool funny'], wizard: ['Wizard costume', 480, 'Costumes', 'suit', 'cool cute'],
  ninja: ['Ninja costume', 680, 'Costumes', 'suit', 'cool', 25], racer: ['Racing driver', 680, 'Costumes', 'suit', 'cool', 25], robot: ['Robot costume', 680, 'Costumes', 'suit', 'cool funny', 25], beancostume: ['Bean costume', 680, 'Costumes', 'suit', 'cute funny', 25],
  planecostume: ['Plane costume', 1200, 'Costumes', 'suit', 'cute funny', 50], mech: ['Chubby mech', 2000, 'Costumes', 'suit', 'cool cute', 100], blackknight: ['Black knight', 2000, 'Costumes', 'suit', 'cool', 100], goldenbean: ['Golden bean', 2000, 'Costumes', 'suit', 'cute cool', 100],
  goldenpilot: ['The golden pilot', 3600, 'Costumes', 'suit', 'cool', 200], beanking: ['The bean king', 3600, 'Costumes', 'suit', 'cool cute', 200],
  pin: ['Bean pin', 60, 'Small things', 'pin', 'cute'], phones: ['Headphones', 180, 'Small things', 'head', 'cool'], camera: ['Camera', 480, 'Small things', 'camera', 'cool'], catphones: ['Cat ear headphones', 180, 'Small things', 'head', 'cute'],
  bluephones: ['Pastel blue headphones', 180, 'Small things', 'head', 'cute'], goldphones: ['Golden headphones', 1200, 'Small things', 'head', 'cool', 50], diamondphones: ['Diamond headphones', 2000, 'Small things', 'head', 'cool cute', 100], penear: ['Pen behind the ear', 60, 'Small things', 'ear', 'funny cool'],
  earbuds: ['Earbuds', 60, 'Small things', 'ear', 'cool'], wristwatch: ['Wristwatch', 60, 'Small things', 'hands', 'cute cool'], watch: ['Silver watch', 300, 'Small things', 'hands', 'cool', 10], bracelets: ['Bracelets', 60, 'Small things', 'hands', 'cute'],
  mittens: ['Mittens', 60, 'Small things', 'hands', 'cute cozy'], fingerless: ['Fingerless gloves', 60, 'Small things', 'hands', 'cool cozy'], heartpin: ['Heart pin', 60, 'Small things', 'pin', 'cute'], planepin: ['Plane pin', 60, 'Small things', 'pin', 'cute cool'],
  frogpin: ['Frog pin', 60, 'Small things', 'pin', 'cute funny'], dndbadge: ['Do not disturb badge', 60, 'Small things', 'pin', 'funny'], snackpocket: ['Snack in the pocket', 60, 'Small things', 'pin', 'funny cute'], toyplane: ['Toy plane in the pocket', 60, 'Small things', 'pin', 'cute']};
const SETS = {'Pilot': ['pilot', 'aviator', 'uniform', 'camera'], 'Cozy winter': ['beanie', 'scarf', 'sweater'], 'Long flight': ['mask', 'pillow', 'hoodie'], 'Bean fan': ['cap', 'beantee', 'pin', 'bag'], 'Party': ['propeller', 'hearts', 'bowtie'], 'Study day': ['round', 'dungarees', 'phones'], 'Explorer': ['explorer', 'scarf', 'camera', 'bag'],
  'Bunny': ['bunny', 'bunnyslippers'],
  'Frog pond': ['frog', 'frogbag', 'frogboots', 'frogpin'],
  'Dino': ['dino', 'dinohoodie', 'dinoslippers', 'dinobag'],
  'Duck day': ['duck', 'duckpolo'],
  'Bear hug': ['bearhat', 'bearsweater', 'bearslippers', 'teddybag'],
  'Baby blue': ['bluebobble', 'bluehoodie', 'starjeans', 'cloudsocks', 'bluescarf'],
  'Good night': ['sleepcap', 'mask', 'pyjamas'],
  'Rainy day': ['umbrella', 'raincoat', 'whaleboots'],
  'Summer': ['straw', 'hawaii', 'shorts', 'flipflops'],
  'Flower garden': ['crown', 'flowerglasses', 'flowerdress', 'flowernecklace'],
  'First day of school': ['smallbows', 'schoolskirt', 'schoolbag'],
  'Butterfly': ['butterflyclips', 'clouddress', 'butterflywings'],
  'Sports day': ['sweatband', 'footballshirt', 'joggers', 'whistle'],
  'Cowboy': ['cowboy', 'flannel', 'rippedjeans', 'cowboyboots'],
  'Street style': ['pixelshades', 'varsity', 'widejeans', 'blacksneakers', 'goldchain'],
  'Gentleman': ['tophat', 'monocle', 'curlystache', 'blacksuit'],
  'Doctor': ['labcoat', 'stethoscope', 'facemask'],
  'Samurai': ['samuraihelmet', 'samuraiarmour', 'woodsword'],
  'Knight': ['knight', 'knightarmour'],
  'Dragon': ['dragonhoodie', 'lavasneakers', 'dragonwings'],
  'Neon night': ['laservisor', 'neonjacket', 'lightsneakers'],
  'Among the stars': ['planetring', 'starcheeks', 'galaxyhoodie', 'starcape'],
  'Captain of the skies': ['goldaviator', 'captaincoat', 'watch', 'angelwings']};
const starsOf = id => ITEMS[id][1] >= 3600 ? 3 : ITEMS[id][1] >= 1200 ? 2 : ITEMS[id][1] >= 480 ? 1 : 0;      // the dearer things cost stars on top of the beans: 92 stars for everything
const hoursOf = id => ITEMS[id][5] || 0, roped = (s, id) => s.mins < hoursOf(id) * 60, minutesTo = (s, id) => Math.max(0, ITEMS[id][1] - s.beans, hoursOf(id) * 60 - s.mins);      // how much more studying until it can be yours
const SHOP_AFTER = 25, has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);                       // minutes of study before the shop opens
const studied = (s, now) => Math.max(Object.values(s.log[dayKey(now)] || {}).reduce((a, b) => a + b, 0), s.trips.reduce((a, t) => a + (t.at > now - 12 * 60 * MIN ? t.m : 0), 0));      // today, or the last 12 hours if you study past midnight
const shopOpen = (s, now) => s.phase === 'break' && left(s, now) > 0 && studied(s, now) >= SHOP_AFTER;
const canBuy = (s, id) => has(ITEMS, id) && !s.own.includes(id) && s.beans >= ITEMS[id][1] && s.stars >= starsOf(id) && !roped(s, id);
const HAIRDOS = {swept: 'b', fringe: 'b', buzz: 'b', middle: 'b', bob: 'g', ponytail: 'g', braid: 'g', halfup: 'g'}, forMe = (id, who) => !has(HAIRDOS, id) || HAIRDOS[id] === who[0];      // hairstyles to buy: the boys' ones for boys, the girls' ones for girls
const UNDER = ['head', 'ear', 'top', 'legs', 'feet', 'hands', 'neck', 'pin', 'camera', 'bag'];        // a whole costume takes these places too, only glasses and things on the face stay
const layer = (wear, id) => { const at = ITEMS[id][3], o = {...wear, [at]: id}; if (at === 'suit') for (const k of UNDER) delete o[k]; else if (UNDER.includes(at)) delete o.suit; return o; };
function putOn(s, id) { if (!s.own.includes(id)) return false; const at = ITEMS[id][3]; if (s.wear[at] === id) delete s.wear[at]; else s.wear = layer(s.wear, id); return true; }      // once more takes it off
const goodWear = w => { const o = {}; if (w && typeof w === 'object') for (const [at, id] of Object.entries(w)) if (typeof id === 'string' && has(ITEMS, id) && ITEMS[id][3] === at) o[at] = id; return o; }, wearText = w => Object.entries(w || {}).sort().join();
/* your look is free: boy or girl, then one number each for skin, hairstyle and colour */
const SKINS = ['#ffe3cf', '#f7cfae', '#efbb91', '#dba477', '#c28657', '#a16a42', '#7d4e30', '#5b3825'], HAIRS = ['#6d4631', '#33262a', '#97603a', '#c4623e', '#e0b060', '#f1dfb4', '#b9bfcb', '#e58aa8', '#6f8fdc', '#7bb592'], CLOTHS = ['#7d8fe0', '#39425c', '#c9596b', '#e58aa8', '#e8b04c', '#f1e4cf', '#5bb8a6', '#8a5d44', '#a58bd0', '#7bb592'], STYLES = ['short', 'shoulder', 'curly', 'long', 'bun', 'pigtails', 'spiky', 'puffs', 'scarf'], STANDARD = 'b100', OWN_HAIR = {b: 0, g: 1}, HAIR_FOR = {b: [0, 2, 6], g: [1, 3, 4, 5, 7, 8]}, TEE = {b: ['#aedcf8', '#97cbec'], g: ['#fbc3d8', '#f0abc6']};      // what a new boy and a new girl have: short or shoulder length hair, a light blue or a light pink shirt (shirt, seams)
const goodWho = w => typeof w === 'string' && /^[bg][0-7][0-8][0-9]$/.test(w), lookOf = w => { const q = goodWho(w) ? w : STANDARD, style = STYLES[q[2]]; return {girl: q[0] === 'g', tee: TEE[q[0]], skin: SKINS[q[1]], style, hair: (style === 'scarf' ? CLOTHS : HAIRS)[q[3]]}; };
/* friends. Everything they send is checked before it is used */
const DAY = 24 * 60 * MIN, fresh = (at, now) => Number.isFinite(at) && at > now - DAY && at < now + MIN ? at : 0,      // an offered rose waits for a day
  rose = (at, now) => !Number.isFinite(at) || at > now + MIN || now - at >= 3 * DAY ? '' : now - at < 2 * DAY ? 'fresh' : 'dry';      // it stays fresh for 2 days and withered for one more. shortcut: counted from the moment it's given, not taken
const tidy = name => String(name).replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim().slice(0, 16), plainName = n => /^[A-Za-z0-9_-]([A-Za-z0-9 _-]{0,14}[A-Za-z0-9_-])?$/.test(n);      /* plainName: what a new username may be, the same rule as on the server. No emojis, no other alphabets */
/* one row for everybody on board: window0 middle0 aisle0 | aisle1 middle1 window1. A seat belongs to who chose it first, so every screen shows the same people next to each other */
const SEATS = ['window', 'middle', 'aisle'], TRAY = ['water', 'tea', 'juice', 'cookie', 'lamp', 'lit', 'bowl', 'treat'], seatKey = v => typeof v === 'string' && /^(window|middle|aisle)[01]$/.test(v) ? v : '';
function freeSeat(want, taken) { for (const side of [0, 1]) for (const k of [want, ...SEATS.filter(s => s !== want)]) if (!taken[k + side]) return k + side; return ''; }      // your kind of seat next to the others, else another one there, else across the aisle
function readMate(id, d, now) {
  if (!d || d.v !== 1 || typeof d.name !== 'string') return null; const name = tidy(d.name); if (!name) return null;
  const end = Number.isFinite(d.end) ? d.end : 0, live = ['focus', 'break'].includes(d.phase) && end > now - MIN && end < now + 24 * 60 * MIN, stage = live ? d.phase : 'idle';
  return {id: String(id), name, who: goodWho(d.who) ? d.who : STANDARD, wear: goodWear(d.wear), stage, end, brk: Math.min(60, Math.max(1, Math.round(+d.brk) || 5)), over: d.over === true, paused: d.paused === true, wave: Number.isFinite(d.wave) && d.wave <= now + 60000 ? d.wave : 0, flower: '', seat: seatKey(d.seat), sat: Number.isFinite(d.sat) ? d.sat : 0, tray: String(d.tray || '').split(',').filter((t, i, l) => TRAY.includes(t) && l.indexOf(t) === i).join()};      // tray: what stands on their table
}
const canJoin = (s, m, now) => s.phase === 'idle' && m.stage === 'focus' && !m.over && !m.paused && m.end - now > MIN;
function joinFlight(s, m, now) { if (!canJoin(s, m, now)) return false; takeOff(s, now); s.round = s.rounds; s.endAt = m.end; s.once = m.brk; s.msg = `You fly with ${m.name}. Same landing, same break.`; return true; }
const bySun = (alt, am) => alt >= 4 ? 'day' : alt < -7 ? 'midnight' : am ? 'morning' : 'night';      // alt: how many degrees the sun is over the horizon, am: is it still going up
/* the little lamps. The attendant asks once per night, on the last break before it gets dark, so they are there in time. dark = when that is, 0 = not soon. If there was none, on the next one. desk = one stands on your table, lamp = it is on */
const nightOf = t => dayKey(t - 12 * 60 * MIN);                             // a night goes from noon to noon
function lampDue(s, now, mode, dark) {
  if (s.phase !== 'break' || s.asked === nightOf(now)) return false; if (mode === 'midnight') return true;
  return s.light === 'auto' && now < dark && s.endAt + s.focusMin * MIN >= dark;
}
function giveLamp(s, now, on) { s.asked = s.night = nightOf(now); s.desk = on !== false; s.lamp = !!on; }      // on: true = yes, false = no, null = no answer, then it stands there switched off
function lampSwitch(s, now, on) { s.desk = s.lamp = on; if (on) s.night = nightOf(now); }      // the switch in the settings puts it there or takes it away, a tap on the lamp only turns the light on or off
function lampBack(s, now) { if (!s.desk || s.night === nightOf(now)) return false; s.desk = false; return true; }      // in the morning she collects them
/* now and then a sweet note while you study: not in the first 8 minutes, and not when you land soon */
const SWEET = ['you\'re doing so good rn', 'proud of you for showing up today', 'future you is gonna thank you for this', 'you\'re doing better than you think', 'keep going. you\'re close', 'one thing at a time. you got this', 'take a breath. you\'re fine', 'the whole plane is rooting for you', 'you make this look easy',
  'still locked in? love that for you', 'every minute here counts', 'small steps still count', 'you\'re gonna ace this i can feel it', 'the pilot says you\'re his favorite passenger', 'remember why you started', 'sit up straight and keep going', 'you dont have to be fast. just dont stop', 'you can do hard things'];
const sweetOk = (s, now) => s.phase === 'focus' && !s.pausedAt && gone(s, now) >= 8 * MIN && (s.over || left(s, now) >= 3 * MIN);
//</logic>
let sunNow = {}; const lightMode = () => { if (S.light !== 'auto') return S.light; const k = Math.floor(Date.now() / 20000); if (sunNow.k !== k) { const {alt, am} = SUN.at(new Date()); sunNow = {k, mode: bySun(alt, am)}; } return sunNow.mode; };      // Auto is the real sun where you are
const bedtime = () => { const h = new Date().getHours(); return S.light === 'midnight' || S.light === 'auto' && (h >= 23 || h < 5); };      // dark at 5 pm in winter doesn't mean that everybody sleeps

/* ================= page ================= */
const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600); return (h ? h + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0'); };
const clamp = (v, lo, hi, d) => Math.min(hi, Math.max(lo, Math.round(+v) || d));
const save = () => { S.changed = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
/* a message shows up, stays long enough to be read and goes away again. Every time one is set it comes back, also when it's the same text as before */
let msgText = S.msg, msgNew = true, msgTimer = 0; Object.defineProperty(S, 'msg', {enumerable: true, get: () => msgText, set(v) { msgText = v; msgNew = true; }});
const showMsg = () => { const m = $('msg'); msgNew = false; m.classList.remove('gone'); clearTimeout(msgTimer); msgTimer = setTimeout(() => m.classList.add('gone'), Math.max(6000, m.textContent.length * 110)); }; addEventListener('boarded', showMsg);
const put = (id, v) => { const e = $(id); if (e.textContent !== String(v)) e.textContent = v; };
const el = (tag, text) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; return e; };
const spell = m => m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : m + ' min';
const shownTime = now => S.phase === 'idle' ? fmt(S.focusMin * MIN) : S.over ? '+' + fmt(Math.floor(gone(S, now) / 1000) * 1000) : fmt(left(S, now));
function render() {
  const idle = S.phase === 'idle', focus = S.phase === 'focus', brk = S.phase === 'break', t = shownTime(Date.now());
  put('time', t); put('msg', S.msg); if (msgNew) showMsg(); put('beans', S.beans); put('stars', S.stars ? `${S.stars} star${S.stars === 1 ? '' : 's'} · ` : ''); put('flights', S.flights + (S.flights === 1 ? ' flight' : ' flights'));
  put('phase', idle ? 'Boarding' : (S.pausedAt ? 'Paused' : focus ? S.over ? 'Extra time' : 'In flight' : 'Break') + (S.rounds > 1 ? ` · ${S.round} of ${S.rounds}` : ''));
  put('go', idle ? 'Take off' : brk ? 'Skip break' : 'Start break'); $('go').hidden = focus && !S.over; $('hold').hidden = idle; put('hold', S.pausedAt ? 'Resume' : 'Pause');
  $('time').style.fontSize = Math.min(54, Math.floor((brk || S.over ? 110 : 190) / t.length / .53)) + 'px';       // long times next to two buttons get smaller
  $('subject').hidden = focus && !!S.subject.trim() && document.activeElement !== $('subject'); $('setup').hidden = !idle; $('parkForm').hidden = !focus; $('addRow').hidden = !focus || S.over; $('breakRow').hidden = !brk; $('bowlRow').hidden = !brk || !S.bowl && !S.treat; put('bowlBtn', `Take your ${S.bowl} beans${S.treat ? ' and the dessert' : ''}`);
  const n = EXTRA_BREAKS - S.ext; $('more').setAttribute('aria-disabled', !n); put('more', n ? `+5 min (${n} left)` : 'you getting greedy');
  $('landRow').hidden = idle; shopRow(); $('land').hidden = !focus || S.over; $('call').setAttribute('aria-disabled', !brk || S.last); $('call').classList.toggle('on', !!cabin.call); put('call', cabin.call === 'coming' ? 'She is coming' : cabin.call === 'here' ? 'She is here' : 'Call attendant');
  $('parked').hidden = focus || !S.parked.length; mateRow(); showGift(); tellRoom(); if (!$('popFriends').hidden) showMates();
  slimText();
  document.title = idle ? 'Bean Air' : t + ' · Bean Air';
}
function showLog() {
  const now = new Date(), sum = d => Object.values(d || {}).reduce((a, b) => a + b, 0), key = dayKey(now), today = S.log[key] || {};
  put('today', spell(sum(today)));
  $('subjects').replaceChildren(...Object.entries(today).sort((a, b) => b[1] - a[1]).map(([k, m]) => { const li = el('li'); li.className = 'row'; li.append(el('span', k), el('span', spell(m))); return li; }));
  const trips = S.trips.filter(t => dayKey(t.at + t.m * MIN) === key).reverse(); $('tripsHead').hidden = !trips.length;
  $('trips').replaceChildren(...trips.map(t => { const li = el('li'), mid = el('span', t.s), note = [t.e && 'landed early', t.x && `${t.x} min extra`].filter(Boolean).join(', '); if (note) mid.append(el('small', note)); li.append(el('span', new Date(t.at).toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'})), mid, el('span', spell(t.m))); return li; }));
  const days = [...Array(7)].map((_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i)), mins = days.map(d => sum(S.log[dayKey(d)])), top = Math.max(60, ...mins);
  $('days').replaceChildren(...days.map((d, i) => { const c = el('div'), b = el('i'); b.style.height = 56 * mins[i] / top + 'px'; c.title = spell(mins[i]); c.append(b, d.toLocaleDateString('en', {weekday: 'short'})); return c; }));
  $('past').replaceChildren(...[...new Set(Object.values(S.log).flatMap(Object.keys))].slice(-12).map(k => { const o = el('option'); o.value = k; return o; }));
}
function showParked() {
  $('parkedList').replaceChildren(...S.parked.map((t, i) => { const li = el('li'), l = el('label'), c = el('input'); c.type = 'checkbox'; c.addEventListener('change', () => { S.parked.splice(i, 1); save(); showParked(); render(); }); l.append(c, el('span', t)); li.append(l); return li; }));
}
function did(chimes = 0) { save(); render(); showLog(); playSound(); planDong(); if (chimes) ding(chimes); }
let sweetAt = 0, sweetBag = []; const sweetWait = () => (20 + Math.random() * 20) * MIN;
function sweet(now) {                              // every 20 to 40 minutes, and only when no other message is up. No line twice before all had their turn
  if (S.phase !== 'focus' || S.pausedAt || document.hidden) return; if (!sweetAt) sweetAt = now + sweetWait(); if (now < sweetAt || !sweetOk(S, now) || !$('msg').classList.contains('gone')) return;
  if (!sweetBag.length) sweetBag = [...SWEET]; S.msg = sweetBag.splice(Math.floor(Math.random() * sweetBag.length), 1)[0]; sweetAt = now + sweetWait();
}
let ticked = 0;
function tick() { const now = Date.now(); if (Net.away) return; /* used on another device: everything here waits */ if (lampBack(S, now)) { save(); showSettings(); } if (now < ticked - 5000) { clockBack(S, ticked - now); save(); } ticked = now; const key = S.phase + S.endAt, up = S.phase === 'break', n = advance(S, Date.now()); if (n) { if (n === 3) dongNow(key, up); did(n === 3 ? 0 : n); if (S.phase === 'focus') cabin.takeOff(); captain(S.phase === 'idle' ? 0 : S.last ? 1.4 : 5, n === 3 ? DONG : 1.7); } else { sweet(now); render(); planDong(); } }
function ring() {                                  // the call button only works on the break
  if (S.phase !== 'break' || S.last) { S.msg = S.last ? 'too late, call her next break' : 'shes buckled in too, call her on your break'; sfx('nope', 1); return render(); }
  if (cabin.call || !cabin.ring) return;
  cabin.ring(); S.msg = 'You called the attendant.'; bell(880); render();
}
const ORDERS = {water: ['Water', 'Fresh water. Good choice for your brain.'], tea: ['Tea', 'Careful it\'s hot.'], juice: ['Juice', 'Orange, freshly opened.'], cookie: ['Cookies', 'Two, because you worked hard.']};
function offer(done) {                             // what she says, and what you can have
  if (cabin.job.ask) { const o = $('offer'), [p, d] = o.children; delete o.dataset.done; p.textContent = lightMode() === 'midnight' ? 'Hi! Want a little lamp? It\'s pretty dark in here.' : 'Hi! Want a little lamp? It gets dark soon.'; d.replaceChildren(...[['Yes please', true], ['No thanks', false]].map(([t, on]) => { const b = el('button', t); b.type = 'button'; b.addEventListener('click', () => cabin.lamp(on)); return b; })); return; }
  const o = $('offer'), [p, d] = o.children; p.textContent = done === 'lamp' ? S.desk ? 'Here you go. Tap it to turn it off.' : 'Ok no problem.' : done ? ORDERS[done][1] : 'Hi! What can I bring you?'; if (done) o.dataset.done = 1; else delete o.dataset.done;
  d.replaceChildren(...done ? [] : Object.entries(ORDERS).map(([k, v]) => { const b = el('button', v[0]); b.type = 'button'; b.addEventListener('click', () => { cabin.order(k); sfx('clink', 1); S.msg = 'Enjoy your break.'; render(); }); return b; }));
}

$('go').addEventListener('click', e => {
  const now = Date.now(); if (e.detail > 1 && now - S.began < 600) return;      // the second half of a double click must not press the next button
  if (S.phase === 'idle') takeOff(S, now); else if (S.phase === 'break') skipBreak(S, now); else if (S.over) toBreak(S, now, 'over', gone(S, now)); else return;
  did(S.phase === 'break' ? 2 : 1); if (S.phase === 'focus') { cabin.takeOff(); spoolUp(); } captain(S.phase === 'idle' ? 0 : 5);
});
$('hold').addEventListener('click', e => { if (S.phase !== 'idle' && !(e.detail > 1 && Date.now() - S.began < 600)) { togglePause(S, Date.now()); did(); } });
{ let timer = 0; const b = $('land'), down = () => { if (timer) return; b.classList.add('held'); timer = setTimeout(() => { up(); if (S.phase === 'focus' && !S.over) { landEarly(S, Date.now()); did(1); } }, 1200); }, up = () => { clearTimeout(timer); timer = 0; b.classList.remove('held'); };
  b.addEventListener('pointerdown', e => { if (!e.button) down(); }); for (const e of ['pointerup', 'pointerleave', 'pointercancel', 'blur', 'keyup']) b.addEventListener(e, up);
  b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); down(); } }); b.addEventListener('contextmenu', e => e.preventDefault()); }
for (const [id, hi, d] of [['focusMin', 180, 25], ['breakMin', 60, 5], ['rounds', 8, 1], ['addMin', 180, 15]]) $(id).addEventListener('change', e => { S[id] = e.target.value = clamp(e.target.value, 1, hi, d); save(); render(); });
document.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => { if (addTime(S, b.dataset.add === 'own' ? clamp($('addMin').value, 1, 180, 15) : +b.dataset.add)) did(); }));
$('addMin').addEventListener('keydown', e => { if (e.key === 'Enter') { S.addMin = e.target.value = clamp(e.target.value, 1, 180, 15); if (addTime(S, S.addMin)) did(); } });
$('more').addEventListener('click', () => { if (moreBreak(S)) return did(); if (S.phase === 'break') { S.msg = 'bro no more breaks, you had 2 already'; sfx('nope', 1); render(); } });
$('keep').addEventListener('click', () => { if (keepGoing(S, Date.now())) did(1); });
const takeBowl = () => { if (collect(S)) { sfx('clink', .5); did(); } }; $('bowlBtn').addEventListener('click', takeBowl); cabin.onBowl = takeBowl;      // the button, or a tap on the bowl itself
$('parkForm').addEventListener('submit', e => { e.preventDefault(); const t = $('thought').value.trim(); if (!t) return; S.parked = [...S.parked, t].slice(-30); $('thought').value = ''; S.msg = 'noted, forget about it till your break'; showParked(); did(); });
$('subject').addEventListener('input', e => { S.subject = e.target.value; save(); });
$('subject').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
$('call').addEventListener('click', ring);
/* settings: [label, {value: text}, what to do after a change] */
const PICK = {
  seat: ['My seat', {window: 'Window', middle: 'Middle', aisle: 'Aisle'}, () => { globalThis.seatPicked?.(); S.view === 'me' ? cabin.setView() : cabin.friends?.(); }],
  blind: ['Window blind', {open: 'Open', shut: 'Closed'}, () => { S.blind2 = S.blind; save(); cabin.blind?.(); }],      // the switch moves both of your windows, a tap on a window only that one (blind2 = the one ahead)
  screen: ['Your screen', {on: 'On', off: 'Off'}],
  light: ['Light', {auto: 'Auto', morning: 'Morning', day: 'Day', night: 'Evening', midnight: 'Midnight'}],
  sound: ['Flight sound', {plane: 'Plane', brown: 'Brown noise', off: 'Off'}, () => playSound()],
  perf: ['', {...PHONE && {phone: 'Phone'}, high: 'Highest', mid: 'Balanced', low: 'Saver'}, () => { cabin.tune?.(); showSettings(); }],
  quality: ['Picture quality', {auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low'}, () => cabin.tune?.()],
  fps: ['Frames per second', {auto: 'Auto', 30: '30', 60: '60'}, () => cabin.tune?.()]};
const FIRST = Object.fromEntries(Object.keys(PICK).map(k => [k, S[k]])), LEVEL = {phone: 'Made for phones and tablets. Smooth when you look around and easy on the battery.', high: 'The best picture, as sharp as your computer can keep smooth.', mid: 'Looks almost the same, just a bit softer. Runs at 30 on breaks too.', low: 'For weak laptops or a low battery. Softer picture, without window reflections and blurry background.'};
function showSettings() {
  for (const k in PICK) document.querySelectorAll(`[name=set-${k}]`).forEach(i => { i.checked = i.value === String(S[k]) && (k !== 'blind' || S.blind2 === S.blind); }); for (const id of ['little', 'music', 'silent', 'lamp', 'blue', 'shader', 'beams', 'blur']) $(id).checked = S[id]; $('lamp').checked = S.desk; $('beams').disabled = !S.shader; $('blur').disabled = !S.shader || S.perf === 'low'; put('perfText', LEVEL[S.perf] || LEVEL.high);
}
document.querySelectorAll('[data-pick]').forEach(f => { const k = f.dataset.pick, [name, opts, then] = PICK[k], row = el('div'); f.append(...name ? [el('legend', name)] : [], row); for (const [v, text] of Object.entries(opts).sort((a, b) => (b[0] === 'auto') - (a[0] === 'auto'))) { const l = el('label', text), i = el('input'); i.type = 'radio'; i.name = 'set-' + k; i.value = v; i.addEventListener('change', () => { S[k] = v; save(); then?.(); }); l.append(i); row.append(l); } });
for (const id of ['little', 'music', 'silent', 'lamp', 'blue', 'shader', 'beams', 'blur']) $(id).addEventListener('change', e => { if (id === 'lamp') lampSwitch(S, Date.now(), e.target.checked); else S[id] = e.target.checked; save(); showSettings(); if (id === 'shader') cabin.tune?.(); if (id === 'music') playSound(); if (id === 'silent') intro.session(S.silent); });
$('silentRow').hidden = !IPHONE || !navigator.audioSession;
$('vol').addEventListener('input', e => { S.vol = +e.target.value; save(); playSound(); });
for (const [id, yes] of [['giftYes', true], ['giftNo', false]]) $(id).addEventListener('click', () => answerGift(yes));
$('wave').addEventListener('click', () => { waved = Date.now(); tellRoom(); cabin.wave?.(); S.msg = 'You waved.'; render(); });
const views = [...document.querySelectorAll('[data-view]')], showView = () => views.forEach(b => { const on = b.dataset.view === S.view; b.setAttribute('aria-pressed', on); if (on) put('openView', b.textContent); });
views.forEach(b => b.addEventListener('click', () => { S.view = b.dataset.view; cabin.setView(); showView(); save(); }));
const pops = [...document.querySelectorAll('#tools [aria-controls]')], openPop = b => { pops.forEach(p => { const on = p === b && p.getAttribute('aria-expanded') !== 'true'; p.setAttribute('aria-expanded', on); $(p.getAttribute('aria-controls')).hidden = !on; }); if (!$('popFriends').hidden) { showLook(); showMates(); } showId(); showInvite(); };
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { const t = pops.find(p => p.getAttribute('aria-expanded') === 'true'); openPop(null); (slim() ? $('openMenu') : t)?.focus(); }));
pops.forEach(b => b.addEventListener('click', () => b.id === 'shopTop' && mayShop() ? goShop() : openPop(b)));      /* the Shop button goes straight in when it's open, and says what is missing when it's not */  addEventListener('keydown', e => { if (e.key === 'Escape') openPop(null); }); $('cabin').addEventListener('pointerdown', () => openPop(null));
$('full').hidden = !document.fullscreenEnabled; $('full').addEventListener('click', () => { (document.fullscreenElement ? document.exitFullscreen() : $('stage').requestFullscreen())?.catch(() => { $('full').hidden = true; }); });
new ResizeObserver(() => $('stage').style.setProperty('--under', $('top').offsetHeight + 20 + 'px')).observe($('top'));     // camera buttons sit under the message on narrow windows

/* phones: only the time stays on the screen, everything else opens with a tap. Not on a PC, not on an iPad */
const deck = document.querySelector('.deck'), stage = $('stage'), hand = matchMedia('(pointer:coarse) and (max-width:640px),(pointer:coarse) and (max-height:520px)');
function slim() { return stage.classList.contains('phone'); }
function deckOpen(on) { deck.classList.toggle('shut', !on); $('sum').setAttribute('aria-expanded', on); slimText(); }
function slimText() {                              // the small line under the time
  if (!slim()) return; const own = S.subject.trim();
  put('sumText', !deck.classList.contains('shut') ? 'Show less' : S.phase === 'idle' ? `${S.rounds > 1 ? S.rounds + ' × ' : ''}${S.focusMin} min · ${S.breakMin} min break · ${S.beans} beans${S.stars ? ` · ${S.stars} ★` : ''}` : $('phase').textContent + (S.phase === 'focus' ? own && ' · ' + own : S.parked.length ? ` · ${S.parked.length} parked ${S.parked.length > 1 ? 'thoughts' : 'thought'}` : ''));
}
const LISTS = [['openView', 'views'], ['openMenu', 'tools']], openList = id => LISTS.forEach(([b, l]) => { const on = b === id && !$(l).classList.contains('open'); $(l).classList.toggle('open', on); $(b).setAttribute('aria-expanded', on); });
for (const [b, l] of LISTS) { $(b).addEventListener('click', () => openList(b)); $(l).addEventListener('click', () => openList(null)); }
$('sum').addEventListener('click', () => { openList(null); deckOpen(deck.classList.contains('shut')); }); $('go').addEventListener('click', () => deckOpen(false));
$('cabin').addEventListener('pointerdown', () => { openList(null); if (slim()) { document.activeElement?.blur(); deckOpen(false); } }); addEventListener('keydown', e => { if (e.key === 'Escape') { openList(null); deckOpen(false); } });
const layout = () => { stage.classList.toggle('phone', hand.matches); openList(null); deckOpen(false); }; hand.addEventListener('change', layout); layout();
new ResizeObserver(() => stage.style.setProperty('--deck', deck.offsetHeight + 'px')).observe(deck);

addEventListener('hashchange', () => { if (location.hash === '#owner') location.reload(); });
/* every file has the number of its content at the end (stamp.py), so a browser never mixes old and new ones. And here the page looks if it's old itself: before the first tap and when you come back to the tab. Never in a flight, and only once per version.
   It must never save anything: everything that counts is saved already, and too early it would write an empty save over the real one */
{ const marks = d => [...d.querySelectorAll('script[src*="?v="],link[href*="?v="]')].map(e => (e.getAttribute('src') || e.getAttribute('href'))).join(), calm = () => !document.hidden && S.phase === 'idle' && !cabin.away && !document.querySelector('dialog[open]') && !document.activeElement?.matches?.('input');
  const renewPage = async () => { try { if (!marks(document)) return; const r = await fetch(location.pathname, {cache: 'reload'}); if (!r.ok) return; const now = marks(new DOMParser().parseFromString(await r.text(), 'text/html')), s = $('start'); if (!now || now === marks(document) || sessionStorage.getItem('tried') === now || !calm() || s && !s.matches('.wait,.stuck')) return; sessionStorage.setItem('tried', now); location.reload(); } catch (e) {} };
  if (document.readyState === 'complete') renewPage(); else addEventListener('load', renewPage); let away = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) away = Date.now(); else if (Date.now() - away > 60000) renewPage(); }); addEventListener('pageshow', e => { if (e.persisted) renewPage(); }); }

function onlyKnown() { if (PHONE && !S.hand) { S.hand = true; S.perf = 'phone'; } for (const k in PICK) if (!has(PICK[k][1], S[k])) S[k] = FIRST[k]; if (!has(PICK.blind[1], S.blind2)) S.blind2 = S.blind; if (!views.some(b => b.dataset.view === S.view)) S.view = 'cabin'; S.vol = clamp(S.vol, 0, 100, 0); }      // settings that don't exist fall back to the standard
function setUp() {                                 // after something was loaded: make the page show it
  onlyKnown();
  for (const [k, hi, d] of [['focusMin', 180, 25], ['breakMin', 60, 5], ['rounds', 8, 1], ['addMin', 180, 15]]) S[k] = clamp(S[k], 1, hi, d); S.trips = S.trips.filter(t => t && Number.isFinite(t.at) && Number.isFinite(t.m)); S.parked = S.parked.filter(t => typeof t === 'string'); S.subject = String(S.subject).slice(0, 40); S.own = (Array.isArray(S.own) ? S.own : []).filter(i => typeof i === 'string' && has(ITEMS, i)); S.wear = Object.fromEntries(Object.entries(goodWear(S.wear)).filter(([, i]) => S.own.includes(i))); if (!goodWho(S.who)) S.who = STANDARD; S.wish = (Array.isArray(S.wish) ? S.wish : []).filter(i => typeof i === 'string' && has(ITEMS, i));
  for (const id of ['focusMin', 'breakMin', 'rounds', 'addMin', 'subject', 'vol']) $(id).value = S[id]; showSettings(); showView(); showLog(); showParked(); cabin.setView?.(); cabin.friends?.(); cabin.blind?.(); render();
}
function start() {
  try { take(S, JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
  if (!(S.mins > 0)) S.mins = Object.values(S.log).reduce((a, d) => a + Object.values(d).reduce((x, y) => x + (+y || 0), 0), 0);      // older saves only have the logbook
  onlyKnown(); S.view = 'me'; try { buildCabin(); } catch (e) { console.error(e); $('cabin').style.display = $('views').style.display = $('call').style.display = 'none'; $('nogl').style.display = 'grid'; intro.ready(); }
  setUp(); addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; const {view} = S; try { take(S, JSON.parse(e.newValue)); } catch (x) { return; } S.view = view; setUp(); playSound(); });      // a second tab: both always show the same flight
  showMates(); showNames(); showId(); showInvite(); openRoom(); if (location.hash === '#owner') openPop(pops[0]); setInterval(tick, 250);
}
