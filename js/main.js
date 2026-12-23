// The screens: home, board, dialogs. Rules live in engine.js, computer moves in ai.js.
import { Game, WHITE, BLACK, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, moveToText, rookSquares, squareName } from './engine.js';
import { pieceSvg, BUDDIES, friendArt, ICONS, SCENES } from './art.js';
import { STRINGS, detectLanguage, translate } from './i18n.js';
import { playSound, setSound, unlockSound } from './sound.js';

const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const SAVE_KEY = 'chess-buddies-game';
const SETTINGS_KEY = 'chess-buddies-settings';

// ---------- Saved data (this device only) ----------

function load(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function store(key, value) {
  try { value ? localStorage.setItem(key, JSON.stringify(value)) : localStorage.removeItem(key); } catch { /* private browsing */ }
}

const OPTIONS = { lang: ['en', 'vi'], theme: ['garden', 'ocean', 'candy'], side: [WHITE, BLACK], sound: [true, false], helpers: [true, false] };
const settings = { lang: detectLanguage(), theme: 'garden', side: WHITE, sound: true, helpers: true };
for (const [key, value] of Object.entries(load(SETTINGS_KEY) ?? {})) if (OPTIONS[key]?.includes(value)) settings[key] = value;

const t = (key, vars) => translate(settings.lang, key, vars);
const pieceName = (piece) => STRINGS[settings.lang].pieces[Math.abs(piece)];

// ---------- Game state ----------

let game = null;        // the Game being played
let opponent = 'chick'; // a buddy name, or 'friend'
let mySide = WHITE;     // the side at the bottom of the board
let picked = null;      // square of the piece that is picked up
let options = [];       // legal moves for the picked piece
let hinted = [];
let over = '';
let turnId = 0;         // changes whenever pending computer replies must be ignored
let men = new Map();    // square -> piece element
let squares = new Map(); // square -> button
let cursor = 0;         // square that keyboard focus sits on

const vsFriend = () => opponent === 'friend';
const myTurn = () => !over && (vsFriend() || game.turn === mySide);

function save() {
  store(SAVE_KEY, game && !over && game.moves.length ? { opponent, side: mySide, moves: game.toJSON() } : null);
}

function savedGame() {
  const data = load(SAVE_KEY);
  if (!data) return null;
  try {
    if (data.opponent !== 'friend' && !BUDDIES[data.opponent]) throw new Error('Unknown buddy');
    return { opponent: data.opponent, side: data.side === BLACK ? BLACK : WHITE, game: new Game(data.moves) };
  } catch {
    store(SAVE_KEY, null);
    return null;
  }
}

// ---------- Computer opponent ----------

let worker = null;
const replies = new Map();
let requestId = 0;

function askComputer(level) {
  if (!worker) {
    worker = new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { replies.get(data.id)?.(data.move); replies.delete(data.id); };
  }
  return new Promise((done) => {
    replies.set(++requestId, done);
    worker.postMessage({ id: requestId, fen: game.pos.fen(), level, keys: game.keys });
  });
}

async function computerTurn() {
  const id = ++turnId;
  $('avatar').classList.add('busy');
  const [text] = await Promise.all([askComputer(opponent), wait(900)]);
  if (id !== turnId) return;
  $('avatar').classList.remove('busy');
  makeMove(game.pos.legalMoves().find((m) => moveToText(m) === text));
}

function stopThinking() {
  turnId++;
  $('avatar').classList.remove('busy');
}

// ---------- Board drawing ----------

const spot = (sq) => {
  const file = sq & 15, rank = sq >> 4;
  return mySide === WHITE ? [file, 7 - rank] : [7 - file, rank];
};
const place = (el, sq) => {
  const [x, y] = spot(sq);
  el.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
};

function buildBoard() {
  squares = new Map();
  $('squares').replaceChildren();
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const file = mySide === WHITE ? x : 7 - x, rank = mySide === WHITE ? 7 - y : y;
      const sq = rank * 16 + file, el = document.createElement('button');
      el.className = `sq${(file + rank) % 2 ? '' : ' dk'}`;
      el.dataset.sq = sq;
      el.tabIndex = -1;
      if (x === 0) el.innerHTML += `<i class="rank">${rank + 1}</i>`;
      if (y === 7) el.innerHTML += `<i class="file">${'abcdefgh'[file]}</i>`;
      $('squares').append(el);
      squares.set(sq, el);
    }
  }
  cursor = mySide === WHITE ? 20 : 100;
  placeMen();
}

