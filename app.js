/* ============================================================
   Викторина: Математика · Информатика · Физика
   Классы 5–11 · 3 уровня сложности · вопросы генерируются на ходу
   ============================================================ */

const ROUND_SIZE = 10;

/* URL веб-приложения Google Apps Script для записи результатов в Таблицу.
   Если оставить пустым — викторина работает без отправки данных. */
const SHEET_URL = 'https://script.google.com/macros/s/AKfycbyMAL5NkxLxPAeEnyDDsFMvcMCzFFQqZg3gUEUMQiGHDU044IIlyjEpbKUP0DHsWsgEwg/exec';

const GRADES = [5, 6, 7, 8, 9, 10, 11];
const DIFFICULTIES = [
  { id: 1, label: 'Лёгкий' },
  { id: 2, label: 'Средний' },
  { id: 3, label: 'Сложный' },
];
const SUBJECTS = {
  math: { label: 'Математика', color: '#f59e42' },
  cs:   { label: 'Информатика', color: '#4ecdc4' },
  phys: { label: 'Физика', color: '#a78bfa' },
};
const SUBJECT_OPTIONS = [
  { id: 'math', label: 'Математика' },
  { id: 'cs', label: 'Информатика' },
  { id: 'phys', label: 'Физика' },
  { id: 'mix', label: 'Микс предметов', mix: true },
];

