/* Friends on board. net.js talks to the server; everything that arrives is checked again in readMate and only ever shown as text */
let mates = [], told = '', dressed = null, waved = 0, copied = '', kept = 0;                              // mates: friends as the cabin needs them
const mateStatus = m => m.stage === 'focus' ? m.over ? 'studying, extra time' : m.paused ? 'paused' : `studying, ${spell(Math.max(1, Math.ceil((m.end - Date.now()) / MIN)))} left` : m.stage === 'idle' ? 'not flying yet' : `on a break, ${spell(Math.max(1, Math.ceil((m.end - Date.now()) / MIN)))} left`;
const onBoard = () => Net.state === 'on', button = (text, act) => { const b = el('button', text); b.type = 'button'; b.className = 'plain'; b.addEventListener('click', act); return b; };

/* what the server keeps of S. The running flight and graphics settings stay in this browser */
const KEPT = ['focusMin', 'breakMin', 'rounds', 'addMin', 'light', 'sound', 'vol', 'seat', 'little', 'music', 'blind', 'blind2', 'wish', 'ropes', 'bag', 'subject', 'log', 'trips', 'parked'];
function tellRoom() {                              // called after everything that changes. Sends only what is new
  if (!onBoard() || !Net.bank || Net.away) return;
  if (Net.online) { const more = S.beans - Net.bank.beans, off = S.phase === 'focus' && S.began !== S.flew; if (more > 0 || off) { if (off) S.flew = S.began; Net.book(Math.max(0, more), S.flights > Net.bank.flights, Math.max(0, S.mins - (Net.bank.mins || 0)), S.stars > (Net.bank.stars || 0)); } }
  const note = Net.people[Net.pid]; if (note && note.who !== S.who) Net.character(S.who); if (note && wearText(S.wear) !== wearText(note.wear) && wearText(S.wear) !== dressed) { dressed = wearText(S.wear); Net.dress(S.wear).then(() => { dressed = null; }); }
  const tray = trayText(), v = {phase: S.phase, end: Math.round(S.endAt + Net.skew), brk: S.breakMin, over: S.over, paused: !!S.pausedAt, wave: waved && Math.round(waved + Net.skew), ...myKey && {seat: myKey, sat}, ...tray && {tray}}, text = JSON.stringify(v); if (text !== told) { told = text; Net.seat(v); }
  if (kept !== S.changed) { kept = S.changed; Net.keep(JSON.stringify(Object.fromEntries([...KEPT, 'changed'].map(k => [k, S[k]])))); }
}
/* what stands on your table, for the others: your snack, the little lamp (and if it is on), the bowl of beans and the dessert */
const trayText = () => [cabin.snack?.(), S.desk && 'lamp', S.desk && S.lamp && 'lit', S.phase === 'break' && S.bowl > 0 && 'bowl', S.phase === 'break' && S.treat > 0 && 'treat'].filter(Boolean).join();
/* seats (see freeSeat): myKey is the seat you have, sat is when you took it. Somebody who had it first keeps it and you move. You always see yourself on your own side of the aisle */
let myKey = '', sat = 0; const seatsTaken = () => { const t = {}; for (const m of mates) if (m.seat) t[m.seat] = m; return t; }, SPOT = {window: 'at the window', middle: 'in the middle', aisle: 'at the aisle'};
function takeSeat() {
  if (!onBoard()) { myKey = ''; sat = 0; return; }
  const t = seatsTaken(), first = t[myKey], lost = first && (first.sat < sat || first.sat === sat && first.id < Net.pid);
  if (!myKey || lost) { const was = S.seat; myKey = freeSeat(was, t) || was + 0; sat = Math.round(Net.now()); S.seat = myKey.slice(0, -1); if (S.seat !== was) { S.msg = `${(t[was + myKey.slice(-1)] || first)?.name || 'Somebody'} has that seat. You sit ${SPOT[S.seat]} now.`; save(); showSettings(); if (S.view === 'me') cabin.setView?.(); } }
  const side = myKey.slice(-1), full = {...t, [myKey]: true}; for (const m of mates) { if (!m.seat) { m.seat = freeSeat('window', full); full[m.seat] = m; } m.kind = m.seat.slice(0, -1); m.near = m.seat.slice(-1) === side; }      // somebody with an older version says no seat: they get a free one, on this screen only
}
function seatPicked() {                              // "My seat" in the settings: only a free one
  if (!onBoard() || !myKey) return; const t = seatsTaken(), side = myKey.slice(-1), k = [0, side].map(q => S.seat + q).find(q => !t[q]);      // nobody moves across the aisle on their own, that side is only for when this one is full
  if (!k) { S.msg = `${t[S.seat + side].name} sits there.`; S.seat = myKey.slice(0, -1); save(); showSettings(); return render(); }
  myKey = k; sat = Math.round(Net.now()); takeSeat(); cabin.friends?.(mates); render();
}
function readRoom() {
  const was = mates, now = Date.now(), my = Net.gift, note = Net.people[Net.pid]; if (onBoard() && note) { if (S.name && S.name !== note.name) S.msg = `Your username is now ${note.name}.`; S.name = note.name; }
  mates = onBoard() ? Object.keys(Net.live).filter(id => id !== Net.pid && Net.people[id]).map(id => { const l = Net.live[id], p = Net.people[id], m = readMate(id, {v: 1, ...l, name: p.name, who: p.who, wear: p.wear, end: l.end - Net.skew, wave: l.wave && l.wave - Net.skew}, now); if (m) { const g = Net.gifts[id], held = my && my.a === 0 && my.from === id && fresh(my.n - Net.skew, now); const old = g?.a === 1 ? rose(g.n - Net.skew, now) : ''; m.flower = held ? 'hand' : old ? m.stage === 'focus' ? 'table' : 'hand' : ''; m.dry = !held && old === 'dry'; } return m; }).filter(Boolean).slice(0, 5) : [];
  for (const m of mates) {
    const o = was.find(q => q.id === m.id); if (!o) { if (S.phase !== 'focus') S.msg = `${m.name} is on board.`; } else if (o.stage !== 'focus' && m.stage === 'focus' && S.phase === 'idle') S.msg = `${m.name} took off. You can join.`;
    if (m.wave && m.wave !== (o ? o.wave : 0) && now - m.wave < 15000) { cabin.wave?.(m.id); if (S.phase !== 'focus') S.msg = `${m.name} waves at you.`; }
  }
  takeSeat(); roseNews(); const key = l => l.map(m => m.id + m.name + m.who + wearText(m.wear) + m.stage + m.flower + m.dry + m.seat + m.near + m.tray).join(); if (key(was) !== key(mates)) cabin.friends?.(mates); else { for (const m of mates) Object.assign(was.find(q => q.id === m.id), m); mates = was; }
  showAway(); askName(); showMates(); showNames(); showId(); showInvite(); render();
}
function showMates() {
  put('roomText', {on: Net.fault ? `Boarding went wrong: ${Net.fault}` : !Net.online ? 'No connection right now. Your timer keeps running.' : '', new: '', wait: slowNote(), guest: '', off: 'Friends are not set up yet.'}[Net.state]); $('roomText').hidden = !$('roomText').textContent;
  if ($('popFriends').hidden) return;
  $('mates').replaceChildren(...mates.map(m => { const li = el('li'), t = el('span', m.name), b = button('Join', () => join(m)); t.append(el('small', mateStatus(m))); b.hidden = !canJoin(S, m, Date.now()); li.append(t, b); if (Net.owner) li.append(roseButton(m)); return li; }));
  $('wave').hidden = !mates.length;
}
function join(m) { if (!joinFlight(S, m, Date.now())) return; did(1); cabin.takeOff(); spoolUp(); openPop(null); }
function mateRow() {                               // the shortcut on the timer card
  const m = S.phase === 'idle' && mates.find(q => canJoin(S, q, Date.now())); $('joinRow').hidden = !m; if (m) { put('joinBtn', `Join ${m.name}, ${spell(Math.max(1, Math.ceil((m.end - Date.now()) / MIN)))} left`); $('joinBtn').onclick = () => join(m); }
}
/* your look: free, any time. Pictures come from the same models as the cabin */
const STYLE_NAMES = {short: 'Short', shoulder: 'Shoulder length', curly: 'Curls', long: 'Long', bun: 'Bun', pigtails: 'Pigtails', spiky: 'Spiky', puffs: 'Two buns', scarf: 'Headscarf'};
function setLook(at, v) {
  if (at === 2 || !at && v !== S.who[0]) delete S.wear.hairdo;      // picking a hairstyle here takes a bought one off, and so does switching between boy and girl
  if (!at && v !== S.who[0]) S.who = S.who.slice(0, 2) + OWN_HAIR[v] + S.who[3];      // boys and girls have their own hairstyles, so the hair changes with it
  S.who = S.who.slice(0, at) + v + S.who.slice(at + 1); save(); showLook(); cabin.friends?.(mates); tellRoom(); }