function makeMan(sq, piece) {
  const el = document.createElement('div');
  el.className = 'man';
  el.style.setProperty('--blink', `${-((sq * 7) % 50) / 10}s`);
  el.innerHTML = pieceSvg(piece);
  place(el, sq);
  $('pieces').append(el);
  men.set(sq, el);
}

function placeMen() {
  $('pieces').replaceChildren();
  men = new Map();
  for (const sq of squares.keys()) if (game.pos.board[sq]) makeMan(sq, game.pos.board[sq]);
}

function slide(from, to) {
  const el = men.get(from);
  men.delete(from);
  men.set(to, el);
  el.classList.add('moving');
  place(el, to);
  setTimeout(() => el.classList.remove('moving'), 300);
}

function animate(move) {
  if (move.captured) {
    const at = move.kind === 'ep' ? move.to - 16 * Math.sign(move.piece) : move.to;
    const el = men.get(at);
    men.delete(at);
    el.style.setProperty('--at', el.style.transform);
    el.classList.add('caught');
    setTimeout(() => el.remove(), 320);
  }
  slide(move.from, move.to);
  if (move.promo) men.get(move.to).innerHTML = pieceSvg(move.promo * Math.sign(move.piece));
  if (move.kind === 'castle') slide(...rookSquares(move));
}

// Refresh highlights, moods and labels. Cheap enough to call after every change.
function paint() {
  const { board } = game.pos;
  const last = game.moves.at(-1);
  const checked = game.pos.inCheck() ? game.pos.kings[game.turn] : -1;
  const worried = new Set();
  if (settings.helpers && over !== 'checkmate') {
    for (const side of vsFriend() ? [game.turn] : [mySide]) game.pos.piecesInDanger(side).forEach((sq) => worried.add(sq));
  }
  if (checked >= 0) worried.add(checked);
  const targets = new Set(settings.helpers ? options.map((m) => m.to) : []);

  for (const [sq, el] of squares) {
    const c = el.classList;
    c.toggle('last', !!last && (sq === last.from || sq === last.to));
    c.toggle('picked', sq === picked);
    c.toggle('check', sq === checked);
    c.toggle('hinted', hinted.includes(sq));
    c.toggle('can', targets.has(sq));
    c.toggle('full', targets.has(sq) && options.some((m) => m.to === sq && m.captured));
    c.remove('over');
    const piece = board[sq];
    el.setAttribute('aria-label', `${squareName(sq)}, ${piece ? `${t(piece > 0 ? 'light' : 'dark')} ${pieceName(piece)}` : t('empty')}`);
    el.setAttribute('aria-pressed', String(sq === picked));
    el.tabIndex = sq === cursor ? 0 : -1;
  }
  for (const [sq, el] of men) {
    el.classList.toggle('picked', sq === picked);
    el.classList.toggle('worried', worried.has(sq));
  }

  const caught = { [WHITE]: [], [BLACK]: [] };
  for (const m of game.moves) if (m.captured) caught[Math.sign(m.captured)].push(m.captured);
  for (const [id, side] of [['tray-them', mySide], ['tray-us', -mySide]]) {
    $(id).innerHTML = caught[side].sort((a, b) => Math.abs(b) - Math.abs(a)).map((p) => `<span>${pieceSvg(p)}</span>`).join('');
  }
  $('avatar').innerHTML = vsFriend() ? pieceSvg(PAWN * game.turn) : BUDDIES[opponent];
  $('undo').disabled = !(vsFriend() ? game.moves.length : game.moves.some((m) => Math.sign(m.piece) === mySide));
  $('hint').disabled = !myTurn();
}

const say = (key, vars) => { $('bubble').textContent = t(key, { name: vsFriend() ? '' : t(opponent), ...vars }); };

// ---------- Playing ----------

function unpick() { picked = null; options = []; }