/* ---------- Случайные числа и утилиты ---------- */
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
function shuffled(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function gcd(a, b) { while (b) { const t = a % b; a = b; b = t; } return Math.abs(a); }
function fs(n, d) { const g = gcd(n, d) || 1; return d / g === 1 ? String(n / g) : `${n / g}/${d / g}`; }
function poly(b, c) {
  const bs = b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`;
  const cs = c >= 0 ? `+ ${c}` : `− ${Math.abs(c)}`;
  return `x² ${bs}x ${cs} = 0`;
}
const tidy = x => (typeof x === 'number' && !Number.isInteger(x)) ? Number(x.toFixed(2)) : x;

function makeChoices(correct, wrongs) {
  const c = String(tidy(correct));
  const seen = new Set([c]);
  const ws = [];
  for (const w of wrongs) {
    const s = String(tidy(w));
    if (!seen.has(s)) { seen.add(s); ws.push(s); }
  }
  const base = Number(c) || 0;
  let delta = 1;
  while (ws.length < 3 && delta < 60) {
    let candidate = base + (delta % 2 ? delta : -delta);
    if (base >= 0 && candidate < 0) candidate = base + delta;
    const s = String(tidy(candidate));
    if (!seen.has(s)) { seen.add(s); ws.push(s); }
    delta++;
  }
  const opts = shuffled([c, ...ws.slice(0, 3)]);
  return { answers: opts, correct: opts.indexOf(c) };
}
function numWrongs(v, k) {
  const steps = k === 1 ? [1, 2, 3, 4] : k === 2 ? [2, 5, 10, 6] : [3, 7, 11, 13, 17];
  const chosen = shuffled(steps).slice(0, 3);
  const base = Number(v);
  return chosen.map(s => {
    if (Math.random() < 0.5) return base + s;
    const room = Math.floor(base * 0.8);
    return base - (room > 0 ? Math.min(s, room) : s);
  });
}

/* ============================================================
   Визуализации
   ============================================================ */
const svg = inner => `<svg class="viz-svg" viewBox="0 0 280 190" role="img">${inner}</svg>`;
const VISUALS = {
  numberline: () => svg(`
    <line x1="20" y1="100" x2="260" y2="100" stroke="var(--math)" stroke-width="2" opacity=".6"/>
    ${Array.from({ length: 9 }, (_, i) => `<line x1="${20 + i * 30}" y1="93" x2="${20 + i * 30}" y2="107" stroke="var(--math)" opacity=".5"/>`).join('')}
    <circle cx="20" cy="100" r="6" fill="var(--math)" class="viz-dot-move" style="transform-origin:20px 100px"/>
    <text x="140" y="58" text-anchor="middle" class="viz-big viz-pulse" fill="var(--math)">?</text>
    <text x="140" y="145" text-anchor="middle" class="viz-small">вычислите</text>`),

  fraction: () => svg(`
    <rect x="40" y="52" width="200" height="28" rx="4" fill="rgba(245,158,66,.12)" stroke="var(--math)"/>
    <rect x="40" y="100" width="200" height="28" rx="4" fill="rgba(245,158,66,.12)" stroke="var(--math)"/>
    ${[1, 2, 3].map(i => `<line x1="${40 + i * 50}" y1="52" x2="${40 + i * 50}" y2="80" stroke="var(--math)" opacity=".5"/>
      <line x1="${40 + i * 50}" y1="100" x2="${40 + i * 50}" y2="128" stroke="var(--math)" opacity=".5"/>`).join('')}
    <text x="140" y="165" text-anchor="middle" class="viz-big viz-pulse" fill="var(--math)">?</text>`),

  percent: () => svg(`
    <circle cx="140" cy="95" r="55" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="12"/>
    <circle cx="140" cy="95" r="55" fill="none" stroke="var(--math)" stroke-width="12" stroke-linecap="round"
      stroke-dasharray="125 345.6" transform="rotate(-90 140 95)" class="viz-spin-slow" style="transform-origin:140px 95px"/>
    <text x="140" y="103" text-anchor="middle" class="viz-big viz-pulse" fill="var(--math)">%</text>`),

  balance: () => svg(`
    <line x1="140" y1="40" x2="140" y2="155" stroke="var(--math)" stroke-width="3"/>
    <line x1="55" y1="60" x2="225" y2="60" stroke="var(--math)" stroke-width="3" class="viz-tilt" style="transform-origin:140px 60px"/>
    <line x1="55" y1="60" x2="55" y2="110" stroke="var(--math)" opacity=".6"/>
    <line x1="225" y1="60" x2="225" y2="110" stroke="var(--math)" opacity=".6"/>
    <rect x="30" y="110" width="50" height="24" rx="5" fill="rgba(245,158,66,.25)" stroke="var(--math)"/>
    <rect x="200" y="110" width="50" height="24" rx="5" fill="rgba(245,158,66,.25)" stroke="var(--math)"/>
    <text x="140" y="182" text-anchor="middle" class="viz-mono" fill="var(--math)">x = ?</text>`),

  parabola: () => svg(`
    <path d="M 40 165 Q 140 -10 240 165" fill="none" stroke="var(--math)" stroke-width="2.5"/>
    <line x1="140" y1="30" x2="140" y2="165" stroke="var(--math)" stroke-dasharray="4 5" opacity=".5"/>
    <circle cx="140" cy="48" r="6" fill="var(--math)" class="viz-pulse"/>
    <text x="140" y="185" text-anchor="middle" class="viz-mono" fill="var(--math)">?</text>`),

  triangle: () => svg(`
    <polygon points="40,150 240,150 140,35" fill="rgba(245,158,66,.08)" stroke="var(--math)"
      stroke-width="2.5" stroke-linejoin="round"/>
    <text x="140" y="108" text-anchor="middle" class="viz-big viz-pulse" fill="var(--math)">?</text>`),

  pythagoras: () => svg(`
    <polygon points="60,150 170,150 60,40" fill="rgba(245,158,66,.08)" stroke="var(--math)"
      stroke-width="2.5" stroke-linejoin="round"/>
    <rect x="60" y="150" width="110" height="22" fill="rgba(245,158,66,.15)" stroke="var(--math)" class="viz-pulse"/>
    <rect x="38" y="40" width="22" height="110" fill="rgba(245,158,66,.15)" stroke="var(--math)"
      class="viz-pulse" style="animation-delay:.3s"/>
    <text x="148" y="100" text-anchor="middle" class="viz-big" fill="var(--math)">?</text>`),

  byte: () => svg(`
    <rect x="70" y="50" width="140" height="90" rx="10" fill="rgba(78,205,196,.08)" stroke="var(--cs)" stroke-width="2"/>
    <text x="140" y="105" text-anchor="middle" class="viz-big viz-pulse" fill="var(--cs)">?</text>
    <text x="140" y="180" text-anchor="middle" class="viz-mono" fill="var(--cs)">1 байт = ?</text>`),

  binary: () => `<div class="viz-bits">${['?', '?', '?', '?'].map((b, i) =>
    `<span class="viz-bit" style="animation-delay:${i * 0.12}s">${b}</span>`).join('')}</div>
    <div class="viz-mono viz-pulse" style="color:var(--cs)">двоичная система · ?</div>`,

  logic: () => svg(`
    <text x="50" y="70" class="viz-small" fill="var(--cs)">A</text>
    <text x="50" y="130" class="viz-small" fill="var(--cs)">B</text>
    <rect x="85" y="58" width="105" height="72" rx="10" fill="rgba(78,205,196,.1)" stroke="var(--cs)"/>
    <text x="137" y="103" text-anchor="middle" class="viz-big viz-pulse" fill="var(--cs)">?</text>
    <line x1="65" y1="70" x2="85" y2="70" stroke="var(--cs)" stroke-width="2" class="viz-current" stroke-dasharray="4 4"/>
    <line x1="65" y1="130" x2="85" y2="120" stroke="var(--cs)" stroke-width="2" class="viz-current" stroke-dasharray="4 4"/>
    <line x1="190" y1="95" x2="245" y2="95" stroke="var(--cs)" stroke-width="2" class="viz-current" stroke-dasharray="4 4"/>
    <text x="252" y="100" class="viz-small" fill="var(--cs)">Y</text>
    <text x="140" y="175" text-anchor="middle" class="viz-small">?</text>`),

  code: () => svg(`
    <rect x="28" y="35" width="224" height="120" rx="10" fill="rgba(78,205,196,.06)" stroke="var(--cs)" opacity=".6"/>
    <text x="45" y="72" class="viz-code-line">··· ··· ···</text>
    <text x="60" y="100" class="viz-code-line">··· ···</text>
    <text x="45" y="132" class="viz-code-line viz-pulse">?</text>`),

  database: () => svg(`
    <ellipse cx="140" cy="50" rx="82" ry="18" fill="rgba(78,205,196,.15)" stroke="var(--cs)"/>
    <path d="M58 50 L58 130 A82 18 0 0 0 222 130 L222 50" fill="none" stroke="var(--cs)"/>
    <path d="M58 90 A82 18 0 0 0 222 90" fill="none" stroke="var(--cs)" opacity=".6"/>
    ${[93, 116].map(y => `<line x1="58" y1="${y}" x2="222" y2="${y}" stroke="var(--cs)" opacity=".35"/>`).join('')}
    ${[100, 140, 180].map(x => `<line x1="${x}" y1="90" x2="${x}" y2="142" stroke="var(--cs)" opacity=".35"/>`).join('')}
    <text x="140" y="180" text-anchor="middle" class="viz-mono viz-pulse" fill="var(--cs)">?</text>`),

  speed: () => svg(`
    <line x1="25" y1="130" x2="255" y2="130" stroke="var(--phys)" stroke-width="2" opacity=".6"/>
    ${Array.from({ length: 6 }, (_, i) => `<line x1="${25 + i * 46}" y1="123" x2="${25 + i * 46}" y2="137" stroke="var(--phys)" opacity=".5"/>`).join('')}
    <rect x="30" y="100" width="34" height="24" rx="5" fill="rgba(167,139,250,.3)" stroke="var(--phys)"
      class="viz-dot-move" style="transform-origin:30px 100px"/>
    <text x="140" y="70" text-anchor="middle" class="viz-big viz-pulse" fill="var(--phys)">?</text>`),

  density: () => svg(`
    <rect x="70" y="45" width="140" height="115" rx="6" fill="rgba(78,205,196,.06)" stroke="var(--cs)"/>
    <rect x="71" y="96" width="138" height="63" fill="rgba(78,205,196,.15)"/>
    <rect x="110" y="68" width="60" height="46" rx="4" fill="rgba(245,158,66,.35)" stroke="var(--math)" class="viz-float"/>
    <text x="140" y="182" text-anchor="middle" class="viz-mono viz-pulse" fill="var(--cs)">?</text>`),

  force: () => svg(`
    <line x1="40" y1="150" x2="250" y2="150" stroke="var(--phys)" stroke-width="2" opacity=".5"/>
    <g class="viz-block"><rect x="100" y="100" width="55" height="50" rx="6" fill="rgba(167,139,250,.25)"
      stroke="var(--phys)" stroke-width="2"/><text x="127" y="131" text-anchor="middle" class="viz-small" fill="var(--phys)">m</text></g>
    <line x1="155" y1="125" x2="225" y2="125" stroke="var(--phys)" stroke-width="3" class="viz-pulse"/>
    <polygon points="225,118 238,125 225,132" fill="var(--phys)" class="viz-pulse"/>
    <text x="140" y="50" text-anchor="middle" class="viz-big viz-pulse" fill="var(--phys)">?</text>`),

  energy: () => svg(`
    <line x1="40" y1="155" x2="240" y2="155" stroke="var(--phys)" stroke-width="2" opacity=".5"/>
    <line x1="140" y1="50" x2="140" y2="145" stroke="var(--phys)" stroke-dasharray="4 5" opacity=".5"/>
    <circle cx="140" cy="50" r="12" fill="var(--phys)" class="viz-ball"/>
    <text x="140" y="182" text-anchor="middle" class="viz-mono viz-pulse" fill="var(--phys)">?</text>`),

  circuit: () => svg(`
    <rect x="45" y="65" width="190" height="70" rx="6" fill="none" stroke="var(--phys)" stroke-width="2"/>
    <line x1="90" y1="65" x2="90" y2="135" stroke="var(--phys)" stroke-width="4"/>
    <line x1="100" y1="65" x2="100" y2="135" stroke="var(--phys)" stroke-width="4"/>
    <rect x="155" y="82" width="30" height="36" fill="rgba(167,139,250,.25)" stroke="var(--phys)"/>
    <circle cx="140" cy="65" r="5" fill="#fff" class="viz-pulse"/>
    <text x="140" y="180" text-anchor="middle" class="viz-mono viz-pulse" fill="var(--phys)">?</text>`),

  light: () => svg(`
    <line x1="30" y1="95" x2="250" y2="95" stroke="var(--phys)" stroke-width="2" stroke-dasharray="6 8" opacity=".6"/>
    <circle cx="30" cy="95" r="10" fill="var(--phys)" opacity=".3" class="viz-pulse"/>
    <circle cx="30" cy="95" r="5" fill="var(--phys)"/>
    <circle cx="30" cy="95" r="6" fill="#fff" class="viz-photon"/>
    <text x="140" y="65" text-anchor="middle" class="viz-big viz-pulse" fill="var(--phys)">?</text>`),
};

/* ============================================================
   Генераторы вопросов по предметам и классам
   Каждый gen(k) возвращает заготовку вопроса
   ============================================================ */
const TOPICS = {
  math: [
    { id: 'arith', min: 5, max: 6, gen(k) {
      let correct, text;
      if (k === 1) { const a = ri(12, 89), b = ri(11, 60); correct = a + b; text = `Сложите: ${a} + ${b}`; }
      else if (k === 2) { const a = ri(3, 12), b = ri(3, 12), c = ri(5, 40); correct = a * b + c; text = `Вычислите: ${a} · ${b} + ${c}`; }
      else { const a = ri(3, 9), b = ri(3, 9), c = ri(12, 40), d = ri(3, 25); correct = (a + b) * c - d; text = `Вычислите: (${a} + ${b}) · ${c} − ${d}`; }
      return { text, correct, wrongs: numWrongs(correct, k), visual: 'numberline', vdata: {},
        caption: 'Порядок действий', explain: 'Сначала скобки и умножение, затем сложение и вычитание.' };
    }},
    { id: 'frac', min: 5, max: 7, gen(k) {
      let correct, text, num, den;
      if (k === 1) {
        const b = pick([2, 3, 4, 5, 6, 8]), a = ri(1, b - 1), c = ri(1, b - 1);
        correct = fs(a + c, b); text = `Вычислите: ${a}/${b} + ${c}/${b}`; num = a + c; den = b;
      } else if (k === 2) {
        const b1 = pick([2, 3, 4, 5]), b2 = pick([2, 3, 4, 5]), a1 = ri(1, b1 - 1), a2 = ri(1, b2 - 1);
        correct = fs(a1 * b2 + a2 * b1, b1 * b2); text = `Вычислите: ${a1}/${b1} + ${a2}/${b2}`; num = a1 * b2 + a2 * b1; den = b1 * b2;
      } else {
        const b1 = pick([2, 3, 4]), b2 = pick([3, 4, 5]), a1 = ri(1, b1 - 1), a2 = ri(1, b2 - 1);
        correct = fs(a1 * a2, b1 * b2); text = `Вычислите: ${a1}/${b1} · ${a2}/${b2}`; num = a1 * a2; den = b1 * b2;
      }
      return { text, correct, wrongs: [fs(num + 1, den), fs(num - 1, den), fs(num + 2, den)],
        visual: 'fraction', vdata: {}, caption: 'Дроби', explain: 'Приведите дроби к общему знаменателю и сократите.' };
    }},
    { id: 'percent', min: 6, max: 9, gen(k) {
      let correct, text, p;
      if (k === 1) { p = pick([10, 20, 25, 50]); const n = ri(10, 40) * 10; correct = n * p / 100; text = `Найдите ${p}% от ${n}`; }
      else if (k === 2) { p = pick([10, 20, 25, 50]); const n = ri(4, 20) * 10; correct = n + n * p / 100; text = `Число ${n} увеличили на ${p}%. Чему оно равно?`; }
      else { const a = ri(3, 60), b = ri(a + 1, 120); correct = Math.round(a / b * 100); p = correct; text = `Какой процент от ${b} составляет ${a}? (округлить до целого)`; }
      return { text, correct, wrongs: numWrongs(correct, k), visual: 'percent', vdata: {},
        caption: 'Проценты', explain: 'p% от числа — это число · p / 100.' };
    }},
    { id: 'equation', min: 7, max: 9, gen(k) {
      let correct, text;
      if (k === 1) { const a = ri(2, 9), x = ri(1, 12), b = ri(1, 20); correct = x; text = `Решите уравнение: ${a}x + ${b} = ${a * x + b}`; }
      else if (k === 2) { const a = ri(2, 6), b = ri(1, 10), x = ri(1, 9); correct = x; text = `Решите уравнение: ${a}(x + ${b}) = ${a * (x + b)}`; }
      else { const a = ri(3, 9), c = ri(1, a - 1), x = ri(2, 8), b = ri(1, 15), d = b + (a - c) * x; correct = x; text = `Решите уравнение: ${a}x + ${b} = ${c}x + ${d}`; }
      return { text, correct, wrongs: numWrongs(correct, k), visual: 'balance', vdata: {},
        caption: 'Линейные уравнения', explain: 'Соберите члены с x слева, остальные — справа.' };
    }},
    { id: 'geometry', min: 7, max: 9, gen(k, grade) {
      const triples = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [7, 24, 25], [9, 12, 15]];
      let correct, text, vdata, visual;
      if (grade === 7 || k === 2) {
        const b = ri(2, 20) * 2, h = ri(2, 20); correct = b * h / 2; visual = 'triangle';
        text = `Основание треугольника ${b}, высота ${h}. Найдите площадь.`; vdata = {};
      } else if (k === 1) {
        const [a, b, c] = pick(triples); correct = c; visual = 'pythagoras';
        text = `Катеты прямоугольного треугольника ${a} и ${b}. Найдите гипотенузу.`;
        vdata = {};
      } else {
        const a = ri(20, 80), b = ri(20, 80); correct = 180 - a - b; visual = 'triangle';
        text = `Два угла треугольника ${a}° и ${b}°. Найдите третий угол.`; vdata = {};
      }
      return { text, correct, wrongs: numWrongs(correct, k), visual, vdata,
        caption: 'Геометрия', explain: 'Сумма углов треугольника 180°, площадь = ½ · основание · высота.' };
    }},
    { id: 'quad', min: 8, max: 11, gen(k) {
      const r1 = ri(-8, 8), r2 = ri(-8, 8), b = -(r1 + r2), c = r1 * r2;
      let correct, text;
      if (k === 1) { correct = r1 + r2; text = `Сумма корней уравнения ${poly(b, c)} равна…`; }
      else if (k === 2) { correct = b * b - 4 * c; text = `Найдите дискриминант уравнения ${poly(b, c)}`; }
      else { correct = c; text = `Произведение корней уравнения ${poly(b, c)} равно…`; }
      return { text, correct, wrongs: numWrongs(correct, k), visual: 'parabola', vdata: {},
        caption: 'Квадратные уравнения', explain: 'По теореме Виета: сумма корней = −b, произведение = c.' };
    }},
    { id: 'func', min: 10, max: 11, gen(k) {
      let correct, text, wrongs;
      if (k === 1) { correct = 3; text = 'Чему равно log₂(8)?'; wrongs = numWrongs(correct, k); }
      else if (k === 2) { const n = ri(2, 10); correct = n; text = `Чему равно log₂(2^${n})?`; wrongs = numWrongs(correct, k); }
      else {
        const pairs = [['sin', 30, '1/2'], ['cos', 60, '1/2'], ['sin', 90, '1'], ['cos', 0, '1'], ['tg', 45, '1']];
        const [f, a, val] = pick(pairs); correct = val; text = `Чему равно ${f}(${a}°)?`;
        wrongs = ['0', '√2/2', '√3/2', '−1'].filter(w => w !== correct);
      }
      return { text, correct, wrongs, visual: 'parabola', vdata: {},
        caption: 'Функции', explain: 'Используйте таблицу значений и правила дифференцирования.' };
    }},
  ],

  cs: [
    { id: 'bits', min: 7, max: 7, gen(k) {
      let correct, text;
      if (k === 1) { correct = 8; text = 'Сколько бит в одном байте?'; }
      else if (k === 2) { const n = ri(2, 16); correct = n * 1024; text = `Сколько байт в ${n} КБ (1 КБ = 1024 байт)?`; }
      else { const n = ri(3, 10); correct = 2 ** n; text = `Сколько различных значений кодируют ${n} бит?`; }
      return { text, correct, wrongs: numWrongs(correct, k).map(Math.abs), visual: 'byte', vdata: {},
        caption: 'Биты и байты', explain: '1 байт = 8 бит; n бит дают 2ⁿ комбинаций.' };
    }},
    { id: 'binary', min: 7, max: 10, gen(k) {
      let correct, text, bits;
      if (k === 1) { const n = ri(1, 15); bits = n.toString(2).padStart(4, '0'); correct = n; text = `Чему равно двоичное число ${bits}?`; }
      else if (k === 2) { const n = ri(1, 31); bits = n.toString(2); correct = bits; text = `Запишите число ${n} в двоичной системе.`; }
      else { const n = ri(16, 255); bits = n.toString(2).padStart(8, '0'); correct = n; text = `Чему равно двоичное число ${bits}?`; }
      const base = parseInt(bits, 2);
      const wrongs = numWrongs(base, k).map(v => k === 2 ? Math.max(0, v).toString(2) : String(Math.max(0, v)));
      return { text, correct, wrongs, visual: 'binary', vdata: {},
        caption: 'Двоичная система', explain: 'Разряды двоичного числа — степени двойки.' };
    }},
    { id: 'logic', min: 7, max: 9, gen(k) {
      let correct, text, wrongs;
      if (k === 1) {
        const A = pick([true, false]), B = pick([true, false]);
        correct = A && B ? 'Истина' : 'Ложь';
        text = `A = ${A ? 'Истина' : 'Ложь'}, B = ${B ? 'Истина' : 'Ложь'}. Чему равно A И B?`;
      } else if (k === 2) {
        const A = pick([true, false]), B = pick([true, false]), C = pick([true, false]);
        correct = (A || B) && !C ? 'Истина' : 'Ложь';
        text = `A=${A ? 1 : 0}, B=${B ? 1 : 0}, C=${C ? 1 : 0}. Чему равно (A ИЛИ B) И НЕ C?`;
      } else {
        const n = ri(2, 5); correct = 2 ** n; text = `Сколько строк в таблице истинности для ${n} переменных?`;
      }
      wrongs = (correct === 'Истина' || correct === 'Ложь')
        ? [correct === 'Истина' ? 'Ложь' : 'Истина', '0', '1']
        : numWrongs(correct, k).map(String);
      return { text, correct, wrongs, visual: 'logic', vdata: {},
        caption: 'Логика', explain: 'И — конъюнкция, ИЛИ — дизъюнкция, НЕ — отрицание.' };
    }},
    { id: 'algo', min: 7, max: 10, gen(k) {
      let correct, text;
      if (k === 1) { const n = ri(5, 30); correct = n; text = `Сколько раз выполнится цикл for i = 1..${n}?`; }
      else if (k === 2) {
        const a = ri(1, 3), limit = ri(50, 500); let x = a, steps = 0;
        while (x < limit) { x *= 2; steps++; }
        correct = steps; text = `x = ${a}. Пока x < ${limit}: x *= 2. Сколько итераций?`;
      } else { const n = 2 ** ri(4, 10); correct = Math.log2(n); text = `Бинарный поиск в массиве из ${n} элементов. Сколько сравнений?`; }
      return { text, correct, wrongs: numWrongs(correct, k), visual: 'code', vdata: {},
        caption: 'Алгоритмы', explain: 'Цикл повторяется, пока выполняется его условие.' };
    }},
    { id: 'db', min: 9, max: 11, gen(k) {
      const data = [
        ['SELECT', 'Какой оператор SQL извлекает данные?', ['INSERT', 'UPDATE', 'DELETE']],
        ['Первичный ключ', 'Как называется поле, однозначно определяющее запись?', ['Внешний ключ', 'Индекс', 'Столбец']],
        ['COUNT(*)', 'Как подсчитать количество строк в таблице?', ['SUM(*)', 'AVG(*)', 'MAX(*)']],
      ][k - 1];
      return { text: data[1], correct: data[0], wrongs: data[2], visual: 'database', vdata: {},
        caption: 'Базы данных', explain: 'SQL — язык запросов к реляционным базам данных.' };
    }},
    { id: 'complexity', min: 10, max: 11, gen(k) {
      const data = [
        ['O(n)', 'Какая сложность у линейного поиска?'],
        ['O(log n)', 'Какая сложность у бинарного поиска?'],
        ['O(n²)', 'Какая сложность у сортировки пузырьком?'],
      ][k - 1];
      return { text: data[1], correct: data[0],
        wrongs: ['O(1)', 'O(n)', 'O(log n)', 'O(n²)', 'O(n!)'].filter(w => w !== data[0]),
        visual: 'code', vdata: {}, caption: 'Сложность алгоритмов', explain: 'O оценивает рост времени от размера входа.' };
    }},
  ],

  phys: [
    { id: 'speed', min: 7, max: 10, gen(k) {
      let correct, text;
      if (k === 1) { const v = ri(10, 80), t = ri(2, 9); correct = v * t; text = `Скорость ${v} км/ч, время ${t} ч. Найдите путь.`; }
      else if (k === 2) { const s = ri(10, 90) * 10, t = ri(2, 10); correct = s / t; text = `Путь ${s} км за ${t} ч. Найдите скорость.`; }
      else { const v1 = ri(20, 60), v2 = ri(40, 90); correct = 2 * v1 * v2 / (v1 + v2); text = `Полпути со скоростью ${v1} км/ч, полпути — ${v2} км/ч. Средняя скорость?`; }
      return { text, correct, wrongs: numWrongs(correct, k), visual: 'speed', vdata: {},
        caption: 'Кинематика', explain: 's = v · t; при равных отрезках скорость — среднее гармоническое.' };
    }},
    { id: 'density', min: 7, max: 8, gen(k) {
      let correct, text;
      if (k === 1) { const m = ri(2, 20) * 10, V = ri(2, 10); correct = m / V; text = `Масса ${m} г, объём ${V} см³. Плотность (г/см³)?`; }
      else if (k === 2) { const m = ri(1, 9) * 100, V = ri(2, 20); correct = m / V; text = `Масса ${m} г, объём ${V} см³. Плотность?`; }
      else { const rho = pick([0.5, 0.8, 1, 2.7, 7.8, 13.6]), V = ri(2, 20); correct = rho * V; text = `Плотность ${rho} г/см³, объём ${V} см³. Найдите массу.`; }
      return { text, correct, wrongs: numWrongs(correct, k), visual: 'density', vdata: {},
        caption: 'Плотность', explain: 'ρ = m / V.' };
    }},
    { id: 'force', min: 7, max: 10, gen(k, grade) {
      let correct, text;
      const note = grade >= 9 ? ' Трением пренебречь.' : '';
      if (k === 1) { const m = ri(2, 20), a = ri(2, 10); correct = m * a; text = `Масса ${m} кг, ускорение ${a} м/с². Найдите силу.${note}`; }
      else if (k === 2) { const F = ri(10, 200), m = ri(2, 20); correct = F / m; text = `Сила ${F} Н, масса ${m} кг. Найдите ускорение.${note}`; }
      else { const m = ri(2, 10), g = 10; correct = m * g; text = `Масса ${m} кг свободно падает. Сила тяжести (g = 10)?`; }
      return { text, correct, wrongs: numWrongs(correct, k), visual: 'force', vdata: {},
        caption: 'Динамика', explain: 'Второй закон Ньютона: F = m · a.' };
    }},
    { id: 'energy', min: 9, max: 11, gen(k) {
      let correct, text;
      if (k === 1) { const m = ri(1, 10), v = ri(2, 10); correct = m * v * v / 2; text = `Масса ${m} кг, скорость ${v} м/с. Кинетическая энергия (Дж)?`; }
      else if (k === 2) { const m = ri(1, 20), h = ri(2, 20), g = 10; correct = m * g * h; text = `Масса ${m} кг поднята на ${h} м. Потенциальная энергия (g = 10)?`; }
      else { const h = ri(2, 20), g = 10; correct = Math.round(Math.sqrt(2 * g * h)); text = `Скорость падения с высоты ${h} м (g = 10, без сопротивления)? Ответ — целое число.`; }
      return { text, correct, wrongs: numWrongs(correct, k), visual: 'energy', vdata: {},
        caption: 'Энергия', explain: 'Eₖ = mv²/2, Eₚ = mgh.' };
    }},
    { id: 'electric', min: 9, max: 11, gen(k) {
      let correct, text;
      if (k === 1) { const U = ri(2, 24) * 2, R = ri(2, 12); correct = U / R; text = `Напряжение ${U} В, сопротивление ${R} Ом. Ток?`; }
      else if (k === 2) { const U = ri(2, 24) * 2, I = ri(1, 6); correct = U * I; text = `Напряжение ${U} В, ток ${I} А. Мощность?`; }
      else { const R1 = ri(2, 20); let R2 = ri(2, 20); if (R2 === R1) R2 = R1 === 20 ? 19 : R1 + 1; correct = R1 + R2; text = `Резисторы ${R1} и ${R2} Ом последовательно. Общее сопротивление?`; }
      return { text, correct, wrongs: numWrongs(correct, k), visual: 'circuit', vdata: {},
        caption: 'Электричество', explain: 'Закон Ома: I = U/R; мощность P = U·I.' };
    }},
    { id: 'optics', min: 10, max: 11, gen(k) {
      let correct, text, wrongs;
      if (k === 1) { correct = '3·10⁸ м/с'; text = 'Скорость света в вакууме?'; wrongs = ['3·10⁵ м/с', '3·10¹⁰ м/с', '300 м/с']; }
      else if (k === 2) {
        const nu = pick([3, 5, 6, 10]); correct = `${30 / nu}·10⁻⁷ м`;
        text = `Частота света ${nu}·10¹⁴ Гц. Найдите длину волны.`;
        wrongs = ['3·10⁻⁷ м', '6·10⁻⁷ м', '1·10⁻⁶ м', '2·10⁻⁷ м', '5·10⁻⁷ м'].filter(w => w !== correct);
      } else { correct = 1.5; text = 'Скорость света в среде 2·10⁸ м/с. Показатель преломления?'; wrongs = [1.2, 2, 3].map(String); }
      return { text, correct, wrongs, visual: 'light', vdata: {}, caption: 'Оптика', explain: 'λ = c/ν; показатель преломления n = c/v.' };
    }},
  ],
};

/* ---------- Дополнительные темы по рабочим программам ---------- */
const EXTRA_TOPICS = {
  math: [
    { id: 'geom_basic', min: 5, max: 5, gen(k) {
      if (k === 1) return { text: 'Чему равен прямой угол?', correct: '90°', wrongs: ['45°', '180°', '360°'],
        visual: 'triangle', vdata: {}, caption: 'Углы', explain: 'Прямой угол равен 90°.' };
      if (k === 2) { const a = ri(2, 12), b = ri(2, 12); return { text: `Периметр прямоугольника со сторонами ${a} и ${b} см?`, correct: 2 * (a + b), wrongs: numWrongs(2 * (a + b), k), visual: 'numberline', vdata: {}, caption: 'Периметр', explain: 'P = 2(a + b).' }; }
      const n = ri(3, 12); return { text: `Периметр квадрата со стороной ${n} см?`, correct: 4 * n, wrongs: numWrongs(4 * n, k), visual: 'numberline', vdata: {}, caption: 'Периметр', explain: 'P = 4a.' };
    }},
    { id: 'fraction_notion', min: 5, max: 5, gen(k) {
      const b = ri(5, 12), a = ri(1, b - 1);
      if (k === 1) return { text: `Дробь ${a}/${b} — какая?`, correct: 'правильная', wrongs: ['неправильная', 'целая', 'смешанная'], visual: 'fraction', vdata: {}, caption: 'Дроби', explain: 'У правильной дроби числитель меньше знаменателя.' };
      if (k === 2) return { text: `Сколько ${b}-х долей в дроби ${a}/${b}?`, correct: a, wrongs: numWrongs(a, k).map(Math.abs), visual: 'fraction', vdata: {}, caption: 'Дроби', explain: 'Знаменатель показывает число долей.' };
      const c = ri(a + 1, b - 1) || (a + 1 <= b - 1 ? a + 1 : b);
      return { text: `Какая дробь больше: ${a}/${b} или ${c}/${b}?`, correct: `${c}/${b}`, wrongs: [`${a}/${b}`, `${b}/${a}`, 'равны'], visual: 'fraction', vdata: {}, caption: 'Дроби', explain: 'При равных знаменателях больше дробь с большим числителем.' };
    }},
    { id: 'proportion', min: 6, max: 6, gen(k) {
      const d = ri(2, 9), q = ri(2, 9);
      if (k === 1) return { text: `Решите пропорцию: x/${d} = ${q}`, correct: d * q, wrongs: numWrongs(d * q, k), visual: 'balance', vdata: {}, caption: 'Пропорции', explain: 'x = d · q.' };
      if (k === 2) { const a = ri(2, 9), b = ri(2, 9); return { text: `Найдите отношение ${a * b} к ${b}`, correct: a, wrongs: numWrongs(a, k), visual: 'balance', vdata: {}, caption: 'Отношения', explain: 'Разделите одно число на другое.' }; }
      const a = ri(2, 9), m = ri(2, 6), c = ri(2, 6); return { text: `Решите пропорцию: ${a}/${c} = x/${c * m}`, correct: a * m, wrongs: numWrongs(a * m, k), visual: 'balance', vdata: {}, caption: 'Пропорции', explain: 'Крайние члены пропорции равны произведению средних.' };
    }},
    { id: 'rational', min: 7, max: 7, gen(k) {
      const a = ri(5, 20), b = ri(2, 15), c = ri(2, 9);
      if (k === 1) return { text: `Вычислите: −${a} + ${a + b}`, correct: b, wrongs: numWrongs(b, k).map(Math.abs), visual: 'numberline', vdata: {}, caption: 'Рациональные числа', explain: 'Складывайте числа с разными знаками по правилу знаков.' };
      if (k === 2) return { text: `Вычислите: ${c} · (−${b})`, correct: -c * b, wrongs: numWrongs(-c * b, k), visual: 'numberline', vdata: {}, caption: 'Рациональные числа', explain: 'Произведение положительного и отрицательного чисел отрицательно.' };
      return { text: `Вычислите: (−${a}) · (−${c}) + ${b}`, correct: a * c + b, wrongs: numWrongs(a * c + b, k), visual: 'numberline', vdata: {}, caption: 'Рациональные числа', explain: 'Произведение двух отрицательных чисел положительно.' };
    }},
    { id: 'power', min: 7, max: 7, gen(k) {
      const a = ri(2, 9), m = ri(2, 5), n = ri(2, 5);
      if (k === 1) return { text: `Вычислите: 2^${m}`, correct: 2 ** m, wrongs: numWrongs(2 ** m, k), visual: 'numberline', vdata: {}, caption: 'Степени', explain: '2^n — это 2, умноженное само на себя n раз.' };
      if (k === 2) return { text: `a^${m} · a^${n} = a^?`, correct: m + n, wrongs: numWrongs(m + n, k), visual: 'numberline', vdata: {}, caption: 'Степени', explain: 'При умножении степеней показатели складываются.' };
      return { text: `(a^${m})^${n} = a^?`, correct: m * n, wrongs: numWrongs(m * n, k), visual: 'numberline', vdata: {}, caption: 'Степени', explain: 'При возведении степени в степень показатели умножаются.' };
    }},
    { id: 'sqrt', min: 8, max: 10, gen(k) {
      const a = ri(2, 12), b = ri(2, 12);
      if (k === 1) return { text: `Вычислите: √${a * a}`, correct: a, wrongs: numWrongs(a, k).map(Math.abs), visual: 'numberline', vdata: {}, caption: 'Квадратные корни', explain: '√a² = a при a ≥ 0.' };
      if (k === 2) return { text: `Решите уравнение x² = ${a * a}. Найдите положительный корень.`, correct: a, wrongs: numWrongs(a, k).map(Math.abs), visual: 'parabola', vdata: {}, caption: 'Квадратные корни', explain: 'Положительный корень из a² равен a.' };
      const c = ri(2, 9); return { text: `Вычислите: √${a * a} · √${c * c}`, correct: a * c, wrongs: numWrongs(a * c, k), visual: 'numberline', vdata: {}, caption: 'Квадратные корни', explain: '√a · √b = √(a·b).' };
    }},
    { id: 'algfrac', min: 8, max: 8, gen(k) {
      const a = ri(2, 12); let b = ri(2, 12); if (b === a) b = a === 12 ? 11 : a + 1;
      if (k === 1) return { text: `При каком значении x дробь 1/(x − ${a}) не определена?`, correct: a, wrongs: numWrongs(a, k).map(Math.abs), visual: 'fraction', vdata: {}, caption: 'Алгебраические дроби', explain: 'Знаменатель не может быть равен нулю.' };
      if (k === 2) return { text: `Сократите дробь (${a}x)/(${b}x)`, correct: `${a}/${b}`, wrongs: [`${b}/${a}`, `${a * b}x`, 'не сокращается'], visual: 'fraction', vdata: {}, caption: 'Алгебраические дроби', explain: 'Сократите общий множитель x.' };
      return { text: `Сколько значений x исключено из ОДЗ дроби 1/((x − ${a})(x − ${b}))?`, correct: a === b ? 1 : 2, wrongs: ['0', '1', '3'], visual: 'fraction', vdata: {}, caption: 'ОДЗ', explain: 'Исключаются значения, обращающие знаменатель в нуль.' };
    }},
    { id: 'quadprops', min: 8, max: 8, gen(k) {
      const data = [
        ['Чему равна сумма углов параллелограмма?', '360°', ['180°', '90°', '270°']],
        ['Противоположные стороны параллелограмма…', 'равны', ['paralleльны и равны', 'перпендикулярны', 'равны только у квадрата']],
        ['Диагонали прямоугольника…', 'равны', ['перпендикулярны', 'равны только у квадрата', 'не пересекаются']],
      ];
      const d = data[k - 1];
      return { text: d[0], correct: d[1], wrongs: d[2], visual: 'triangle', vdata: {}, caption: 'Четырёхугольники', explain: 'Свойства параллелограмма и прямоугольника.' };
    }},
    { id: 'system', min: 9, max: 9, gen(k) {
      const x = ri(2, 9), y = ri(2, 9), s = x + y, d = x - y;
      if (k === 2) return { text: `Решите систему: x + y = ${s}, x − y = ${d}. Найдите y.`, correct: y, wrongs: numWrongs(y, k), visual: 'balance', vdata: {}, caption: 'Системы уравнений', explain: 'Сложите уравнения, чтобы найти x, затем вычтите.' };
      if (k === 3) return { text: `Решите систему: x + y = ${s}, x − y = ${d}. Найдите x.`, correct: x, wrongs: numWrongs(x, k), visual: 'balance', vdata: {}, caption: 'Системы уравнений', explain: 'x = (s + d)/2.' };
      return { text: `Решите систему: x + y = ${s}, x − y = ${d}. Найдите x.`, correct: x, wrongs: numWrongs(x, k), visual: 'balance', vdata: {}, caption: 'Системы уравнений', explain: 'Сложите оба уравнения.' };
    }},
    { id: 'abs', min: 10, max: 10, gen(k) {
      const a = ri(2, 15);
      if (k === 1) return { text: `Чему равно |−${a}|?`, correct: a, wrongs: numWrongs(a, k).map(Math.abs), visual: 'numberline', vdata: {}, caption: 'Модуль', explain: 'Модуль — расстояние от нуля, всегда неотрицателен.' };
      if (k === 2) return { text: `Сколько решений имеет уравнение |x| = ${a}?`, correct: 2, wrongs: ['0', '1', '3'], visual: 'numberline', vdata: {}, caption: 'Модуль', explain: 'Два решения: x = a и x = −a.' };
      const b = ri(2, 9); return { text: `Чему равна сумма корней уравнения |x − ${a}| = ${b}?`, correct: 2 * a, wrongs: numWrongs(2 * a, k), visual: 'numberline', vdata: {}, caption: 'Модуль', explain: 'Корни a+b и a−b, их сумма 2a.' };
    }},
    { id: 'func_basics', min: 10, max: 10, gen(k) {
      const data = [
        ['Какова область определения функции y = 1/x?', 'x ≠ 0', ['x > 0', 'все числа', 'x ≥ 0']],
        ['Функция y = x² — чётная?', 'да', ['нет', 'не определено', 'только при x > 0']],
        ['Функция y = 2x возрастает?', 'да', ['нет', 'убывает', 'постоянна']],
      ];
      const d = data[k - 1];
      return { text: d[0], correct: d[1], wrongs: d[2], visual: 'parabola', vdata: {}, caption: 'Функции', explain: 'Основные свойства функций.' };
    }},
    { id: 'exp', min: 11, max: 11, gen(k) {
      const a = pick([2, 3, 4, 5]), n = ri(2, 5);
      if (k === 1) return { text: `Решите уравнение ${a}^x = ${a ** n}`, correct: n, wrongs: numWrongs(n, k), visual: 'numberline', vdata: {}, caption: 'Показательные уравнения', explain: 'Основания одинаковы, значит показатели равны.' };
      if (k === 2) return { text: `Вычислите log_${a}(${a ** n})`, correct: n, wrongs: numWrongs(n, k), visual: 'parabola', vdata: {}, caption: 'Логарифмы', explain: 'log_a(a^n) = n.' };
      return { text: `Чему равно ${a}^0?`, correct: 1, wrongs: ['0', String(a), 'не определено'], visual: 'numberline', vdata: {}, caption: 'Степень', explain: 'Любое ненулевое число в нулевой степени равно 1.' };
    }},
    { id: 'stereo', min: 11, max: 11, gen(k) {
      const data = [
        ['Сколько оснований у цилиндра?', '2', ['1', '3', '0']],
        ['Сколько оснований у конуса?', '1', ['2', '0', '3']],
        ['Фигура вращения прямоугольника вокруг стороны — это…', 'цилиндр', ['конус', 'сфера', 'пирамида']],
      ];
      const d = data[k - 1];
      return { text: d[0], correct: d[1], wrongs: d[2], visual: 'triangle', vdata: {}, caption: 'Тела вращения', explain: 'У цилиндра два основания, у конуса одно.' };
    }},
  ],

  cs: [
    { id: 'cs_basics', min: 7, max: 7, gen(k) {
      const data = [
        ['Какое расширение обычно имеет архив?', '.zip', ['.exe', '.txt', '.jpg']],
        ['Для защиты от вирусов используется…', 'антивирус', ['архиватор', 'браузер', 'редактор']],
        ['Что такое файловая система?', 'способ организации файлов и папок', ['программа для расчётов', 'тип процессора', 'язык программирования']],
      ];
      const d = data[k - 1];
      return { text: d[0], correct: d[1], wrongs: d[2], visual: 'database', vdata: {}, caption: 'Компьютер и файлы', explain: 'Базовые сведения о компьютере и программном обеспечении.' };
    }},
    { id: 'cs_info', min: 10, max: 10, gen(k) {
      const v = ri(2, 12), t = ri(2, 6);
      if (k === 1) return { text: `Скорость передачи ${v} Мбит/с. Сколько мегабит передано за ${t} с?`, correct: v * t, wrongs: numWrongs(v * t, k), visual: 'binary', vdata: {}, caption: 'Измерение информации', explain: 'Объём = скорость · время.' };
      if (k === 2) return { text: 'Сколько КБ в 1 МБ (1 КБ = 1024 байт)?', correct: 1024, wrongs: ['1000', '100', '2048'], visual: 'byte', vdata: {}, caption: 'Единицы информации', explain: '1 МБ = 1024 КБ.' };
      const n = ri(5, 40); return { text: `Сообщение из ${n} символов в 8-битной кодировке. Сколько бит?`, correct: n * 8, wrongs: numWrongs(n * 8, k), visual: 'binary', vdata: {}, caption: 'Кодирование', explain: 'Один символ = 8 бит.' };
    }},
    { id: 'network', min: 11, max: 11, gen(k) {
      const data = [
        ['Что такое IP-адрес?', 'адрес устройства в сети', ['пароль пользователя', 'имя файла', 'тип кабеля']],
        ['Для чего служит DNS?', 'преобразует имена в IP-адреса', ['сжимает файлы', 'шифрует данные', 'ускоряет процессор']],
        ['Что такое поисковый запрос?', 'ключевые слова для поиска', ['адрес сайта', 'имя браузера', 'тип протокола']],
      ];
      const d = data[k - 1];
      return { text: d[0], correct: d[1], wrongs: d[2], visual: 'database', vdata: {}, caption: 'Сети и Интернет', explain: 'Основы сетевых технологий.' };
    }},
    { id: 'security', min: 11, max: 11, gen(k) {
      const data = [
        ['Резервное копирование — это…', 'сохранение копий данных', ['удаление вирусов', 'сжатие диска', 'ускорение сети']],
        ['Шифрование предназначено для…', 'защиты информации', ['увеличения объёма', 'поиска файлов', 'печати']],
        ['Что делает антивирус?', 'обнаруживает и удаляет вредоносные программы', ['создаёт сайты', 'переводит тексты', 'рисует графики']],
      ];
      const d = data[k - 1];
      return { text: d[0], correct: d[1], wrongs: d[2], visual: 'code', vdata: {}, caption: 'Информационная безопасность', explain: 'Основные способы защиты данных.' };
    }},
    { id: 'graph', min: 9, max: 11, gen(k) {
      const n = ri(4, 10);
      if (k === 1) return { text: `Сколько рёбер у дерева с ${n} вершинами?`, correct: n - 1, wrongs: numWrongs(n - 1, k), visual: 'database', vdata: {}, caption: 'Графы', explain: 'У дерева с n вершинами n − 1 рёбер.' };
      if (k === 2) return { text: `Сумма степеней вершин графа равна 12. Сколько рёбер?`, correct: 6, wrongs: ['12', '3', '24'], visual: 'database', vdata: {}, caption: 'Графы', explain: 'Сумма степеней равна удвоенному числу рёбер.' };
      return { text: `Сколько рёбер у полного графа с 4 вершинами?`, correct: 6, wrongs: ['4', '8', '12'], visual: 'database', vdata: {}, caption: 'Графы', explain: 'Каждая пара вершин соединена ребром.' };
    }},
  ],

  phys: [
    { id: 'structure', min: 7, max: 7, gen(k) {
      const data = [
        ['Диффузия — это…', 'взаимное проникновение частиц', ['изменение агрегатного состояния', 'движение тепла', 'измерение массы']],
        ['Какое состояние вещества имеет форму сосуда, но не объём?', 'жидкое', ['твёрдое', 'газообразное', 'плазма']],
        ['Молекулы находятся…', 'в постоянном движении', ['в покое', 'только в жидкости', 'только в газе']],
      ];
      const d = data[k - 1];
      return { text: d[0], correct: d[1], wrongs: d[2], visual: 'density', vdata: {}, caption: 'Строение вещества', explain: 'Основы молекулярно-кинетических представлений.' };
    }},
    { id: 'thermal', min: 8, max: 8, gen(k) {
      const m = ri(1, 5), dt = ri(5, 30), c = pick([420, 900, 2100]);
      if (k === 1) return { text: 'Какая температура кипения воды при нормальном давлении?', correct: '100 °C', wrongs: ['0 °C', '50 °C', '373 °C'], visual: 'energy', vdata: {}, caption: 'Тепловые явления', explain: 'Вода кипит при 100 °C.' };
      if (k === 2) return { text: `Чему равно количество теплоты для ${m} кг воды (c = 4200) при ΔT = ${dt} °C?`, correct: 4200 * m * dt, wrongs: numWrongs(4200 * m * dt, k), visual: 'energy', vdata: {}, caption: 'Количество теплоты', explain: 'Q = c·m·ΔT.' };
      const data = ['Конвекция — это передача тепла…', 'потоками жидкости или газа', ['теплопроводностью', 'излучением', 'через вакуум']];
      return { text: data[0], correct: data[1], wrongs: data[2], visual: 'energy', vdata: {}, caption: 'Теплопередача', explain: 'Конвекция — перенос тепла потоками вещества.' };
    }},
    { id: 'states', min: 8, max: 8, gen(k) {
      const data = [
        ['При плавлении кристаллического тела температура…', 'не меняется', ['повышается', 'понижается', 'скачет']],
        ['Испарение — это…', 'парообразование с поверхности', ['кипение', 'конденсация', 'замерзание']],
        ['Относительная влажность измеряется в…', 'процентах', ['градусах', 'паскалях', 'джоулях']],
        ['Кипение — это парообразование…', 'по всему объёму жидкости', ['только с поверхности', 'только при 0 °C', 'без нагревания']],
        ['При конденсации вещество переходит…', 'из газа в жидкость', ['из жидкости в газ', 'из твёрдого в газ', 'из газа в твёрдое']],
        ['Возгонка (сублимация) — это переход…', 'из твёрдого состояния в газообразное', ['из жидкости в газ', 'из газа в жидкость', 'из твёрдого в жидкость']],
        ['При испарении температура жидкости…', 'понижается', ['повышается', 'не меняется', 'скачет']],
        ['На температуру кипения воды влияет…', 'давление', ['масса воды', 'форма сосуда', 'цвет сосуда']],
        ['Кристаллизация — это переход…', 'из жидкости в твёрдое состояние', ['из газа в жидкость', 'из твёрдого в газ', 'из жидкости в газ']],
      ];
      const d = data[ri(0, data.length - 1)];
      return { text: d[0], correct: d[1], wrongs: d[2], visual: 'density', vdata: {}, caption: 'Агрегатные состояния', explain: 'Особенности перехода вещества из состояния в состояние.' };
    }},
    { id: 'momentum', min: 9, max: 10, gen(k) {
      const m = ri(2, 20), v = ri(2, 12);
      const pool = [
        () => ({ text: `Масса ${m} кг, скорость ${v} м/с. Найдите импульс (кг·м/с).`, correct: m * v, wrongs: numWrongs(m * v, k), explain: 'p = m·v.' }),
        () => ({ text: 'Закон сохранения импульса выполняется для системы…', correct: 'замкнутой', wrongs: ['незамкнутой', 'любой', 'только с трением'], explain: 'В замкнутой системе суммарный импульс сохраняется.' }),
        () => ({ text: `Импульс тела ${m * v} кг·м/с, масса ${m} кг. Найдите скорость.`, correct: v, wrongs: numWrongs(v, k), explain: 'v = p / m.' }),
        () => ({ text: 'Единица импульса в СИ — …', correct: 'кг·м/с', wrongs: ['Н·с', 'кг·м/с²', 'Дж'], explain: 'p = m·v, единица — килограмм-метр в секунду.' }),
        () => ({ text: 'Импульс покоящегося тела равен…', correct: 'нулю', wrongs: ['массе', 'единице', 'скорости'], explain: 'При v = 0 импульс p = 0.' }),
        () => ({ text: 'При столкновении тел в замкнутой системе суммарный импульс…', correct: 'сохраняется', wrongs: ['увеличивается', 'уменьшается', 'становится нулевым'], explain: 'Выполняется закон сохранения импульса.' }),
        () => ({ text: 'Реактивное движение основано на…', correct: 'законе сохранения импульса', wrongs: ['законе Ома', 'законе Паскаля', 'законе Гука'], explain: 'Импульс ракеты и вытекающих газов в сумме не меняется.' }),
        () => ({ text: `Масса тела неизменна, скорость увеличилась в 2 раза. Импульс…`, correct: 'увеличился в 2 раза', wrongs: ['не изменился', 'увеличился в 4 раза', 'уменьшился в 2 раза'], explain: 'p прямо пропорционален скорости.' }),
        () => ({ text: 'Импульс тела направлен…', correct: 'по направлению скорости', wrongs: ['против скорости', 'вертикально вниз', 'зависит от массы'], explain: 'Импульс — вектор, совпадающий по направлению со скоростью.' }),
      ];
      const d = pool[ri(0, pool.length - 1)]();
      return { ...d, visual: 'force', vdata: {}, caption: 'Импульс' };
    }},
    { id: 'magnetic', min: 11, max: 11, gen(k) {
      const data = [
        ['Единица магнитной индукции — …', 'тесла', ['ньютон', 'ампер', 'вольт']],
        ['Магнитные силовые линии…', 'замкнуты', ['начаются и заканчиваются', 'пересекаются', 'параллельны всегда']],
        ['Сила, действующая на проводник с током в магнитном поле — …', 'сила Ампера', ['сила Кулона', 'сила тяжести', 'сила трения']],
        ['Сила Лоренца действует на…', 'движущуюся заряженную частицу', ['неподвижный заряд', 'нейтральную частицу', 'только проводник']],
        ['Источником магнитного поля является…', 'движущийся заряд (ток)', ['неподвижный заряд', 'масса', 'температура']],
        ['Магнитная стрелка компаса указывает…', 'направление магнитного поля', ['на северный полюс всегда', 'направление тока', 'величину индукции']],
        ['Одноимённые магнитные полюсы…', 'отталкиваются', ['притягиваются', 'не взаимодействуют', 'уничтожаются']],
        ['Магнитные силовые линии никогда не…', 'пересекаются', ['замыкаются', 'имеют направление', 'густеют у полюсов']],
        ['Направление силы Ампера определяют…', 'правилом левой руки', ['правилом правой руки', 'правилом булавки', 'законом Ома']],
        ['Однородное магнитное поле изображают линиями…', 'параллельными и равномерными', ['пересекающимися', 'замкнутыми вокруг проводника', 'расходящимися из точки']],
      ];
      const d = data[ri(0, data.length - 1)];
      return { text: d[0], correct: d[1], wrongs: d[2], visual: 'circuit', vdata: {}, caption: 'Магнитное поле', explain: 'Основные понятия магнитного поля.' };
    }},
    { id: 'induction', min: 11, max: 11, gen(k) {
      const data = [
        ['Явление электромагнитной индукции открыл…', 'Фарадей', ['Ньютон', 'Кулон', 'Ом']],
        ['Правило Ленца определяет…', 'направление индукционного тока', ['величину тока', 'сопротивление', 'напряжение']],
        ['Индуктивность измеряется в…', 'генри', ['фарадах', 'тесла', 'ом']],
        ['Индукционный ток возникает, когда…', 'изменяется магнитный поток', ['поток постоянен', 'проводник неподвижен', 'нет поля']],
        ['Чем быстрее меняется магнитный поток, тем…', 'больше ЭДС индукции', ['меньше ЭДС', 'ЭДС равна нулю', 'ток не зависит от скорости']],
        ['Самоиндукция — это возникновение ЭДС…', 'в самом проводнике с током', ['в соседнем проводнике', 'только в катушке без тока', 'в конденсаторе']],
        ['Единица магнитного потока — …', 'вебер', ['тесла', 'генри', 'фарада']],
        ['Трансформатор работает на основе…', 'электромагнитной индукции', ['электростатики', 'закона Ома', 'закона Гука']],
        ['ЭДС индукции в контуре тем больше, чем…', 'быстрее меняется поток', ['меньше сопротивление', 'больше масса контура', 'ниже температура']],
      ];
      const d = data[ri(0, data.length - 1)];
      return { text: d[0], correct: d[1], wrongs: d[2], visual: 'circuit', vdata: {}, caption: 'Электромагнитная индукция', explain: 'Закон Фарадея и правило Ленца.' };
    }},
    { id: 'waves', min: 11, max: 11, gen(k) {
      const nu = pick([1, 2, 5]);
      const pool = [
        () => ({ text: 'Чему равна скорость электромагнитных волн в вакууме?', correct: '3·10⁸ м/с', wrongs: ['3·10⁵ м/с', '300 м/с', '3·10¹⁰ м/с'], explain: 'Скорость равна скорости света.' }),
        () => ({ text: `Частота ${nu}·10⁶ Гц. Найдите длину волны (c = 3·10⁸ м/с).`, correct: `${300 / nu} м`, wrongs: [`${30 / nu} м`, `${3000 / nu} м`, `${3 / nu} м`], explain: 'λ = c / ν.' }),
        () => ({ text: 'Что используется для радиосвязи?', correct: 'электромагнитные волны', wrongs: ['звуковые волны', 'ультразвук', 'инфразвук'], explain: 'Радиосвязь идёт на электромагнитных волнах.' }),
        () => ({ text: 'Электромагнитная волна является…', correct: 'поперечной', wrongs: ['продольной', 'стоячей только', 'механической'], explain: 'Векторы E и B перпендикулярны направлению распространения.' }),
        () => ({ text: 'Электромагнитные волны могут распространяться…', correct: 'в вакууме', wrongs: ['только в воздухе', 'только в воде', 'только в металлах'], explain: 'Среда не требуется.' }),
        () => ({ text: 'Частота измеряется в…', correct: 'герцах', wrongs: ['тесла', 'джоулях', 'ньютонах'], explain: '1 Гц = 1 колебание в секунду.' }),
        () => ({ text: 'Электромагнитные волны переносят…', correct: 'энергию', wrongs: ['только массу', 'только заряд', 'только температуру'], explain: 'Волна переносит энергию.' }),
        () => ({ text: 'В электромагнитной волне поля E и B…', correct: 'взаимно перпендикулярны', wrongs: ['параллельны', 'совпадают', 'отсутствуют'], explain: 'Волна состоит из взаимно перпендикулярных полей.' }),
        () => ({ text: 'Скорость света в вакууме примерно равна…', correct: '300 000 км/с', wrongs: ['300 км/с', '3 000 км/с', '30 000 км/с'], explain: '3·10⁸ м/с = 300 000 км/с.' }),
      ];
      const d = pool[ri(0, pool.length - 1)]();
      return { ...d, visual: 'light', vdata: {}, caption: 'Электромагнитные волны' };
    }},
  ],
};

Object.entries(EXTRA_TOPICS).forEach(([subject, list]) => TOPICS[subject].push(...list));

/* ============================================================
   Состояние и DOM
   ============================================================ */
let cfg = { grade: 7, subject: 'math', difficulty: 1 };
let player = { first: '', last: '', grade: 7 };
let roundSpecs = [];
let currentIndex = 0;
let score = 0;
let answered = false;
let currentQuestion = null;
let results = [];
let usedTexts = new Set();

const byId = id => document.getElementById(id);
const els = {
  btnStart: byId('btn-start'), btnBegin: byId('btn-begin'),
  btnNext: byId('btn-next'), btnRestart: byId('btn-restart'), btnSetup: byId('btn-setup'),
  btnPlayer: byId('btn-player'), registerForm: byId('register-form'),
  inFirst: byId('in-first'), inLast: byId('in-last'), inGrade: byId('in-grade'),
  formError: byId('form-error'), userChip: byId('user-chip'), resultPlayer: byId('result-player'),
  optGrade: byId('opt-grade'), optSubject: byId('opt-subject'), optDifficulty: byId('opt-difficulty'),
  setupHint: byId('setup-hint'),
  qNum: byId('q-num'), qTotal: byId('q-total'), qContext: byId('q-context'),
  qSubject: byId('q-subject'), qText: byId('q-text'), answers: byId('answers'),
  feedback: byId('answer-feedback'), progressFill: byId('progress-fill'),
  visualBox: byId('visual-box'), visualCaption: byId('visual-caption'),
  resultEmoji: byId('result-emoji'), resultTitle: byId('result-title'),
  resultScore: byId('result-score'), resultTotal: byId('result-total'),
  resultContext: byId('result-context'), resultMsg: byId('result-msg'),
  resultBreakdown: byId('result-breakdown'),
};

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
}

/* ---------- Регистрация ---------- */
function fillRegistration() {
  els.inFirst.value = player.first;
  els.inLast.value = player.last;
  els.inGrade.value = player.grade ? String(player.grade) : '';
  els.formError.hidden = true;
  els.formError.textContent = '';
}

function updatePlayerChip() {
  const fio = `${player.first} ${player.last}`.trim();
  els.userChip.hidden = !fio;
  els.userChip.textContent = fio ? `${fio} · ${player.grade} класс` : '';
}

function submitRegistration(e) {
  e.preventDefault();
  els.formError.hidden = true;
  els.formError.textContent = '';
  const first = els.inFirst.value.trim();
  const last = els.inLast.value.trim();
  const grade = Number(els.inGrade.value);

  if (!first || !last || !GRADES.includes(grade)) {
    els.formError.textContent = 'Заполните имя, фамилию и выберите класс.';
    els.formError.hidden = false;
    return;
  }
  player = { first, last, grade };
  cfg.grade = grade;
  updatePlayerChip();
  renderSetup();
  showScreen('screen-setup');
}

const diffLabel = id => DIFFICULTIES.find(d => d.id === id).label;
const subjLabel = id => SUBJECTS[id]?.label || 'Микс предметов';
function availableSubjects(grade) {
  return Object.keys(TOPICS).filter(s => topicsFor(grade, s).length > 0);
}

/* ---------- Экран настроек ---------- */
function renderSetup() {
  els.optGrade.innerHTML = GRADES.map(g =>
    `<button class="opt ${cfg.grade === g ? 'active' : ''}" data-grade="${g}">${g} класс</button>`).join('');
  els.optGrade.querySelectorAll('.opt').forEach(b =>
    b.addEventListener('click', () => { cfg.grade = Number(b.dataset.grade); renderSetup(); }));

  els.optSubject.innerHTML = SUBJECT_OPTIONS.map(o => {
    const enabled = o.mix ? cfg.difficulty === 3 : availableSubjects(cfg.grade).includes(o.id);
    const disabled = cfg.difficulty === 3 ? !o.mix : o.mix;
    return `<button class="opt ${o.mix ? 'opt-mix' : ''} ${cfg.subject === o.id ? 'active' : ''}"
      data-subject="${o.id}" ${disabled || !enabled ? 'disabled' : ''}>${o.label}</button>`;
  }).join('');
  els.optSubject.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => {
    if (b.disabled) return;
    cfg.subject = b.dataset.subject; renderSetup();
  }));

  els.optDifficulty.innerHTML = DIFFICULTIES.map(d =>
    `<button class="opt ${cfg.difficulty === d.id ? 'active' : ''}" data-diff="${d.id}">${d.label}</button>`).join('');
  els.optDifficulty.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => {
    cfg.difficulty = Number(b.dataset.diff);
    cfg.subject = cfg.difficulty === 3 ? 'mix' : (cfg.subject === 'mix' ? 'math' : cfg.subject);
    if (cfg.difficulty !== 3 && !availableSubjects(cfg.grade).includes(cfg.subject)) cfg.subject = 'math';
    renderSetup();
  }));

  if (cfg.difficulty === 3) {
    const subs = availableSubjects(cfg.grade).map(subjLabel).join(', ');
    els.setupHint.textContent = `Сложный уровень: вопросы смешивают предметы (${subs}), но только внутри ${cfg.grade} класса.`;
  } else if (cfg.subject === 'phys' && !availableSubjects(cfg.grade).includes('phys')) {
    els.setupHint.textContent = 'Информатика и физика изучаются с 7 класса — выберите другой класс или предмет.';
  } else {
    els.setupHint.textContent = `Вопросы только по предмету «${subjLabel(cfg.subject)}» для ${cfg.grade} класса. Уровень: ${diffLabel(cfg.difficulty).toLowerCase()}.`;
  }
}

/* ---------- Ограничение тем по программе (середина 2-й четверти) ----------
   Если для класса указан список — доступны только эти темы.
   Формат: { math: { 5: ['arith','frac'], ... }, cs: {...}, phys: {...} } */
const CUTOFF_TOPICS = {
  math: {
    5: ['arith', 'geom_basic', 'fraction_notion'],
    6: ['arith', 'frac', 'percent', 'proportion'],
    7: ['rational', 'power', 'geometry'],
    8: ['sqrt', 'algfrac', 'quadprops'],
    9: ['equation', 'quad', 'geometry', 'system'],
    10: ['sqrt', 'abs', 'func_basics'],
    11: ['func', 'exp', 'stereo'],
  },
  cs: {
    7: ['bits', 'cs_basics'],
    8: ['binary', 'logic'],
    9: ['db', 'graph'],
    10: ['binary', 'cs_info'],
    11: ['network', 'security', 'graph'],
  },
  phys: {
    7: ['speed', 'density', 'force', 'structure'],
    8: ['thermal', 'states'],
    9: ['speed', 'force', 'energy', 'momentum'],
    10: ['speed', 'force', 'energy', 'momentum'],
    11: ['magnetic', 'induction', 'waves'],
  },
};

function topicsFor(grade, subject) {
  let pool = TOPICS[subject].filter(t => grade >= t.min && grade <= t.max);
  const allowed = CUTOFF_TOPICS?.[subject]?.[grade];
  if (allowed) pool = pool.filter(t => allowed.includes(t.id));
  return pool;
}

/* ---------- Генерация раунда ---------- */
function buildRound() {
  const subs = cfg.subject === 'mix' ? availableSubjects(cfg.grade) : [cfg.subject];
  const specs = [];
  let lastTopic = null, guard = 0;
  for (let i = 0; i < ROUND_SIZE; i++) {
    let subj, topic;
    do {
      subj = pick(subs);
      const pool = topicsFor(cfg.grade, subj);
      topic = pick(pool);
    } while (topic.id === lastTopic && guard++ < 30);
    lastTopic = topic.id;
    specs.push({ grade: cfg.grade, difficulty: cfg.difficulty, subject: subj, topic: topic.id });
  }
  return specs;
}

function buildQuestion(spec) {
  const topic = TOPICS[spec.subject].find(t => t.id === spec.topic);
  let q;
  for (let attempt = 0; attempt < 12; attempt++) {
    q = topic.gen(spec.difficulty, spec.grade);
    if (!usedTexts.has(q.text)) break;
  }
  usedTexts.add(q.text);
  return { ...q, ...makeChoices(q.correct, q.wrongs), subject: spec.subject };
}

/* ---------- Игра ---------- */
function startRound() {
  player.grade = cfg.grade;
  updatePlayerChip();
  roundSpecs = buildRound();
  currentIndex = 0; score = 0; results = [];
  usedTexts = new Set();
  els.qTotal.textContent = ROUND_SIZE;
  els.resultTotal.textContent = ROUND_SIZE;
  els.resultContext.textContent = `${cfg.grade} класс · ${diffLabel(cfg.difficulty)} · ${subjLabel(cfg.subject)}`;
  showScreen('screen-quiz');
  renderQuestion();
}

function renderQuestion() {
  const spec = roundSpecs[currentIndex];
  currentQuestion = buildQuestion(spec); // вопрос создаётся прямо по ходу действия
  answered = false;

  els.qNum.textContent = currentIndex + 1;
  els.qContext.textContent = `${spec.grade} класс · ${diffLabel(spec.difficulty)}`;
  els.qSubject.textContent = SUBJECTS[spec.subject].label;
  els.qSubject.className = `subject-badge ${spec.subject}`;
  els.qText.textContent = currentQuestion.text;
  els.progressFill.style.width = `${currentIndex / ROUND_SIZE * 100}%`;

  els.answers.innerHTML = '';
  currentQuestion.answers.forEach((ans, i) => {
    const btn = document.createElement('button');
    btn.className = 'answer-btn';
    btn.type = 'button';
    btn.innerHTML = `<span class="answer-key">${i + 1}</span><span>${ans}</span>`;
    btn.addEventListener('click', () => selectAnswer(i));
    els.answers.appendChild(btn);
  });

  const visual = VISUALS[currentQuestion.visual];
  els.visualBox.innerHTML = typeof visual === 'function'
    ? visual(currentQuestion.vdata || {})
    : (visual || '');
  els.visualCaption.textContent = currentQuestion.caption;
  els.feedback.className = 'answer-feedback';
  els.feedback.textContent = '';
  els.btnNext.disabled = true;
  els.btnNext.textContent = 'Далее →';
}

function selectAnswer(index) {
  if (answered) return;
  answered = true;
  const isCorrect = index === currentQuestion.correct;
  if (isCorrect) score++;
  results.push({ subject: currentQuestion.subject, correct: isCorrect });

  els.answers.querySelectorAll('.answer-btn').forEach((btn, i) => {
    btn.disabled = true;
    if (i === currentQuestion.correct) btn.classList.add('correct');
    else if (i === index) btn.classList.add('wrong');
    else btn.classList.add('dimmed');
  });
  els.feedback.className = `answer-feedback show ${isCorrect ? 'ok' : 'no'}`;
  els.feedback.textContent = `${isCorrect ? '✔ Верно!' : '✘ Неверно.'} ${currentQuestion.explain}`;
  if (currentIndex === ROUND_SIZE - 1) els.progressFill.style.width = '100%';
  els.btnNext.disabled = false;
  els.btnNext.textContent = currentIndex === ROUND_SIZE - 1 ? 'Показать результат →' : 'Далее →';
}

function nextQuestion() {
  if (!answered) return;
  if (currentIndex < ROUND_SIZE - 1) { currentIndex++; renderQuestion(); }
  else showResult();
}

/* Отправка результата в Google Таблицу (если настроен endpoint) */
function sendResultToSheet() {
  if (!SHEET_URL || typeof fetch !== 'function') return;
  const payload = {
    firstName: player.first,
    lastName: player.last,
    grade: player.grade,
    subject: subjLabel(cfg.subject),
    difficulty: diffLabel(cfg.difficulty),
    score: score,
    total: ROUND_SIZE,
    date: new Date().toISOString(),
  };
  fetch(SHEET_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify(payload),
  }).catch(err => console.warn('Не удалось отправить результат в таблицу:', err));
}

function showResult() {
  const pct = Math.round(score / ROUND_SIZE * 100);
  let emoji = '🎉', title = 'Отличный результат!', msg = 'Вы отлично разбираетесь в предмете!';
  if (pct < 40) { emoji = '📚'; title = 'Есть над чем поработать'; msg = 'Попробуйте другой класс или уровень — получится лучше!'; }
  else if (pct < 70) { emoji = '👍'; title = 'Хороший результат!'; msg = 'Почти отлично — ещё немного практики!'; }
  else if (pct < 100) { emoji = '🌟'; title = 'Очень хорошо!'; msg = 'До идеала всего пара шагов!'; }

  els.resultEmoji.textContent = emoji;
  els.resultTitle.textContent = title;
  els.resultScore.textContent = score;
  els.resultPlayer.textContent = `${player.first} ${player.last} · ${player.grade} класс`.trim();
  els.resultMsg.textContent = msg;

  els.resultBreakdown.innerHTML = '';
  Object.entries(SUBJECTS).forEach(([key, subj]) => {
    const items = results.filter(r => r.subject === key);
    if (!items.length) return;
    const ok = items.filter(r => r.correct).length;
    const div = document.createElement('div');
    div.className = 'bd-item';
    div.innerHTML = `<span>${subj.label}</span><strong style="color:${subj.color}">${ok} / ${items.length}</strong>`;
    els.resultBreakdown.appendChild(div);
  });
  sendResultToSheet();
  showScreen('screen-result');
}

/* ---------- События ---------- */
els.btnStart.addEventListener('click', () => { fillRegistration(); showScreen('screen-register'); });
els.registerForm.addEventListener('submit', submitRegistration);
els.btnBegin.addEventListener('click', startRound);
els.btnNext.addEventListener('click', nextQuestion);
els.btnRestart.addEventListener('click', startRound);
els.btnSetup.addEventListener('click', () => { renderSetup(); showScreen('screen-setup'); });
els.btnPlayer.addEventListener('click', () => { fillRegistration(); showScreen('screen-register'); });

document.addEventListener('keydown', (e) => {
  if (!byId('screen-quiz').classList.contains('active')) return;
  if (!answered && /^[1-4]$/.test(e.key)) selectAnswer(Number(e.key) - 1);
  else if (answered && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); nextQuestion(); }
});