function wearIt(id) { if (!putOn(S, id)) return; save(); showLook(); cabin.friends?.(mates); tellRoom(); }
let drawn = '';                                    // what the pictures show right now
function showLook() {
  if (!cabin.portraits || $('popFriends').hidden) return; const now = S.who + wearText(S.wear) + S.own; if (now === drawn) return; const first = !$('lookSex').children.length; drawn = now;
  need([...Object.values(S.wear), ...STYLES.map(s => 'hair_' + s)], () => { drawn = ''; showLook(); });
  const pick = (box, at, list, name, face) => { const b = $(box); if (first) b.replaceChildren(...list.map((v, i) => { const l = el('label'), r = el('input'); r.type = 'radio'; r.name = box; r.value = at ? i : v; r.addEventListener('change', () => setLook(at, r.value)); r.setAttribute('aria-label', name(i)); l.append(r, el('span')); return l; })); [...b.children].forEach((l, i) => { l.firstChild.checked = l.firstChild.value === S.who[at]; face(l, i); }); }, tint = list => (l, i) => { l.lastChild.style.background = list[i]; }, scarf = STYLES[S.who[2]] === 'scarf';
  pick('lookSex', 0, ['b', 'g'], i => ['Boy', 'Girl'][i], (l, i) => { l.lastChild.textContent = ['Boy', 'Girl'][i]; }); pick('lookSkin', 1, SKINS, i => 'Skin ' + (i + 1), tint(SKINS)); put('lookHairName', scarf ? 'Headscarf colour' : 'Hair colour'); pick('lookHair', 3, HAIRS, i => 'Colour ' + (i + 1), tint(scarf ? CLOTHS : HAIRS));
  const pics = cabin.portraits([...STYLES.keys()].map(i => [S.who.slice(0, 2) + i + S.who[3], {}]), 112); pick('lookStyle', 2, STYLES, i => STYLE_NAMES[STYLES[i]], (l, i) => { l.lastChild.replaceChildren(pics[i]); l.style.display = HAIR_FOR[S.who[0]].includes(i) || i === +S.who[2] ? '' : 'none'; });      /* a style from before the split stays yours until you pick another */ $('lookPic').replaceChildren(...cabin.portraits([[S.who, S.wear]], 264));
  $('closetBox').hidden = !S.own.length; $('closet').replaceChildren(...S.own.filter(id => forMe(id, S.who)).map(id => { const b = button(ITEMS[id][0], () => wearIt(id)); b.setAttribute('aria-pressed', S.wear[ITEMS[id][3]] === id); return b; }));
}