function pick(sq) {
  const piece = game.pos.board[sq];
  hinted = [];
  options = game.pos.legalMoves().filter((m) => m.from === sq);
  if (!options.length) {
    unpick();
    say(game.pos.inCheck() ? 'mustSave' : 'stuck', { piece: pieceName(piece) });
    playSound('oops');
  } else {
    picked = sq;
    $('bubble').textContent = STRINGS[settings.lang].how[Math.abs(piece)];
    playSound('pick');
  }
  paint();
}

// Try to move the picked piece. Returns false when that square is not allowed.
async function tryMove(to) {
  const found = options.filter((m) => m.to === to);
  if (!found.length) return false;
  let move = found[0];
  if (move.promo) {
    const id = turnId;
    const type = await askPromotion(Math.sign(move.piece));
    if (id !== turnId) return true; // The game changed while the question was open.
    if (!type) { unpick(); placeMen(); paint(); return true; }
    move = found.find((m) => m.promo === type);
  }
  makeMove(move);
  return true;
}

function makeMove(move) {
  const mover = game.turn;
  unpick();
  hinted = [];
  animate(move);
  game.play(move);
  over = game.result();
  save();
  paint();
  const check = game.pos.inCheck();
  if (over) { finish(); return; }

  playSound(check ? 'check' : move.captured ? 'catch' : 'move');
  if (vsFriend()) {
    const light = game.turn === WHITE;
    say(check ? (light ? 'checkLight' : 'checkDark') : light ? 'lightTurn' : 'darkTurn');
  } else if (mover === mySide) {
    say(check ? 'checkMe' : move.captured ? 'nice' : 'thinking');
    computerTurn();
  } else {
    say(check ? 'checkYou' : move.captured ? 'caughtOne' : 'yourTurn', { piece: pieceName(move.captured) });
  }
}

function askPromotion(color) {
  const dialog = $('promo');
  $('promo-choices').innerHTML = [QUEEN, ROOK, BISHOP, KNIGHT].map((p) => `<button value="${p}">${pieceSvg(p * color)}${pieceName(p)}</button>`).join('');
  dialog.showModal();
  return new Promise((done) => {
    // Answer on the tap itself: browsers may deliver the close event much later.
    $('promo-choices').onclick = (e) => {
      const button = e.target.closest('button');
      if (button) { done(Number(button.value)); dialog.close(); }
    };
    dialog.onclose = () => done(0);
  });
}

function takeBack() {
  if ($('undo').disabled) return;
  stopThinking();
  over = '';
  do game.undo(); while (!vsFriend() && game.turn !== mySide);
  unpick();
  hinted = [];
  placeMen();
  save();
  paint();
  playSound('move');
  if (vsFriend()) say(game.turn === WHITE ? 'lightTurn' : 'darkTurn');
  else say(game.pos.inCheck() ? 'checkYou' : 'back');
}

async function giveHint() {
  if (!myTurn()) return;
  const id = ++turnId;
  $('hint').disabled = true;
  const text = await askComputer('hint');
  if (id !== turnId || !text) return;
  $('hint').disabled = false;
  const move = game.pos.legalMoves().find((m) => moveToText(m) === text);
  // The player may have moved while the hint was being worked out.
  if (!move || !myTurn()) return;
  unpick();
  hinted = [move.from, move.to];
  say('hintSay', { piece: pieceName(move.piece) });
  playSound('hint');
  paint();
}

async function finish() {
  const id = ++turnId;
  const winner = over === 'checkmate' ? -game.turn : 0;
  const happy = winner && (vsFriend() || winner === mySide);
  let title = 'draw', about = over;
  if (winner && vsFriend()) { title = winner === WHITE ? 'lightWins' : 'darkWins'; about = 'friendAboutEnd'; }
  else if (winner) { title = happy ? 'win' : 'lose'; about = happy ? 'winAbout' : 'loseAbout'; }
  const vars = { name: vsFriend() ? '' : t(opponent) };
  $('end-title').textContent = t(title, vars);
  $('end-about').textContent = t(about, vars);
  $('end-art').innerHTML = winner && (happy || vsFriend()) ? pieceSvg(KING * winner) : vsFriend() ? friendArt() : BUDDIES[opponent];
  $('bubble').textContent = $('end-title').textContent;
  playSound(happy ? 'win' : 'end');
  await wait(900);
  if (id !== turnId) return;
  $('end').showModal();
  if (happy) confetti();
}

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.id = 'confetti';
  const colors = ['#ff6b4a', '#ffc83d', '#45d0c0', '#5a4bb0', '#ff8fb8', '#63b94a'];
  box.innerHTML = Array.from({ length: 70 }, (_, i) => `<span style="left:${Math.random() * 100}%;background:${colors[i % 6]};--drift:${Math.random() * 160 - 80}px;animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random() * 0.8}s"></span>`).join('');
  // Dialogs sit above the page, so the confetti has to live inside the open one.
  $('end').append(box);
  setTimeout(() => box.remove(), 5000);
}

