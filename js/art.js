// All the drawings: chess pieces with faces, animal buddies, scenery and button icons.
import { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING } from './engine.js';


// A face with two moods. CSS shows .happy or .worried parts depending on the piece's class.
function face(x, y, { gap = 9, lashes = false, moustache = false } = {}) {
  const eye = (ex, side) => `
    <ellipse class="eye-white" cx="${ex}" cy="${y}" rx="6" ry="7"/>
    <ellipse class="eye" cx="${ex}" cy="${y + 0.5}" rx="3.6" ry="4.8"/>
    <circle class="glint" cx="${ex + 1.3}" cy="${y - 1.6}" r="1.4"/>
    ${lashes ? `<path class="line" d="M${ex + side * 5.5} ${y - 1.5}l${side * 4} -3M${ex + side * 6} ${y + 2}l${side * 4.5} -1"/>` : ''}
    <path class="line worried" d="M${ex - side * 4} ${y - 11.5}l${side * 8} 3.5"/>`;
  return `<g class="face">
    <g class="eyes">${eye(x - gap, -1)}${eye(x + gap, 1)}</g>
    <ellipse class="cheek" cx="${x - gap - 6}" cy="${y + 8}" rx="4" ry="2.8"/>
    <ellipse class="cheek" cx="${x + gap + 6}" cy="${y + 8}" rx="4" ry="2.8"/>
    ${moustache ? `<path class="moustache" d="M${x} ${y + 7}c-4 -4 -9 -1 -11 3c4 2 9 1 11 -1c2 2 7 3 11 1c-2 -4 -7 -7 -11 -3Z"/>` : ''}
    <path class="line happy" d="M${x - 5} ${y + (moustache ? 13 : 8)}q5 5 10 0"/>
    <ellipse class="mouth worried" cx="${x}" cy="${y + (moustache ? 15 : 10.5)}" rx="3" ry="3.6"/>
  </g>`;
}

const base = '<rect class="body" x="21" y="81" width="58" height="13" rx="6.5"/>';

const PIECES = {
  [PAWN]: `<path class="body" d="M39 54Q38 72 28 82H72Q62 72 61 54Z"/>${base}
    <circle class="body" cx="50" cy="40" r="22"/>${face(50, 39)}`,

  [KNIGHT]: `<path class="body" d="M31 82C31 69 41 63 44 54C37 58 30 63 22 60C13 56 13 46 19 39C25 32 28 24 38 19L39 7L51 16C71 18 82 36 78 58C76 68 74 75 74 82Z"/>
    <path class="mane" d="M50 10C58 6 66 11 67 17C76 18 81 26 80 33C87 38 88 47 84 53C88 60 84 69 77 70C74 71 72 67 74 63C76 47 70 28 50 17Z"/>${base}
    <g class="face">
      <g class="eyes"><ellipse class="eye-white" cx="43" cy="36" rx="6" ry="7"/><ellipse class="eye" cx="42" cy="36.5" rx="3.8" ry="5"/><circle class="glint" cx="43.3" cy="34.3" r="1.5"/></g>
      <path class="line worried" d="M37 27l10 -4"/>
      <ellipse class="cheek" cx="40" cy="48" rx="4.5" ry="3"/>
      <circle class="eye nostril" cx="21.5" cy="46" r="1.8"/>
      <path class="line happy" d="M21 54q7 2 11 -4"/>
      <ellipse class="mouth worried" cx="27" cy="53" rx="3" ry="2.8"/>
    </g>`,

  [BISHOP]: `<path class="body" d="M39 66Q39 75 29 83H71Q61 75 61 66Z"/>${base}
    <path class="body" d="M50 14C33 28 26 41 29 54C31 64 39 69 50 69C61 69 69 64 71 54C74 41 67 28 50 14Z"/>
    <circle class="trim" cx="50" cy="11" r="6"/>
    <path class="line slot" d="M61 25L53 35"/>${face(50, 48)}`,

  [ROOK]: `<path class="body" d="M27 82L31 42H69L73 82Z"/>${base}
    <path class="body" d="M22 18q0 -4 4 -4h7q4 0 4 4v5h7v-5q0 -4 4 -4h4q4 0 4 4v5h7v-5q0 -4 4 -4h7q4 0 4 4v20q0 7 -7 7H29q-7 0 -7 -7Z"/>
    ${face(50, 57)}`,

  [QUEEN]: `<path class="body" d="M27 48Q32 70 25 83H75Q68 70 73 48Z"/>${base}
    <path class="crown" d="M27 52L19 24L34 37L38 17L50 35L62 17L66 37L81 24L73 52Q50 58 27 52Z"/>
    <circle class="jewel" cx="19" cy="22" r="4.5"/><circle class="jewel" cx="38" cy="14" r="4.5"/><circle class="jewel" cx="62" cy="14" r="4.5"/><circle class="jewel" cx="81" cy="22" r="4.5"/>
    ${face(50, 65, { lashes: true })}`,

  [KING]: `<path class="body" d="M26 46Q31 70 24 83H76Q69 70 74 46Z"/>${base}
    <path class="crown" d="M46 4h8v6h6v8h-6v8h-8v-8h-6v-8h6Z"/>
    <path class="crown" d="M26 48L22 28Q36 24 50 29Q64 24 78 28L74 48Q50 54 26 48Z"/>
    <circle class="jewel" cx="50" cy="39" r="4"/>
    ${face(50, 61, { moustache: true })}`,
};