/* "Connecting…" for longer than 8 seconds: say what it is waiting for, so it can be fixed */
let waitSince = 0;
function slowNote() { if (Net.state !== 'wait') { waitSince = 0; return ''; } if (!waitSince) { waitSince = Date.now(); setTimeout(readRoom, 8200); } return Date.now() - waitSince < 8000 ? 'Connecting…' : `Still connecting. It waits for ${Net.why?.() || 'the server'}.${Net.fault ? ` Fault: ${Net.fault}` : ''}`; }
/* one device at a time: while the account is used on another device this one waits, and a running flight or break stands still */
let waiting = false, held = false;
function showAway() {
  if (!!Net.away !== waiting) { waiting = !waiting; held = waiting && S.phase !== 'idle' && !S.pausedAt; if (held) { S.pausedAt = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} } playSound(); planDong(); }      /* not with save(): that would make this device's save look newer than the one of the other device */
  const d = $('away'), on = waiting && !$('start'); if (on && !d.open) { put('awayNote', ''); d.showModal(); } else if (!on && d.open) d.close();
}
addEventListener('boarded', showAway); $('away').addEventListener('cancel', e => e.preventDefault()); $('away').addEventListener('close', showAway);
$('awayBtn').addEventListener('click', e => { const mine = held; if (e.detail > 1) return; if (!Net.here()) return put('awayNote', 'No connection right now. Try it again.'); if (mine && S.pausedAt) { togglePause(S, Date.now()); did(); } });
/* usernames: picked once, on the first visit. After that only the owner can change them */
function askName() { const d = $('pick'); if (Net.state === 'new' && !d.open) { if (!$('start')) d.showModal(); } else if (Net.state !== 'new' && Net.state !== 'wait' && d.open) d.close(); }
addEventListener('boarded', askName); $('pick').addEventListener('cancel', e => e.preventDefault());
$('pick').addEventListener('close', () => { if (Net.state === 'new') askName(); });
$('pick').querySelector('form').addEventListener('submit', async e => {
  e.preventDefault(); const b = e.target.querySelector('button'), name = tidy($('newName').value), say = t => put('pickError', t); if (!name) return; if (!plainName(name)) return say('Only English letters, numbers, spaces, - and _ please.');
  b.disabled = true; say(''); const wrong = await Net.join(name, S.who); b.disabled = false; if (/already used/.test(wrong)) { Net.state = 'guest'; S.msg = wrong; readRoom(); } else say(wrong);
});
function showNames() {
  const box = $('names'), any = onBoard(); $('namesHead').hidden = box.hidden = !any; if (!any || box.contains(document.activeElement)) return;
  if (!Net.owner) { const r = el('div'), t = el('span', S.name); r.className = 'row'; t.append(el('small', 'Ask the owner to change it.')); r.append(t); return box.replaceChildren(r); }
  const field = (label, value, type, change) => { const l = el('label'), i = el('input'); l.className = 'row'; i.type = type; if (type === 'text') i.maxLength = 16; else i.min = 0; i.className = 'mid'; i.autocomplete = 'off'; i.value = value; i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); }); i.addEventListener('change', () => change(i)); l.append(el('span', label), i); return l; };
  const name = id => async i => { const n = tidy(i.value), ok = n && plainName(n) && await Net.rename(id, n); if (!ok) { i.value = Net.people[id]?.name || ''; S.msg = 'This username is taken or has a character that doesn\'t work.'; render(); } };
  const list = Object.entries(Net.people).filter(([id]) => id !== Net.pid).sort((a, b) => a[1].name.localeCompare(b[1].name));
  box.replaceChildren(field('You', S.name, 'text', name(Net.pid)), ...list.flatMap(([id, p]) => { if (!Net.tools) return [field(p.name, p.name, 'text', name(id))]; const d = el('div'); d.className = 'btns2'; d.append(button('Transfer data', () => askMove(id)), button('Kick out', () => askKick(id))); return [field(p.name, p.name, 'text', name(id)), d]; }));
}
function copy(i, v, b = 'idShow') { $(i).select(); (navigator.clipboard?.writeText(v) || Promise.reject()).catch(() => document.execCommand('copy')).finally(() => { copied = v; put(b, 'Copied'); }); }
const sure = (title, text, yes, act, extra) => { const d = $('ask'); put('askTitle', title); put('askText', text); $('askMore').replaceChildren(...extra ? [extra] : []); put('askYes', yes); $('askYes').onclick = e => { if (e.detail > 1) return; act(); d.close(); }; $('askNo').onclick = () => d.close(); d.showModal(); $('askNo').focus(); };
const after = (p, good) => p.then(ok => { S.msg = ok ? good : 'That didn\'t work. Try it again.'; readRoom(); });
const askKick = id => { const n = Net.people[id].name; sure(`Kick out ${n}?`, `${n} loses everything: beans, character and study times. They can only come back with a new code from you.`, 'Kick out', () => after(Net.kick(id), `${n} is no longer on board.`)); };
function askMove(id) {
  const n = Net.people[id].name, s = el('select'), who = () => Net.people[s.value].name; s.setAttribute('aria-label', 'Who gets it'); s.append(...Object.entries(Net.people).filter(([k]) => k !== id).map(([k, p]) => { const o = el('option', k === Net.pid ? p.name + ' (you)' : p.name); o.value = k; return o; })); if (!s.length) { S.msg = 'There is nobody to give it to yet.'; return render(); }
  const text = () => put('askText', `${who()} gets the username, character, beans and study times of ${n}. What ${who()} has now is deleted, and ${n} starts over. You can't undo this.`); s.addEventListener('change', text); sure(`Transfer data of ${n}`, '', 'Transfer', () => { const to = who(); after(Net.transfer(id, s.value), `${to} has the data of ${n} now.`); }, s); text(); s.focus();
}