// ---------- Touch, mouse and keyboard ----------

let press = null; // { sq, x, y, el, dragging, wasPicked }

function squareAt(x, y) {
  const box = $('board').getBoundingClientRect();
  const col = Math.floor(((x - box.left) / box.width) * 8), row = Math.floor(((y - box.top) / box.height) * 8);
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  return mySide === WHITE ? (7 - row) * 16 + col : row * 16 + 7 - col;
}

async function choose(sq) {
  if (picked !== null && (await tryMove(sq))) return;
  if (Math.sign(game.pos.board[sq]) === game.turn) { if (sq !== picked) pick(sq); return; }
  unpick();
  paint();
}

$('board').addEventListener('pointerdown', (e) => {
  if (press || e.button || !myTurn()) return;
  const sq = squareAt(e.clientX, e.clientY);
  if (sq === null) return;
  cursor = sq;
  const mine = Math.sign(game.pos.board[sq]) === game.turn;
  const wasPicked = sq === picked;
  if (mine && !wasPicked) pick(sq);
  press = { id: e.pointerId, sq, x: e.clientX, y: e.clientY, el: picked === sq ? men.get(sq) : null, dragging: false, wasPicked, mine };
  $('board').setPointerCapture(e.pointerId);
});

$('board').addEventListener('pointermove', (e) => {
  if (!press?.el || e.pointerId !== press.id) return;
  if (!press.dragging && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 8) return;
  press.dragging = true;
  const box = $('board').getBoundingClientRect(), size = box.width / 8;
  press.el.classList.add('held');
  press.el.style.transform = `translate(${e.clientX - box.left - size / 2}px, ${e.clientY - box.top - size / 2}px)`;
  const over = squareAt(e.clientX, e.clientY);
  for (const [sq, el] of squares) el.classList.toggle('over', sq === over && options.some((m) => m.to === sq));
});

$('board').addEventListener('pointerup', async (e) => {
  if (e.pointerId !== press?.id) return;
  const { sq, el, dragging, wasPicked, mine } = press;
  press = null;
  if (dragging) {
    el.classList.remove('held');
    const to = squareAt(e.clientX, e.clientY);
    if (to === null || !(await tryMove(to))) { place(el, sq); paint(); }
    return;
  }
  if (!mine) choose(sq);
  else if (wasPicked) { unpick(); paint(); }
});

$('board').addEventListener('pointercancel', () => {
  if (press?.el) { press.el.classList.remove('held'); place(press.el, press.sq); }
  press = null;
  paint();
});