export function pieceSvg(piece) {
  const team = piece > 0 ? 'light' : 'dark';
  return `<svg class="piece ${team}" viewBox="0 0 100 100" aria-hidden="true">${PIECES[Math.abs(piece)]}</svg>`;
}

const INK = '#2b2a4c';
const wrap = (inner) => `<svg class="buddy-art" viewBox="0 0 100 100" aria-hidden="true"><g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${inner}</g></svg>`;
const eyes = (y, gap, r = 4.5) => [-1, 1].map((s) => `<circle cx="${50 + s * gap}" cy="${y}" r="${r}" fill="${INK}" stroke="none"/><circle cx="${50 + s * gap + 1.6}" cy="${y - 1.8}" r="1.7" fill="#fff" stroke="none"/>`).join('');
const cheeks = (y, gap) => [-1, 1].map((s) => `<ellipse cx="${50 + s * gap}" cy="${y}" rx="6" ry="4" fill="#ff8f8f" opacity=".75" stroke="none"/>`).join('');

export const BUDDIES = {
  chick: wrap(`<path d="M50 20C46 12 40 12 38 8M50 20C50 12 54 8 58 7" fill="none"/>
    <circle cx="50" cy="56" r="36" fill="#ffd94a"/><path d="M14 58q-8 8 -2 16q8 0 12 -6M86 58q8 8 2 16q-8 0 -12 -6" fill="#ffc21f"/>
    ${eyes(50, 15)}${cheeks(61, 24)}<path d="M41 57Q50 51 59 57L50 67Z" fill="#ff8a2b"/>`),
  bunny: wrap(`<path d="M34 40C20 22 22 4 31 4C41 4 45 22 44 38Z" fill="#fff"/><path d="M66 40C80 22 78 4 69 4C59 4 55 22 56 38Z" fill="#fff"/>
    <path d="M35 32C29 22 29 12 32 12C36 12 39 22 39 32ZM65 32C71 22 71 12 68 12C64 12 61 22 61 32Z" fill="#ffb3c7" stroke="none"/>
    <path d="M50 32C74 32 86 46 86 64C86 84 70 94 50 94C30 94 14 84 14 64C14 46 26 32 50 32Z" fill="#fff"/>
    ${eyes(58, 16)}${cheeks(70, 26)}<path d="M45 65h10l-5 5.5Z" fill="#ff7fa3"/><path d="M50 71q-1 6 -8 5M50 71q1 6 8 5" fill="none"/>
    <path d="M46 77h8v7q-4 2 -8 0Z" fill="#fff" stroke-width="2"/>`),
  fox: wrap(`<path d="M16 48L12 10L40 26ZM84 48L88 10L60 26Z" fill="#f47b2a"/><path d="M21 34L20 21L31 28ZM79 34L80 21L69 28Z" fill="${INK}" stroke="none"/>
    <path d="M50 22C74 22 90 38 90 54C80 74 64 92 50 92C36 92 20 74 10 54C10 38 26 22 50 22Z" fill="#f47b2a"/>
    <path d="M12 55C26 50 40 54 50 70C60 54 74 50 88 55C78 74 63 90 50 90C37 90 22 74 12 55Z" fill="#fff6e6" stroke="none"/>
    ${eyes(52, 18)}${cheeks(64, 27)}<ellipse cx="50" cy="73" rx="6" ry="4.5" fill="${INK}" stroke="none"/><path d="M42 81q8 5 16 0" fill="none"/>`),
  owl: wrap(`<path d="M18 14Q32 24 50 22Q68 24 82 14Q88 34 86 58C86 82 70 94 50 94C30 94 14 82 14 58Q12 34 18 14Z" fill="#8a63c9"/>
    <path d="M30 70Q50 60 70 70Q70 90 50 91Q30 90 30 70Z" fill="#d9c5f7" stroke="none"/><path d="M40 76q3 4 6 0M54 76q3 4 6 0M47 83q3 4 6 0" fill="none" stroke="#8a63c9"/>
    <circle cx="33" cy="47" r="17" fill="#fff"/><circle cx="67" cy="47" r="17" fill="#fff"/>
    ${eyes(48, 16, 7)}<path d="M44 56h12l-6 10Z" fill="#ffb52e"/><path d="M16 60q-6 14 4 22M84 60q6 14 -4 22" fill="none"/>`),
};