/* the account ID: hidden until you press the button five times. It gets you back into your account on another device */
let idTaps = 0, idShown = '';
function showId() {
  if ($('popSettings').hidden) { lagTaps = 0; $('lagBox').hidden = true; }
  const on = !!Net.tools && ['on', 'new'].includes(Net.state), mine = onBoard(); if ($('popSettings').hidden || idShown && (!mine || idShown.slice(0, 20) !== Net.pid)) { idShown = ''; idTaps = 0; } $('idBox').hidden = !on; $('pickId').hidden = !Net.tools; $('idMine').hidden = $('idNew').hidden = !mine; const v = idShown || '•'.repeat(24); if ($('idText').value !== v) $('idText').value = v;
  put('idShow', idShown ? copied === idShown ? 'Copied' : 'Copy ID' : idTaps ? `${5 - idTaps} more` : 'Press 5 times'); put('idUse', mine ? 'Use another ID' : 'Use my account ID');
}
$('idShow').addEventListener('click', async () => { if (idShown) return copy('idText', idShown); if (++idTaps < 5) return showId(); $('idShow').disabled = true; idShown = await Net.id(); idTaps = 0; $('idShow').disabled = false; showId(); });
$('idNew').addEventListener('click', () => sure('Make a new ID?', 'The old ID stops working, and every other device with this account is logged out.', 'New ID', async () => { const v = await Net.newId(); if (v && idShown) idShown = v; S.msg = v ? 'You have a new account ID.' : 'That didn\'t work. Try it again.'; render(); showId(); }));
function askId() {
  const i = el('input'); i.type = 'text'; i.className = 'wide'; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Account ID'); i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('askYes').click(); } });
  sure('Use an account ID', onBoard() ? `You leave the account ${S.name} on this device. Copy its ID first if you want to come back to it.` : 'Paste the ID from your other device.', 'Use it', async () => { const wrong = await Net.claim(i.value.trim()); if (wrong && $('pick').open) return put('pickError', wrong); S.msg = wrong || 'You\'re back in your account.'; render(); }, i); i.focus();
}
$('idUse').addEventListener('click', askId); $('pickId').addEventListener('click', askId);