// Pointer events handle touch. A click with no detail comes from the keyboard or a screen reader.
$('squares').addEventListener('click', (e) => {
  const el = e.target.closest('.sq');
  if (e.detail === 0 && el && myTurn()) { cursor = Number(el.dataset.sq); choose(cursor); }
});
$('squares').addEventListener('keydown', (e) => {
  const step = { ArrowUp: 16, ArrowDown: -16, ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  const next = cursor + step * mySide;
  if (next & 0x88) return;
  squares.get(cursor).tabIndex = -1;
  cursor = next;
  squares.get(cursor).tabIndex = 0;
  squares.get(cursor).focus();
});

// ---------- Screens ----------

function showHome() {
  stopThinking();
  game = null;
  $('game').hidden = true;
  $('home').hidden = false;
  $('resume').hidden = !savedGame();
}

function startGame(who, side, existing = null) {
  stopThinking();
  opponent = who;
  mySide = who === 'friend' ? WHITE : side;
  game = existing ?? new Game();
  over = game.result();
  unpick();
  hinted = [];
  $('home').hidden = true;
  $('game').hidden = false;
  buildBoard();
  save();
  paint();
  if (vsFriend()) say(game.turn === WHITE ? 'lightTurn' : 'darkTurn');
  else if (existing) say(game.turn === mySide ? 'yourTurn' : 'thinking');
  else say(mySide === WHITE ? 'hello' : 'helloSecond');
  if (!over && !myTurn()) computerTurn();
}

function drawText() {
  document.documentElement.lang = settings.lang;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  $('board').setAttribute('aria-label', t('board'));
  $('caught').setAttribute('aria-label', t('caught'));
  $('cards').innerHTML = [...Object.keys(BUDDIES), 'friend'].map((who) => `
    <button class="card" data-who="${who}"><span class="art">${who === 'friend' ? friendArt() : BUDDIES[who]}</span><b>${t(who)}</b><small>${t(`${who}About`)}</small></button>`).join('');
  drawPicks();
}

const pickRow = (key, choices) => choices.map(([value, label]) => `<button data-set="${key}" data-value='${JSON.stringify(value)}' aria-pressed="${settings[key] === value}">${label}</button>`).join('');

function drawPicks() {
  $('side').innerHTML = pickRow('side', [[WHITE, `${pieceSvg(PAWN)}${t('light')}`], [BLACK, `${pieceSvg(-PAWN)}${t('dark')}`]]);
  const onOff = [[true, t('on')], [false, t('off')]];
  const groups = [
    ['look', 'theme', OPTIONS.theme.map((name) => [name, `<span class="swatch" data-theme="${name}"></span>${t(name)}`])],
    ['language', 'lang', [['en', 'English'], ['vi', 'Tiếng Việt']]],
    ['sound', 'sound', onOff],
    ['helpers', 'helpers', onOff, 'helpersAbout'],
  ];
  $('settings-list').innerHTML = groups.map(([title, key, choices, about]) => `
    <div role="group" aria-label="${t(title)}">${t(title)}<div class="pick">${pickRow(key, choices)}</div>${about ? `<small>${t(about)}</small>` : ''}</div>`).join('');
}

function applySettings() {
  document.documentElement.dataset.theme = settings.theme;
  $('scene').innerHTML = SCENES[settings.theme];
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue('--sky').trim();
  setSound(settings.sound);
  drawText();
  if (game) paint();
}

document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-set]');
  if (!button) return;
  const { set, value } = button.dataset;
  settings[set] = JSON.parse(value);
  store(SETTINGS_KEY, settings);
  applySettings();
  document.querySelector(`[data-set="${set}"][data-value='${value}']`)?.focus({ focusVisible: false });
  if (set === 'sound') unlockSound();
  playSound('pick');
});
document.addEventListener('pointerdown', unlockSound, true);
document.addEventListener('pointerup', unlockSound, true);

$('cards').addEventListener('click', (e) => {
  const card = e.target.closest('.card');
  if (card) startGame(card.dataset.who, settings.side);
});
$('resume').onclick = () => {
  const saved = savedGame();
  if (saved) startGame(saved.opponent, saved.side, saved.game);
};
$('undo').onclick = takeBack;
$('hint').onclick = giveHint;
$('go-home').onclick = showHome;
$('again').onclick = () => (game.moves.length && !over ? $('confirm').showModal() : startGame(opponent, mySide));
$('confirm-no').onclick = () => $('confirm').close();
$('confirm-yes').onclick = () => { $('confirm').close(); startGame(opponent, mySide); };
$('end-again').onclick = () => { $('end').close(); startGame(opponent, mySide); };
$('end-look').onclick = () => $('end').close();
$('end-home').onclick = () => { $('end').close(); showHome(); };
$('settings-close').onclick = () => $('settings').close();
document.querySelectorAll('[data-open-settings]').forEach((el) => { el.onclick = () => $('settings').showModal(); });
document.querySelectorAll('[data-icon]').forEach((el) => { el.outerHTML = ICONS[el.dataset.icon]; });
// Stop the two-finger zoom that iPad Safari allows even when the page asks it not to.
document.addEventListener('gesturestart', (e) => e.preventDefault());

$('parade').innerHTML = [ROOK, -KNIGHT, BISHOP, -QUEEN, KING, -PAWN].map((p) => `<span>${pieceSvg(p)}</span>`).join('');
applySettings();
showHome();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