export const friendArt = () => `<span class="friend-art">${pieceSvg(PAWN)}${pieceSvg(-PAWN)}</span>`;

const icon = (d) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const ICONS = {
  home: icon('<path d="M4 11.5 12 4l8 7.5M6.5 10v9.5h11V10M10 19.5v-5h4v5"/>'),
  undo: icon('<path d="M9 5 4 10l5 5M4.5 10H14a5.5 5.5 0 0 1 0 11h-3"/>'),
  hint: icon('<path d="M9 17.5h6M10 21h4M12 3a6.5 6.5 0 0 0-3.800 11.800c.6.5.8 1.200.8 2.700h6c0-1.5.2-2.200.8-2.700A6.5 6.5 0 0 0 12 3Z"/>'),
  again: icon('<path d="M19.5 12a7.5 7.5 0 1 1-2.300-5.400M19.5 3.5v4.5H15"/>'),
  settings: icon('<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>'),
  close: icon('<path d="M6 6l12 12M18 6 6 18"/>'),
};

// Wide strips that sit at the bottom of the page. They stretch, so shapes stay simple.
export const SCENES = {
  garden: `<svg viewBox="0 0 1200 300" preserveAspectRatio="none"><path fill="#8fd46a" d="M0 150C200 40 380 60 600 140S1010 210 1200 90V300H0Z"/><path fill="#63b94a" d="M0 220C260 120 430 230 700 200S1060 130 1200 210V300H0Z"/></svg>`,
  ocean: `<svg viewBox="0 0 1200 300" preserveAspectRatio="none"><path fill="#2c8fc4" d="M0 110q75 -50 150 0t150 0t150 0t150 0t150 0t150 0t150 0t150 0V300H0Z"/><path fill="#1f75ab" d="M0 185q100 -50 200 0t200 0t200 0t200 0t200 0t200 0V300H0Z"/><path fill="#ffe0a0" d="M0 270Q300 230 600 262T1200 250V300H0Z"/></svg>`,
  candy: `<svg viewBox="0 0 1200 300" preserveAspectRatio="none"><path fill="#ff9cc0" d="M0 130a150 110 0 0 1 300 0a150 110 0 0 1 300 0a150 110 0 0 1 300 0a150 110 0 0 1 300 0V300H0Z"/><path fill="#f2709f" d="M0 210h60v30a20 20 0 0 0 40 0v-30h200v55a22 22 0 0 0 44 0v-55h220v20a20 20 0 0 0 40 0v-20h190v50a22 22 0 0 0 44 0v-50h170v30a20 20 0 0 0 40 0v-30h152V300H0Z"/></svg>`,
};