/* the start log, see first.js. Five presses on the title of the settings show it; where those open the box for a code instead, the word lag in that box does */
let lagTaps = 0;
function showLag() { const gl = $('cabin').getContext('webgl2') || $('cabin').getContext('webgl'), x = gl?.getExtension('WEBGL_debug_renderer_info'); $('lagText').value = LAG.text(gl ? gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : ''); put('lagCopy', 'Copy'); $('lagBox').hidden = false; }
$('hSettings').addEventListener('click', () => { if (++lagTaps === 5 && (!$('codeBox') || Net.state === 'on' || Net.owner)) showLag(); });
$('lagCopy').addEventListener('click', () => copy('lagText', $('lagText').value, 'lagCopy'));

/* the invite codes. Flying with friends is hidden until somebody put in a code: without one this is a timer for you alone. That only keeps it out of sight, the server checks the code.
   Press the title of the settings five times for the field. The owner makes the codes, and before he is set in Firebase he finds his ID here */
let titleTaps = 0, codeOn = false;
function showInvite() {
  const known = Net.owner || ['on', 'new'].includes(Net.state) || Net.state !== 'guest' && !!S.pid; for (const id of ['crew', 'hLook']) $(id).hidden = !known; const b = pops.find(q => q.getAttribute('aria-controls') === 'popFriends'), t = known ? 'Friends' : 'Character'; if (b.textContent !== t) b.textContent = $('hFriends').textContent = t;
  if ($('popSettings').hidden || Net.state === 'on' || Net.owner) { titleTaps = 0; codeOn = false; } if ($('codeBox').hidden === codeOn) { $('codeBox').hidden = !codeOn; $('code').value = ''; put('codeError', ''); if (codeOn) $('code').focus(); }
  $('invite').hidden = !Net.owner; const key = Net.codes.join() + copied; if (Net.owner && $('codes').dataset.key !== key) { $('codes').dataset.key = key; $('codes').replaceChildren(...Net.codes.map(c => { const li = el('li'), v = niceCode(c); li.append(el('span', v), button(copied === v ? 'Copied' : 'Copy', () => copyCode(v)), button('Delete', () => Net.dropCode(c))); return li; })); }
  const id = location.hash === '#owner' && !Net.owner && Net.uid; $('ownerBox').hidden = !id; if (id) $('ownerId').value = id;
}
const niceCode = c => c.match(/.{4}/g).join('-'), copyCode = v => (navigator.clipboard?.writeText(v) || Promise.reject()).catch(() => { const i = el('input'); i.value = v; $('codes').append(i); i.select(); document.execCommand('copy'); i.remove(); }).finally(() => { copied = v; showInvite(); });
$('newCode').addEventListener('click', async () => { const c = await Net.newCode(); if (c) return showInvite(); S.msg = 'That didn\'t work. Try it again.'; render(); });
$('copyId').addEventListener('click', () => copy('ownerId', $('ownerId').value, 'copyId'));
$('hSettings').addEventListener('click', () => { if (Net.state === 'on' || Net.owner || ++titleTaps < 5) return; codeOn = true; showInvite(); });
$('codeId').addEventListener('click', askId);
$('codeBox').querySelector('form').addEventListener('submit', async e => { e.preventDefault(); const b = e.target.querySelector('button'); if (b.disabled || !$('code').value.trim()) return; if ($('code').value.trim().toLowerCase() === 'lag') { $('code').value = ''; return showLag(); } b.disabled = true; put('codeError', ''); const wrong = await Net.enter($('code').value); b.disabled = false; if (wrong) put('codeError', wrong); else openPop(null); });

/* a rose, only from the owner. He carries it until both are on a break, then the other one decides */
const holding = () => Object.values(Net.gifts || {}).some(g => g.a === 0 && fresh(g.n - Net.skew, Date.now())), mine4 = () => Net.gift?.a === 1 ? rose(Net.gift.n - Net.skew, Date.now()) : '';
const myFlower = () => mine4() ? S.phase === 'focus' ? 'table' : 'hand' : Net.owner && holding() ? 'hand' : ''; let heard = {};
function roseButton(m) {
  const g = Net.gifts[m.id], on = g && (g.a === 1 ? rose(g.n - Net.skew, Date.now()) === 'fresh' : fresh(g.n - Net.skew, Date.now())), b = button(!on || g.a === 2 ? 'Give rose' : g.a === 1 ? 'Has your rose' : 'You carry it', () => { heard[m.id] = 0; Net.rose(m.id); S.msg = `You carry a rose for ${m.name}. It's handed over when you're both on a break.`; render(); }); b.disabled = !!on && g.a !== 2; return b;
}
function roseNews() { for (const id in Net.gifts) { const g = Net.gifts[id]; if (heard[id] === 0 && g.a) { S.msg = g.a === 1 ? `${Net.people[id]?.name} took your rose.` : `${Net.people[id]?.name} didn't take the rose.`; if (g.a === 1 && S.phase !== 'focus') ding(1); } heard[id] = g.a; } }
function showGift() {
  const g = Net.gift, m = g && mates.find(q => q.id === g.from), on = !!g && g.a === 0 && !!fresh(g.n - Net.skew, Date.now()) && S.phase !== 'focus' && !!m && m.stage !== 'focus', box = $('gift'); if (box.hidden === !on) return; box.hidden = !on; if (!on) return;
  put('giftText', `${m.name} gives you a rose.`); const pic = cabin.rosePic?.(); if (pic) box.querySelector('canvas').getContext('2d').drawImage(pic, 0, 0, 240, 240); $('giftYes').focus({preventScroll: true});
}
function answerGift(yes) { const m = mates.find(q => q.id === Net.gift?.from); if (!m) return; Net.answer(yes); S.msg = yes ? `A rose from ${m.name}. It stands on your table while you study.` : ''; did(yes ? 1 : 0); cabin.friends?.(mates); }

const openRoom = () => Net.start(CONFIG, {
  change: readRoom,
  bank(b) {                                        // the server's number counts. What was earned while there was no connection is added and then checked there
    const same = S.pid === Net.pid && !onBoard(), n = same ? Math.max(0, S.beans - S.known) : 0, f = same ? Math.max(0, S.flights - S.knownF) : 0, m = same ? Math.max(0, S.mins - S.knownM) : 0; S.knownM = b.mins || 0; S.mins = S.knownM + m; S.known = b.beans; S.knownF = b.flights; S.beans = b.beans + n; S.flights = b.flights + f; S.stars = b.stars || 0; S.own = Object.keys(b.own || {}).filter(i => has(ITEMS, i)); for (const at in S.wear) if (!S.own.includes(S.wear[at])) delete S.wear[at]; showLook(); render();
  },
  board(text, all) { try { const d = JSON.parse(text || '{}'); if (all || S.pid !== Net.pid || (d.changed || 0) > S.changed) take(S, d, KEPT); } catch (e) {} if (S.pid !== Net.pid && S.phase !== 'idle' && S.pid) enter(S, 'idle', Date.now()); S.pid = Net.pid; S.name = ''; const p = Net.people[Net.pid] || {}; if (goodWho(p.who)) S.who = p.who; if (p.wear) S.wear = goodWear(p.wear); told = ''; save(); setUp(); },
  lost() { Object.assign(S, {name: '', beans: 0, stars: 0, flights: 0, log: {}, trips: [], parked: [], subject: '', bag: [], own: [], wear: {}, wish: [], mins: 0, knownM: 0, ropes: 0, who: STANDARD, flew: 0, pid: '', known: 0, knownF: 0, msg: 'This account was moved or removed.'}); if (S.phase !== 'idle') enter(S, 'idle', Date.now()); save(); setUp(); }
});

(function begin() { if (intro.on && intro.jumping?.()) return setTimeout(begin, 100); start(); })();      // not in the middle of the jump on the start screen: building the cabin keeps the page busy for over half a second (measured with the start log)
