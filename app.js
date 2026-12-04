'use strict';
// Volymverkstan: volume, area, unit changes, scale and estimates for åk 7–9.
// core.js (stations, stars, sound, result) stays as it is; this file is the content.
// Every station: a model to explore first, then a round of tasks. A wrong answer explains why,
// two wrong show the whole solution, and a missed task comes back in a new form later in the round.

const C30 = Math.cos(Math.PI / 6);
const PI = Math.PI;
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const nf = (x, d = 2) => x.toLocaleString('sv-SE', { maximumFractionDigits: d });
const round2 = (x) => Number(x.toPrecision(2));
const sig = (x) => round2(x).toLocaleString('sv-SE', { maximumSignificantDigits: 2 });
const val = (x) => (typeof x === 'function' ? x() : x);
const INK = '#1d2547', BLUE = '#8d9ae0', LIGHT = '#cfd6f5', DARK = '#5d6cc4', ORANGE = '#f4a35e', WATER = '#5aa9e6';

// ---------- drawing helpers ----------
// A block of L×B×H unit cubes seen from above and the front (isometric). Only the outside faces are drawn.
function iso(L, B, H, { cell = 1, ox = 0, oy = 0, col = [LIGHT, BLUE, DARK], line = '#fff', lw = 0.05 } = {}) {
  const P = (x, y, z) => `${(ox + (x - y) * C30 * cell).toFixed(3)},${(oy + (x + y) * 0.5 * cell - z * cell).toFixed(3)}`;
  const quad = (a, b, c, d, f) => `<polygon points="${P(...a)} ${P(...b)} ${P(...c)} ${P(...d)}" fill="${f}" stroke="${line}" stroke-width="${lw}" stroke-linejoin="round"/>`;
  let s = '';
  for (let i = 0; i < L; i++) for (let j = 0; j < B; j++) s += quad([i, j, H], [i + 1, j, H], [i + 1, j + 1, H], [i, j + 1, H], col[0]);
  for (let j = 0; j < B; j++) for (let k = 0; k < H; k++) s += quad([L, j, k], [L, j + 1, k], [L, j + 1, k + 1], [L, j, k + 1], col[2]);
  for (let i = 0; i < L; i++) for (let k = 0; k < H; k++) s += quad([i, B, k], [i + 1, B, k], [i + 1, B, k + 1], [i, B, k + 1], col[1]);
  const out = [[0, 0, H], [L, 0, H], [L, 0, 0], [L, B, 0], [0, B, 0], [0, B, H]].map((p) => P(...p)).join(' ');
  s += `<polygon points="${out}" fill="none" stroke="${INK}" stroke-width="${lw * 1.6}" stroke-linejoin="round"/>`;
  return { svg: s, P: (x, y, z) => P(x, y, z).split(',').map(Number) };
}
const text = (x, y, t, { size = 0.8, anchor = 'middle', fill = INK, weight = 700 } = {}) =>
  `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" font-size="${size}" text-anchor="${anchor}" fill="${fill}" font-weight="${weight}" font-family="system-ui,sans-serif">${t}</text>`;

// Exact decimal: value = digits · 10^e, written the Swedish way (comma, spaces between thousands)
function dec(digits, e) {
  let s;
  if (e >= 0) s = digits + '0'.repeat(e);
  else { const k = -e; const p = digits.padStart(k + 1, '0'); s = p.slice(0, p.length - k) + ',' + p.slice(p.length - k); }
  let [ip, fp] = s.split(',');
  ip = ip.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return fp ? ip + ',' + fp : ip;
}

// A slider with − and + for exact steps by finger
function slider(box, { name, label, min, max, step = 1, value, unit = '', dec: d = 0, onchange }) {
  const w = document.createElement('div'); w.className = 'sl';
  w.innerHTML = `<span class="sl-l">${label} = <b></b></span><span class="sl-r"><button type="button" class="pm" aria-label="Minska ${name}">−</button>` +
    `<input type="range" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${name}"><button type="button" class="pm" aria-label="Öka ${name}">+</button></span>`;
  const inp = w.querySelector('input'); const out = w.querySelector('b'); const [minus, plus] = w.querySelectorAll('.pm');
  const show = () => { out.textContent = nf(+inp.value, d) + (unit ? ' ' + unit : ''); };
  const setv = (v) => { inp.value = Math.min(max, Math.max(min, Math.round(v / step) * step)).toFixed(d); show(); };
  inp.addEventListener('input', () => { show(); onchange?.(); });
  minus.addEventListener('click', () => { setv(+inp.value - step); onchange?.(); });
  plus.addEventListener('click', () => { setv(+inp.value + step); onchange?.(); });
  box.append(w); show();
  return { el: w, get v() { return +inp.value; }, set: setv, show(b) { w.hidden = !b; } };
}

// ---------- the round engine, shared by every station ----------
function skeleton(sec) {
  const id = sec.id;
  sec.innerHTML = `<h2>${sec.dataset.title} <span class="count" id="${id}-count"></span></h2>
    <div class="play" id="${id}-play">
      <div class="stage" id="${id}-stage"></div>
      <div class="side">
        <p class="progress" id="${id}-dots" aria-hidden="true"></p>
        <p class="task" id="${id}-q"></p>
        <details class="ex" id="${id}-ex" hidden><summary>Löst exempel – så räknar man</summary><div class="ex-body"></div></details>
        <div class="ctrl" id="${id}-ctrl"></div>
        <p class="readout" id="${id}-read" aria-live="polite"></p>
        <div class="choices" id="${id}-choices"></div>
        <div class="row"><button class="primary" id="${id}-check" type="button">Kontrollera</button></div>
        <p class="feedback" id="${id}-fb" aria-live="assertive"></p>
        <button class="primary next" id="${id}-next" type="button" hidden>Nästa uppgift</button>
      </div>
    </div>
    <div class="end" id="${id}-end" hidden></div>`;
}
document.querySelectorAll('section.st').forEach(skeleton);
const els = (id) => Object.fromEntries(['count', 'play', 'stage', 'dots', 'q', 'ex', 'ctrl', 'read', 'choices', 'check', 'fb', 'next', 'end'].map((k) => [k, $(`${id}-${k}`)]));

const FACTORY = {};   // id -> () => station definition (fresh state every round)
const MASTER = 4;     // a station is "klar" after this many right on the first try in a row
const LGR = { kb: 'MA.7-9.3.2', et: 'MA.7-9.3.2', bh: 'MA.7-9.3.2', kk: 'MA.7-9.3.2', sk: 'MA.7-9.3.4', up: 'MA.7-9.1.6', quiz: 'MA.7-9.3.2, 3.4 och 1.6' };
// "Klar" on the home screen: a station mastered once stays marked (kept on the device only)
function showKlar() {
  const klar = G.store.get('klar', {});
  document.querySelectorAll('#home .station[data-go]').forEach((b) => {
    let el = b.querySelector('.klar'); if (!el) { el = document.createElement('span'); el.className = 'klar'; b.append(el); }
    el.textContent = klar[b.dataset.go] ? '✓ Klar' : '';
  });
}

function run(id) {
  const S = els(id); const def = FACTORY[id](S);
  const stop = []; G.cleanups.push(() => { while (stop.length) stop.pop()(); });
  def.stop = stop;
  S.end.hidden = true; S.end.innerHTML = ''; S.play.hidden = false; S.next.hidden = true; S.choices.innerHTML = '';
  S.fb.className = 'feedback'; S.fb.innerHTML = ''; S.dots.textContent = ''; S.count.textContent = ''; S.read.innerHTML = '';
  S.stage.hidden = !!def.noStage; S.ctrl.hidden = false; S.read.hidden = false;
  let inTask = false;
  S.ex.hidden = !def.example; S.ex.open = false;
  if (def.example) {
    S.ex.querySelector('.ex-body').innerHTML = def.example;
    S.ex.ontoggle = () => { if (S.ex.open && inTask) sk('hint'); };
  }
  def.init?.();
  if (def.intro) {
    S.q.innerHTML = `<span class="tag">Utforska</span> ${def.intro}`;
    def.explore?.();
    S.check.textContent = `Starta utmaningen (${def.n} uppgifter)`;
    S.check.onclick = begin;
    if (def.predict) predict(); else S.check.hidden = false;
  } else begin();

  // Predict first, then explore: the model answers the guess (no points, no wrong sound)
  function predict() {
    const P = def.predict;
    S.ctrl.hidden = true; S.read.hidden = true; S.check.hidden = true; S.ex.hidden = true;
    S.q.innerHTML = `<span class="tag">Gissa först</span> ${P.q}`;
    S.choices.innerHTML = '';
    for (const t of P.opts) {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = t;
      b.onclick = () => {
        const ok = t === P.right; const why = P.show();
        S.q.innerHTML = `<span class="tag">Utforska</span> ${def.intro}`;
        S.ctrl.hidden = false; S.read.hidden = false; S.ex.hidden = !def.example; S.check.hidden = false;
        // the guess and what the model shows, just above the start button
        S.choices.innerHTML = `<p class="feedback pred" aria-live="polite">${ok ? `✓ Du gissade ${t} – det stämmer.` : `Du gissade ${t} – modellen visar <b>${P.right}</b>.`} ${why} <span class="then">Prova själv med reglagen, starta sedan utmaningen.</span></p>`;
      };
      S.choices.append(b);
    }
  }

  function begin() {
    inTask = true; S.ctrl.hidden = false; S.read.hidden = false; S.ex.hidden = !def.example;
    const n = def.n; const queue = [...Array(n)].map((_, k) => ({ k, rep: false }));
    const marks = []; let pos = 0; let got = 0; let streak = 0; let extras = 0; let bestRun = 0; let mastered = false;
    const klarBefore = !!G.store.get('klar', {})[id];
    const dots = () => {
      const bar = Math.min(streak, MASTER);
      S.dots.innerHTML = queue.map((it, i) => {
        const m = marks[i];
        const sym = m === true ? '✓' : m === false ? '✗' : i === pos ? '●' : it.rep ? '↻' : '○';
        const cls = m === true ? 'd-ok' : m === false ? 'd-no' : i === pos ? 'd-now' : '';
        return `<span class="${cls}">${sym}</span>`;
      }).join('') + `<span class="mastery">${mastered ? '✓ Stationen klar – 4 rätt i rad' : `Klar vid ${MASTER} rätt i rad: <span class="pips">${'<i class="pip on"></i>'.repeat(bar)}${'<i class="pip"></i>'.repeat(MASTER - bar)}</span> ${bar}/${MASTER}`}</span>`;
    };
    const next = () => {
      if (pos >= queue.length) return end();
      const it = queue[pos]; const task = def.gen(it.k, it.rep);
      S.count.textContent = `${pos + 1}/${queue.length}`; dots();
      present(task, (first) => {
        marks[pos] = first; if (first && !it.rep) got++;
        streak = first ? streak + 1 : 0; bestRun = Math.max(bestRun, streak);
        if (streak >= MASTER && !mastered) { mastered = true; const k = G.store.get('klar', {}); k[id] = true; G.store.set('klar', k); showKlar(); }
        if (!first && !it.rep && extras < 3) { queue.push({ k: it.k, rep: true }); extras++; }
        S.count.textContent = `${pos + 1}/${queue.length}`; dots();
        S.next.hidden = false; S.next.textContent = pos < queue.length - 1 ? 'Nästa uppgift' : 'Se resultatet';
        S.next.onclick = () => { pos++; next(); };
        setTimeout(() => S.next.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
      });
    };
    const end = () => {
      S.play.hidden = true; S.count.textContent = '';
      const reps = queue.filter((q) => q.rep).length;
      const stars = got === n ? 3 : got >= 0.7 * n ? 2 : got >= 0.4 * n ? 1 : 0;
      let txt = `rätt på första försöket. <span class="stars" aria-label="${stars} av 3 stjärnor">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>`;
      if (reps) { const fixed = queue.filter((q, i) => q.rep && marks[i]).length; txt += ` ${reps === 1 ? 'En uppgift' : reps + ' uppgifter'} kom tillbaka – ${fixed} av ${reps} rätt andra gången.`; }
      txt += mastered ? `<span class="klar-line">✓ Stationen är klar: ${MASTER} rätt i rad på första försöket.</span>`
        : `<span class="klar-line">Målet är ${MASTER} rätt i rad på första försöket – din bästa svit: ${bestRun}.${klarBefore ? ' (Klar sedan tidigare.)' : ' Kör en omgång till – uppgifterna är nya.'}</span>`;
      txt += `<span class="learned"><b>Det här kan du nu:</b> ${def.learned} <small class="lgr-id">Lgr22 ${LGR[id]}</small></span>`;
      if (def.discuss) txt += `<span class="discuss"><b>Prata om det:</b> ${def.discuss}</span>`;
      inTask = false; S.ex.hidden = true;
      S.end.hidden = false;
      finish(id, got, n, S.end, txt);
      window.scrollTo(0, 0);
    };
    next();
  }

  function present(task, resolve) {
    let tries = 0; let locked = false;
    S.q.innerHTML = task.q; S.fb.className = 'feedback'; S.fb.innerHTML = ''; S.next.hidden = true; S.read.innerHTML = ''; S.ex.open = false;
    def.setup(task);
    const after = (first) => {
      locked = true; S.check.hidden = true;
      S.choices.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      task.after?.(first); resolve(first);
    };
    const judge = (ok, msg) => {
      if (locked) return;
      if (ok) { feedback(S.fb, true, `✓ Rätt! ${msg}`); after(tries === 0); return; }
      tries++; sk('hint');
      if (tries >= 2) {
        feedback(S.fb, false, `✗ ${msg}<span class="sol"><b>Så här:</b> ${val(task.sol ?? task.right)}</span>`);
        task.reveal?.();
        const rb = [...S.choices.querySelectorAll('button')].find((b) => b.dataset.ok);
        if (rb) { rb.classList.add('right'); rb.innerHTML = '✓ ' + rb.innerHTML; }
        after(false);
      } else feedback(S.fb, false, `✗ ${msg} Prova igen.`);
    };
    if (task.opts) {
      S.check.hidden = true; S.choices.innerHTML = '';
      for (const o of shuffle(task.opts)) {
        const b = document.createElement('button'); b.type = 'button'; b.innerHTML = o.t; if (o.ok) b.dataset.ok = '1';
        b.onclick = () => {
          if (locked || b.disabled) return;
          if (o.ok) { b.classList.add('right'); b.innerHTML = '✓ ' + o.t; judge(true, val(task.right)); }
          else { b.classList.add('wrong'); b.innerHTML = '✗ ' + o.t; b.disabled = true; judge(false, o.why); }
        };
        S.choices.append(b);
      }
    } else {
      S.choices.innerHTML = ''; S.check.hidden = false; S.check.textContent = task.checkLabel || 'Kontrollera';
      S.check.onclick = () => { const ok = task.test(); judge(ok, ok ? val(task.right) : val(task.wrong)); };
    }
  }
}

// options: the right one first, then [text, why it is wrong] – duplicates (same text) are dropped
function opts(right, ...wrong) {
  const seen = new Set([right]); const out = [{ t: right, ok: true }];
  for (const [t, why] of wrong) if (!seen.has(t)) { seen.add(t); out.push({ t, why }); }
  return out;
}

// ---------- Station 1: Kubbygget (cuboids of centimetre cubes) ----------
FACTORY.kb = (S) => {
  let sl; let showV = true; let dims = null;
  const draw = () => {
    const [L, B, H] = dims || [sl.L.v, sl.B.v, sl.H.v];
    const b = iso(L, B, H);
    const pl = b.P(L / 2, B, 0), pb = b.P(L, B / 2, 0), ph = b.P(L, 0, H / 2);
    S.stage.innerHTML = `<svg viewBox="-7 -6.6 15.6 13.6" role="img" aria-label="Ett rätblock av ${L} gånger ${B} gånger ${H} centimeterkuber">${b.svg}` +
      text(pl[0] - 0.55, pl[1] + 0.95, `l = ${L}`, { anchor: 'end' }) + text(pb[0] + 0.55, pb[1] + 0.95, `b = ${B}`, { anchor: 'start' }) +
      text(ph[0] + 0.4, ph[1] + 0.3, `h = ${H}`, { anchor: 'start' }) + '</svg>';
    if (dims) { S.read.innerHTML = ''; return; }
    const V = L * B * H;
    S.read.innerHTML = `Basyta: ${L} · ${B} = <b>${L * B} cm²</b> &nbsp;·&nbsp; höjd ${H} cm<br>Volym: ` +
      (showV ? `${L * B} · ${H} = <b>${V} cm³</b> (${V} kuber)` : '? – räkna själv');
  };
  const T = ['cube', 'volH', 'baseV', 'double', 'surface', 'volH'];
  return {
    n: 6,
    intro: 'Dra reglagen och bygg rätblock av centimeterkuber – varje kub är 1 cm³. Hur hänger antalet kuber ihop med basytan och höjden?',
    learned: 'räkna volymen av ett rätblock som basyta · höjd (l · b · h), och skilja volym (cm³) från area (cm²).',
    predict: { q: 'Ett rätblock är 3 cm långt och 2 cm brett, så bottenlagret är 6 centimeterkuber. Hur många kuber behövs om höjden är 4 cm?',
      opts: ['10', '12', '24'], right: '24',
      show: () => { sl.L.set(3); sl.B.set(2); sl.H.set(4); showV = true; draw(); return '4 lager med 6 kuber i varje: 6 · 4 = 24. Volymen är basytan gånger höjden.'; } },
    example: '<p>Ett akvarium är 5 dm långt, 3 dm brett och 4 dm högt. Hur många liter rymmer det?</p><ol><li>Basytan: 5 · 3 = 15 dm².</li><li>Volymen: basyta · höjd = 15 · 4 = 60 dm³.</li><li>1 dm³ = 1 liter, så akvariet rymmer <b>60 liter</b>.</li></ol>',
    discuss: 'Två rätblock har båda volymen 24 cm³. Måste de ha lika stor begränsningsarea? Jämför 1 × 1 × 24 med 2 × 3 × 4 – vilket behöver minst förpackningsmaterial, och varför?',
    init() {
      S.ctrl.innerHTML = '';
      sl = { L: slider(S.ctrl, { name: 'längden', label: 'l', min: 1, max: 6, value: 3, unit: 'cm', onchange: draw }),
        B: slider(S.ctrl, { name: 'bredden', label: 'b', min: 1, max: 6, value: 2, unit: 'cm', onchange: draw }),
        H: slider(S.ctrl, { name: 'höjden', label: 'h', min: 1, max: 6, value: 2, unit: 'cm', onchange: draw }) };
      draw();
    },
    explore() { showV = true; draw(); },
    gen(k) {
      const t = T[k];
      if (t === 'cube') {
        const s = ri(2, 5); const V = s ** 3;
        return { build: true, q: `Bygg en <b>kub</b> med volymen <b>${V} cm³</b>.`,
          test: () => sl.L.v === s && sl.B.v === s && sl.H.v === s,
          right: `${s} · ${s} · ${s} = ${V} cm³.`,
          wrong: () => (sl.L.v === sl.B.v && sl.B.v === sl.H.v ? `Din kub har volymen ${sl.L.v ** 3} cm³.` : `Ditt block är ${sl.L.v} × ${sl.B.v} × ${sl.H.v} – i en kub är alla kanter lika långa.`),
          sol: `Vilket tal gånger sig självt tre gånger blir ${V}? ${s} · ${s} · ${s} = ${V}, så kanten ska vara ${s} cm.`,
          reveal: () => { sl.L.set(s); sl.B.set(s); sl.H.set(s); showV = true; draw(); } };
      }
      if (t === 'volH') {
        let l, b, h; do { l = ri(1, 6); b = ri(2, 6); h = ri(2, 5); } while (l * b < 4);
        const V = l * b * h;
        return { build: true, q: `Bygg ett rätblock med volymen <b>${V} cm³</b> och höjden <b>${h} cm</b>.`,
          test: () => sl.H.v === h && sl.L.v * sl.B.v * sl.H.v === V,
          right: () => `Basytan ${sl.L.v * sl.B.v} cm² · höjden ${h} cm = ${V} cm³.`,
          wrong: () => (sl.H.v !== h ? `Höjden ska vara ${h} cm.` : `Ditt block har volymen ${sl.L.v} · ${sl.B.v} · ${h} = ${sl.L.v * sl.B.v * h} cm³.`),
          sol: `Volym = basyta · höjd, så basytan ska vara ${V} / ${h} = ${V / h} cm² – till exempel ${l} · ${b}.`,
          reveal: () => { sl.L.set(l); sl.B.set(b); sl.H.set(h); showV = true; draw(); } };
      }
      if (t === 'baseV') {
        const l = ri(2, 6), b = ri(1, 4), h = ri(2, 6); const B = l * b, V = B * h;
        return { build: true, q: `Bygg ett rätblock med basytan <b>${B} cm²</b> och volymen <b>${V} cm³</b>.`,
          test: () => sl.L.v * sl.B.v === B && sl.L.v * sl.B.v * sl.H.v === V,
          right: `Basyta ${B} cm² · höjd ${h} cm = ${V} cm³.`,
          wrong: () => (sl.L.v * sl.B.v !== B ? `Basytan är nu ${sl.L.v} · ${sl.B.v} = ${sl.L.v * sl.B.v} cm², den ska vara ${B} cm².` : `Basytan stämmer, men volymen är ${sl.L.v * sl.B.v * sl.H.v} cm³. Ändra höjden.`),
          sol: `Höjden = volymen / basytan = ${V} / ${B} = ${h} cm. Basytan ${B} cm² kan till exempel vara ${l} · ${b}.`,
          reveal: () => { sl.L.set(l); sl.B.set(b); sl.H.set(h); showV = true; draw(); } };
      }
      if (t === 'double') {
        const a = ri(2, 5), b = ri(2, 4), c = ri(2, 4); const V = a * b * c;
        const v = pick([
          ['bara höjden', 2, `${a} · ${b} · ${2 * c} = ${2 * V} cm³`],
          ['både längden och bredden', 4, `${2 * a} · ${2 * b} · ${c} = ${4 * V} cm³`],
          ['längden, bredden och höjden', 8, `${2 * a} · ${2 * b} · ${2 * c} = ${8 * V} cm³`]]);
        const word = { 2: 'dubbelt så stor', 4: 'fyra gånger så stor', 8: 'åtta gånger så stor' };
        const why = { 2: 'Dubbelt blir det när bara ett mått dubblas.', 4: 'Fyra gånger blir det när två mått dubblas: 2 · 2.', 8: 'Åtta gånger blir det när alla tre mått dubblas: 2 · 2 · 2.' };
        return { dims: [a, b, c], q: `Ett rätblock är ${a} × ${b} × ${c} cm, alltså ${V} cm³. Du dubblar <b>${v[0]}</b>. Vad händer med volymen?`,
          opts: opts(`Den blir ${word[v[1]]}`, ...[2, 4, 8].filter((f) => f !== v[1]).map((f) => [`Den blir ${word[f]}`, why[f] + ` Här dubblas ${v[0]}.`]),
            [`Den ökar med ${v[1] === 2 ? c : v[1] === 4 ? a + b : a + b + c} cm³`, 'Volymen ökar inte med samma tal som måttet – den multipliceras.']),
          right: `${v[2]}, ${word[v[1]]} som ${V} cm³.` };
      }
      // surface: the whole outside, to paint
      let a, b, c; do { a = ri(2, 5); b = ri(2, 4); c = ri(1, 4); } while (a === b && b === c);
      const A = 2 * (a * b + b * c + a * c), V = a * b * c;
      return { dims: [a, b, c], q: `Rätblocket är ${a} × ${b} × ${c} cm. Du ska måla <b>hela ytan</b>. Hur stor är begränsningsarean?`,
        opts: opts(`${A} cm²`, [`${V} cm²`, `${V} är volymen (i cm³). Ytan består av sex rektanglar.`],
          [`${A / 2} cm²`, 'Det är bara tre av sidorna – varje sida finns två gånger: uppe och nere, fram och bak, höger och vänster.'],
          [`${6 * a * b} cm²`, 'Alla sex sidor är inte lika stora – det gäller bara en kub.']),
        right: `2 · (${a}·${b} + ${b}·${c} + ${a}·${c}) = 2 · ${A / 2} = ${A} cm².` };
    },
    setup(task) {
      dims = task.dims || null; showV = !task.build;
      Object.values(sl).forEach((s) => s.show(!task.dims));
      if (task.build) { sl.L.set(1); sl.B.set(1); sl.H.set(1); }
      draw();
    },
  };
};

// ---------- Station 2: Enhetstrappan (unit changes by moving the comma) ----------
const VOL = { steps: [['m³'], ['dm³', 'liter'], ['dl'], ['cl'], ['ml', 'cm³']], fac: ['×1000', '×10', '×10', '×10'], exp: [6, 3, 2, 1, 0] };
const AREA = { steps: [['m²'], ['dm²'], ['cm²'], ['mm²']], fac: ['×100', '×100', '×100'], exp: [4, 2, 0, -2] };
FACTORY.et = (S) => {
  let n; let e = 0; let task = null; let tool; let mode = 'explore';
  const cube = () => {
    const k = n.v; const b = iso(k, k, k, { cell: 7 / k, lw: k > 6 ? 0.03 : 0.05 });
    S.stage.innerHTML = `<svg viewBox="-6.8 -7.4 13.6 15.4" role="img" aria-label="En kub på 1 dm³ delad i ${k ** 3} småkuber">${b.svg}${text(0, 7.6, '1 dm = 10 cm', { size: 0.85 })}</svg>`;
    S.read.innerHTML = k === 1 ? 'En kub med kanten 1 dm = 10 cm. Volymen är 1 dm³ = <b>1 liter</b>.'
      : `${k} · ${k} · ${k} = <b>${nf(k ** 3)} småkuber</b> med kanten ${nf(10 / k, 2)} cm.` + (k === 10 ? '<br>Varje småkub är 1 cm³ = 1 ml. <b>1 dm³ = 1 000 cm³ = 1 liter.</b>' : '');
  };
  const ladder = () => {
    const L = task.area ? AREA : VOL; const fi = L.steps.findIndex((s) => s.includes(task.from)); const ti = L.steps.findIndex((s) => s.includes(task.to));
    S.stage.innerHTML = `<div class="ladder" role="img" aria-label="Enhetstrappan: ${L.steps.map((s) => s.join(' = ')).join(', ')}">` + L.steps.map((s, i) =>
      `<div class="step${i === fi ? ' from' : ''}${i === ti ? ' to' : ''}" style="--i:${i}">${i ? `<small>${L.fac[i - 1]}</small>` : '<small>&nbsp;</small>'}` +
      `<span>${s.join('<br>')}</span>${i === fi ? '<em>från</em>' : ''}${i === ti ? '<em>till</em>' : ''}</div>`).join('') +
      `</div><p class="cap">Ett steg ner till höger: talet blir större (×). Upp till vänster: mindre (÷).</p>`;
  };
  const showNum = () => {
    tool.querySelector('.cm-num output').textContent = dec(task.digits, e);
    const m = e - task.e0;
    tool.querySelector('.cm-moves').textContent = m === 0 ? 'Kommat är kvar.' : `Kommat ${Math.abs(m)} steg åt ${m > 0 ? 'höger' : 'vänster'} = ${m > 0 ? '×' : '÷'} ${dec('1', Math.abs(m))}`;
  };
  return {
    n: 6,
    intro: 'En liter är precis en kub med kanten 1 dm. Dela kuben i mindre bitar – hur många kubikcentimeter ryms i en liter?',
    learned: 'byta mellan m³, dm³ = liter, dl, cl, ml = cm³, och du vet att varje steg på areatrappan är ×100.',
    predict: { q: 'En liter är en kub med kanten 1 dm = 10 cm. Hur många kubikcentimeter (cm³) ryms i den?',
      opts: ['10', '100', '1 000'], right: '1 000',
      show: () => { n.set(10); cube(); return 'Delad i centimeterkuber blir det 10 · 10 · 10 = 1&nbsp;000. Därför är 1 liter = 1&nbsp;000 cm³ = 1&nbsp;000 ml.'; } },
    example: '<p>Skriv 0,35 liter i ml.</p><ol><li>liter → dl → cl → ml är tre steg ner på trappan.</li><li>Varje steg är ×10, alltså ×1 000 totalt.</li><li>Kommat flyttas tre steg åt höger: 0,35 → <b>350 ml</b>.</li></ol><p>Kontroll: ml är en liten enhet, så talet ska bli större.</p>',
    discuss: 'Varför är 1 liter 1 000 cm³ men 1 dm² bara 100 cm²? Rita och förklara för någon som tror att det alltid är ×10.',
    init() {
      S.ctrl.innerHTML = '';
      n = slider(S.ctrl, { name: 'antal delar per kant', label: 'Delar per kant', min: 1, max: 10, value: 1, onchange: cube });
      tool = document.createElement('div'); tool.className = 'cm'; tool.hidden = true;
      tool.innerHTML = `<p class="cm-line"><span class="cm-from"></span> = <span class="cm-num"><output></output> <span class="cm-unit"></span></span></p>
        <div class="row cm-btns"><button type="button" class="secondary" data-m="-1" aria-label="Flytta kommat åt vänster">◀ Kommat</button><button type="button" class="secondary" data-m="1" aria-label="Flytta kommat åt höger">Kommat ▶</button></div>
        <p class="cm-moves"></p>`;
      tool.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { if (!task) return; e = Math.max(-8, Math.min(9, e + +b.dataset.m)); showNum(); }));
      S.ctrl.append(tool);
    },
    explore() { cube(); },
    gen(k) {
      const area = k >= 4; const U = area ? AREA : VOL;
      const names = U.steps.flatMap((s, i) => s.map((u) => [u, U.exp[i]]));
      let from, to, d, digits, e0;
      for (;;) {
        [from, to] = [pick(names), pick(names)]; d = from[1] - to[1];
        const same = d === 0 && from[0] !== to[0];
        if (!(Math.abs(d) >= 1 && Math.abs(d) <= 6) && !(k === 3 && same)) continue;
        digits = pick(['2', '3', '4', '5', '6', '7', '8', '12', '15', '25', '35', '45', '75', '125', '375', '24', '48']);
        e0 = ri(-2, 2);
        const m0 = digits.length - 1 + e0, m1 = m0 + d;
        if (m0 >= -2 && m0 <= 4 && m1 >= -3 && m1 <= 6) break;
      }
      const e1 = e0 + d; const t = { area, from: from[0], to: to[0], digits, e0, e1, d };
      const note = area ? ' Varje steg på areatrappan är ×100: en kvadrat med sidan 1 dm = 10 cm rymmer 10 · 10 = 100 cm².'
        : (Math.abs(d) >= 3 && [from[0], to[0]].some((u) => u === 'm³' || u === 'dm³' || u === 'liter')) ? ' Ett steg i kubik är ×1000: 10 · 10 · 10.' : '';
      return { ...t,
        q: `Skriv <b>${dec(digits, e0)} ${from[0]}</b> i <b>${to[0]}</b>. Flytta kommat.`,
        test: () => e === e1,
        right: `${dec(digits, e0)} ${from[0]} = ${dec(digits, e1)} ${to[0]}.`,
        wrong: () => {
          const m = e - e0;
          if (m === 0) return 'Du har inte flyttat kommat.';
          const dir = Math.sign(m) !== Math.sign(d) && d !== 0 ? ' Åt fel håll: till en mindre enhet blir talet större – och tvärtom.' : '';
          return `Du har flyttat kommat ${Math.abs(m)} steg åt ${m > 0 ? 'höger' : 'vänster'} (${m > 0 ? '×' : '÷'} ${dec('1', Math.abs(m))}).${dir}`;
        },
        sol: d === 0 ? `${from[0]} och ${to[0]} är samma sak, så kommat stannar: ${dec(digits, e0)} ${from[0]} = <b>${dec(digits, e1)} ${to[0]}</b>.`
          : `1 ${from[0]} = ${dec('1', d)} ${to[0]}.${note} Kommat flyttas ${Math.abs(d)} steg åt ${d > 0 ? 'höger' : 'vänster'}: ${dec(digits, e0)} ${from[0]} = <b>${dec(digits, e1)} ${to[0]}</b>.`,
        checkLabel: 'Klar – kontrollera',
        reveal: () => { e = e1; showNum(); } };
    },
    setup(t) {
      task = t; mode = 'task'; e = t.e0; n.show(false); tool.hidden = false;
      tool.querySelector('.cm-from').textContent = `${dec(t.digits, t.e0)} ${t.from}`;
      tool.querySelector('.cm-unit').textContent = t.to;
      ladder(); showNum(); S.read.innerHTML = '';
      void mode;
    },
  };
};

// ---------- Station 3: Basyta × höjd (prism and cylinder) ----------
FACTORY.bh = (S) => {
  let sl; let shape = 'cyl'; let showV = true; let fixed = null; let chips;
  const st = () => fixed || { r: sl.r.v, h: sl.h.v, b: sl.b.v, th: sl.th.v, l: sl.l.v };
  const draw = () => {
    const v = st(); let g = '';
    if (shape === 'cyl') {
      const { r, h } = v; const bot = 21, top = bot - h, ry = Math.max(0.35, r * 0.3);
      g += `<ellipse cx="0" cy="${bot}" rx="${r}" ry="${ry}" fill="${ORANGE}"/>` +
        `<path d="M${-r} ${top}V${bot}A${r} ${ry} 0 0 0 ${r} ${bot}V${top}Z" fill="${BLUE}" fill-opacity=".45" stroke="${INK}" stroke-width=".14"/>` +
        `<ellipse cx="0" cy="${top}" rx="${r}" ry="${ry}" fill="${LIGHT}" stroke="${INK}" stroke-width=".14"/>` +
        `<line x1="0" y1="${top}" x2="${r}" y2="${top}" stroke="${INK}" stroke-width=".14" stroke-dasharray=".5 .3"/>` +
        text(r / 2, top - ry - 0.4, 'r', { size: 1.4 }) +
        `<line x1="${r + 1}" y1="${top}" x2="${r + 1}" y2="${bot}" stroke="${INK}" stroke-width=".14"/>` + text(r + 1.5, (top + bot) / 2 + 0.5, 'h', { size: 1.4, anchor: 'start' }) +
        text(0, bot + ry + 1.6, 'basyta', { size: 1.1, fill: '#9a4a10' });
    } else {
      const { b, th, l } = v; const dx = l * 0.42, dy = -l * 0.3; const x0 = -(b + dx) / 2, bot = 20;
      const A = [x0, bot], Bp = [x0 + b, bot], Cp = [x0 + 0.35 * b, bot - th]; const m = (p) => [p[0] + dx, p[1] + dy];
      const poly = (pts, f, o, extra = '') => `<polygon points="${pts.map((p) => p.map((x) => x.toFixed(2)).join(',')).join(' ')}" fill="${f}" fill-opacity="${o}" stroke="${INK}" stroke-width=".14" stroke-linejoin="round" ${extra}/>`;
      g += poly([m(A), m(Bp), m(Cp)], 'none', 0, 'stroke-dasharray=".4 .3"') + poly([A, Bp, m(Bp), m(A)], BLUE, 0.3) + poly([A, Cp, m(Cp), m(A)], BLUE, 0.45) +
        poly([Bp, Cp, m(Cp), m(Bp)], BLUE, 0.6) + poly([A, Bp, Cp], ORANGE, 1) +
        `<line x1="${Cp[0]}" y1="${Cp[1]}" x2="${Cp[0]}" y2="${bot}" stroke="${INK}" stroke-width=".14" stroke-dasharray=".5 .3"/>` +
        text(x0 + b / 2, bot + 1.6, 'b', { size: 1.4 }) + text(Cp[0] + 0.4, bot - th / 2 + 0.5, 'h', { size: 1.4, anchor: 'start' }) +
        text(Bp[0] + dx / 2 + 0.8, bot + dy / 2 + 0.9, 'l', { size: 1.4, anchor: 'start' }) + text(x0 - 0.2, bot + 3.1, 'basyta: triangeln', { size: 1.1, anchor: 'start', fill: '#9a4a10' });
    }
    S.stage.innerHTML = `<svg viewBox="${shape === 'cyl' ? '-13 -3.5 26 28' : '-12 2.5 24 21.5'}" role="img" aria-label="${shape === 'cyl' ? 'En cylinder med radien r och höjden h. Basytan är markerad.' : 'Ett prisma med en triangel som basyta.'}">${g}</svg>`;
    if (fixed) { S.read.innerHTML = ''; return; }
    if (shape === 'cyl') {
      const B = PI * v.r ** 2, V = B * v.h;
      S.read.innerHTML = `Basyta = π · r² = π · ${nf(v.r, 1)}² ≈ <b>${nf(B, 1)} cm²</b><br>Volym = basyta · höjd ` +
        (showV ? `≈ ${nf(B, 1)} · ${v.h} ≈ <b>${nf(V, 0)} cm³</b> = ${nf(V / 1000, 2)} liter` : '= ? – räkna själv');
    } else {
      const B = v.b * v.th / 2, V = B * v.l;
      S.read.innerHTML = `Basyta = b · h / 2 = ${v.b} · ${v.th} / 2 = <b>${nf(B, 1)} cm²</b><br>Volym = basyta · längd ` +
        (showV ? `= ${nf(B, 1)} · ${v.l} = <b>${nf(V, 1)} cm³</b>` : '= ? – räkna själv');
    }
  };
  const setShape = (s) => {
    shape = s; chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.s === s)));
    sl.r.show(s === 'cyl'); sl.h.show(s === 'cyl'); sl.b.show(s === 'pri'); sl.th.show(s === 'pri'); sl.l.show(s === 'pri'); draw();
  };
  const T = ['cylBuild', 'priCalc', 'cylCalc', 'priBuild', 'cylLiter', 'priCalc'];
  return {
    n: 6,
    intro: 'Både prismor och cylindrar har samma bas hela vägen upp. Byt form och dra i reglagen: volymen är alltid <b>basyta · höjd</b>.',
    learned: 'använda volym = basyta · höjd för prismor och cylindrar, och du vet att cylinderns basyta är π · r².',
    predict: { q: 'En cylinder har radien 3 cm och höjden 10 cm. Om radien dubblas till 6 cm – hur många gånger mer rymmer den?',
      opts: ['2 gånger', '4 gånger', '8 gånger'], right: '4 gånger',
      show: () => { setShape('cyl'); sl.h.set(10); sl.r.set(6); showV = true; draw(); return 'Basytan π · r² växer åt två håll: 6² = 36 = 4 · 3². Volymen går från ≈ 283 cm³ till ≈ 1 131 cm³.'; } },
    example: '<p>En burk har diametern 8 cm och höjden 12 cm. Hur mycket rymmer den?</p><ol><li>Radien är halva diametern: r = 4 cm.</li><li>Basytan: π · 4² = 16π ≈ 50,3 cm².</li><li>Volymen: 50,3 · 12 ≈ 603 cm³ ≈ <b>6 dl</b>.</li></ol>',
    discuss: 'En burk får dubbelt så stor radie men halva höjden. Rymmer den mer, mindre eller lika mycket som förut? Förklara utan att räkna exakt.',
    init() {
      S.ctrl.innerHTML = '<div class="row chips"><button type="button" class="chip" data-s="cyl" aria-pressed="true">Cylinder</button><button type="button" class="chip" data-s="pri" aria-pressed="false">Prisma</button></div>';
      chips = [...S.ctrl.querySelectorAll('.chip')]; chips.forEach((c) => c.addEventListener('click', () => setShape(c.dataset.s)));
      sl = { r: slider(S.ctrl, { name: 'radien', label: 'r', min: 1, max: 10, step: 0.1, dec: 1, value: 3, unit: 'cm', onchange: draw }),
        h: slider(S.ctrl, { name: 'höjden', label: 'h', min: 1, max: 20, value: 10, unit: 'cm', onchange: draw }),
        b: slider(S.ctrl, { name: 'triangelns bas', label: 'b', min: 1, max: 10, value: 6, unit: 'cm', onchange: draw }),
        th: slider(S.ctrl, { name: 'triangelns höjd', label: 'h', min: 1, max: 10, value: 4, unit: 'cm', onchange: draw }),
        l: slider(S.ctrl, { name: 'prismats längd', label: 'l', min: 1, max: 20, value: 10, unit: 'cm', onchange: draw }) };
      setShape('cyl');
    },
    explore() { showV = true; setShape('cyl'); },
    gen(k) {
      const t = T[k];
      if (t === 'cylBuild') {
        let V, h, r; do { V = pick([500, 750, 1000, 1500, 2000]); h = pick([8, 10, 12, 15, 20]); r = Math.sqrt(V / (PI * h)); } while (r < 2.5 || r > 9.5);
        const B = V / h;
        return { shape: 'cyl', vis: ['r'], set: { h, r: 1 }, q: `Gör en cylinder som rymmer <b>${nf(V)} cm³</b> (${nf(V / 1000, 2)} liter). Höjden är <b>${h} cm</b> – välj radien.`,
          test: () => Math.abs(PI * sl.r.v ** 2 * h - V) / V <= 0.06,
          right: () => `π · ${nf(sl.r.v, 1)}² · ${h} ≈ ${nf(PI * sl.r.v ** 2 * h, 0)} cm³ – nära ${nf(V)} cm³.`,
          wrong: () => { const Vr = PI * sl.r.v ** 2 * h; return `Med r = ${nf(sl.r.v, 1)} cm blir volymen ≈ ${nf(Vr, 0)} cm³ – ${Vr > V ? 'för mycket' : 'för lite'}.`; },
          sol: `Basytan måste vara ${nf(V)} / ${h} ≈ ${nf(B, 1)} cm². π · r² ≈ ${nf(B, 1)} ger r² ≈ ${nf(B / PI, 1)}, alltså r ≈ ${nf(r, 1)} cm.`,
          reveal: () => { sl.r.set(Math.round(r * 10) / 10); showV = true; draw(); } };
      }
      if (t === 'priBuild') {
        let b, th; do { b = ri(2, 8); th = ri(2, 8); } while ((b * th) % 2);
        const B = b * th / 2, l = ri(3, 20), V = B * l;
        return { shape: 'pri', vis: ['l'], set: { b, th, l: 1 }, q: `Basytan är en triangel med basen ${b} cm och höjden ${th} cm. Hur långt ska prismat vara för att rymma <b>${V} cm³</b>?`,
          test: () => sl.l.v === l, right: `${B} cm² · ${l} cm = ${V} cm³.`,
          wrong: () => `Med längden ${sl.l.v} cm blir volymen ${B} · ${sl.l.v} = ${B * sl.l.v} cm³.`,
          sol: `Basytan = ${b} · ${th} / 2 = ${B} cm². Längden = volymen / basytan = ${V} / ${B} = ${l} cm.`,
          reveal: () => { sl.l.set(l); showV = true; draw(); } };
      }
      if (t === 'priCalc') {
        let b, th; do { b = ri(2, 9); th = ri(2, 8); } while ((b * th) % 2 || b === th);
        const l = ri(4, 15), B = b * th / 2, V = B * l;
        return { shape: 'pri', fixed: { b, th, l }, q: `Ett prisma har en triangel som basyta: basen ${b} cm, höjden ${th} cm. Prismat är ${l} cm långt. Hur stor är volymen?`,
          opts: opts(`${V} cm³`, [`${2 * V} cm³`, 'Du glömde dela med 2. Triangeln är bara halva rektangeln b · h.'],
            [`${B} cm³`, `${B} cm² är basytan. Den ska gånger längden.`], [`${(b + th) * l} cm³`, 'Basytan ska vara b · h / 2, inte b + h.']),
          right: `Basyta ${b} · ${th} / 2 = ${B} cm², och ${B} · ${l} = ${V} cm³.` };
      }
      if (t === 'cylCalc') {
        const r = ri(2, 6), h = ri(5, 15), useD = Math.random() < 0.5; const V = PI * r * r * h;
        const g = (x) => `≈ ${nf(x, 0)} cm³`;
        return { shape: 'cyl', fixed: { r, h }, q: `En cylinder har ${useD ? `diametern <b>${2 * r} cm</b>` : `radien <b>${r} cm</b>`} och höjden <b>${h} cm</b>. Hur stor är volymen?`,
          opts: opts(g(V), [g(PI * 4 * r * r * h), useD ? `Du räknade med diametern ${2 * r} cm som radie. Radien är hälften: ${r} cm.` : 'Du räknade med diametern (2 · r). I formeln står radien.'],
            [g(2 * PI * r * h), '2 · π · r · h är mantelarean – den böjda sidan, i cm².'], [g(r * r * h), 'Du glömde π. Basytan är π · r².']),
          right: `${useD ? `r = ${r} cm. ` : ''}π · ${r}² · ${h} ≈ ${nf(PI * r * r, 1)} · ${h} ≈ ${nf(V, 0)} cm³.` };
      }
      // cylLiter: a barrel measured in dm gives litres directly
      const r = pick([2, 2.5, 3]), h = ri(5, 9); const V = PI * r * r * h;
      return { shape: 'cyl', fixed: { r: r * 2, h: h * 2 }, q: `En tunna har formen av en cylinder: radien ${nf(r, 1)} dm och höjden ${h} dm. Hur många liter rymmer den?`,
        opts: opts(`≈ ${nf(V, 0)} liter`, [`≈ ${nf(V * 1000, 0)} liter`, 'Måtten är i dm, så volymen blir i dm³ – och 1 dm³ = 1 liter. Du behöver inte gånga med 1 000.'],
          [`≈ ${nf(V / 10, 0)} liter`, '1 dm³ = 1 liter, inte 10 liter.'], [`≈ ${nf(r * r * h, 0)} liter`, 'Du glömde π i basytan π · r².']),
        right: `π · ${nf(r, 1)}² · ${h} ≈ ${nf(V, 0)} dm³, och 1 dm³ = 1 liter.` };
    },
    setup(task) {
      fixed = task.fixed || null; showV = !task.vis && !task.fixed;
      setShape(task.shape);
      if (task.set) for (const [k, v] of Object.entries(task.set)) sl[k].set(v);
      Object.entries(sl).forEach(([k, s]) => s.show(!!task.vis?.includes(k)));
      chips.forEach((c) => { c.parentElement.hidden = true; });
      draw();
    },
  };
};

// ---------- Station 4: Kon och klot (pour and compare with the cylinder) ----------
FACTORY.kk = (S) => {
  let mode = 'cone'; let level = 0; let full = 1; let pours = 0; let anim = 0; let pourBtn;
  const R = 4.5, H = 9, cx = 8, sx = 21, bot = 14.5, top = bot - H, ry = 1.3;
  const draw = () => {
    const wl = bot - level * H; let g = '';
    // water in the cylinder
    if (level > 0) g += `<rect x="${cx - R}" y="${wl}" width="${2 * R}" height="${bot - wl}" fill="${WATER}" fill-opacity=".75"/><ellipse cx="${cx}" cy="${bot}" rx="${R}" ry="${ry}" fill="${WATER}" fill-opacity=".75"/><ellipse cx="${cx}" cy="${wl}" rx="${R}" ry="${ry}" fill="#9fd0f5"/>`;
    g += `<path d="M${cx - R} ${top}V${bot}A${R} ${ry} 0 0 0 ${cx + R} ${bot}V${top}" fill="none" stroke="${INK}" stroke-width=".16"/>` +
      `<path d="M${cx - R} ${bot}A${R} ${ry} 0 0 1 ${cx + R} ${bot}" fill="none" stroke="${INK}" stroke-width=".1" stroke-dasharray=".4 .3"/>` +
      `<ellipse cx="${cx}" cy="${top}" rx="${R}" ry="${ry}" fill="none" stroke="${INK}" stroke-width=".16"/>` +
      `<line x1="${cx}" y1="${top}" x2="${cx + R}" y2="${top}" stroke="${INK}" stroke-width=".12" stroke-dasharray=".4 .3"/>` + text(cx + R / 2, top - ry - 0.35, 'r', { size: 1.2 }) +
      `<line x1="${cx - R - 0.8}" y1="${top}" x2="${cx - R - 0.8}" y2="${bot}" stroke="${INK}" stroke-width=".12"/>` + text(cx - R - 1.2, (top + bot) / 2 + 0.4, 'h', { size: 1.2, anchor: 'end' }) +
      text(cx, bot + ry + 2, 'cylinder', { size: 1.4, weight: 600 });
    const fillOp = full; // how much water the solid still holds (1 = full)
    if (mode === 'cone') {
      g += `<path d="M${sx} ${top}L${sx + R} ${bot}A${R} ${ry} 0 0 1 ${sx - R} ${bot}Z" fill="${ORANGE}" fill-opacity="${0.25 + 0.75 * fillOp}" stroke="${INK}" stroke-width=".16"/>` +
        `<path d="M${sx - R} ${bot}A${R} ${ry} 0 0 1 ${sx + R} ${bot}" fill="none" stroke="${INK}" stroke-width=".1" stroke-dasharray=".4 .3"/>` +
        `<line x1="${sx}" y1="${bot}" x2="${sx + R}" y2="${bot}" stroke="${INK}" stroke-width=".12" stroke-dasharray=".4 .3"/>` + text(sx + R / 2, bot - 0.4, 'r', { size: 1.2 }) +
        `<line x1="${sx}" y1="${top}" x2="${sx}" y2="${bot}" stroke="${INK}" stroke-width=".12" stroke-dasharray=".4 .3"/>` + text(sx - 0.4, (top + bot) / 2 + 1.5, 'h', { size: 1.2, anchor: 'end' }) +
        text(sx, bot + ry + 2, 'kon', { size: 1.4, weight: 600 });
    } else {
      const cy = (top + bot) / 2;
      g += `<circle cx="${sx}" cy="${cy}" r="${R}" fill="${ORANGE}" fill-opacity="${0.25 + 0.75 * fillOp}" stroke="${INK}" stroke-width=".16"/>` +
        `<path d="M${sx - R} ${cy}A${R} ${ry} 0 0 0 ${sx + R} ${cy}" fill="none" stroke="${INK}" stroke-width=".1"/>` +
        `<line x1="${sx}" y1="${cy}" x2="${sx + R}" y2="${cy}" stroke="${INK}" stroke-width=".12" stroke-dasharray=".4 .3"/>` + text(sx + R / 2, cy - 0.4, 'r', { size: 1.2 }) +
        text(sx, bot + ry + 2, 'klot', { size: 1.4, weight: 600 });
    }
    if (level > 1.001) g += text(cx, top - 1.6, 'rinner över!', { size: 1.1, fill: '#b03a10' });
    S.stage.innerHTML = `<svg viewBox="0 0 30 19.5" role="img" aria-label="En cylinder och ${mode === 'cone' ? 'en kon' : 'ett klot'} med samma radie och höjd. Cylindern är fylld till ${Math.round(Math.min(level, 1) * 100)} procent.">${g}</svg>`;
  };
  const frac = () => { const t = Math.round(level * 3); return level >= 0.999 && level <= 1.001 ? 'full' : t === 0 ? 'tom' : `fylld till ${t}/3`; };
  const tween = (to, done) => {
    const from = level; const t0 = performance.now(); const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    cancelAnimationFrame(anim);
    const stepf = (now) => { const p = reduce ? 1 : Math.min(1, (now - t0) / 700); level = from + (to - from) * p; full = 1 - p; draw(); if (p < 1) anim = requestAnimationFrame(stepf); else { full = 1; draw(); done?.(); } };
    anim = requestAnimationFrame(stepf);
  };
  const pour = (done) => {
    const add = mode === 'cone' ? 1 / 3 : 2 / 3; pours++;
    tween(level + add, () => {
      S.read.innerHTML = mode === 'cone' ? `Hällt: <b>${pours} ${pours === 1 ? 'kon' : 'koner'}</b> – cylindern är ${frac()}.` : 'Klotets vatten fyller <b>2/3</b> av cylindern.';
      done?.();
    });
  };
  const show = (m) => { mode = m; level = 0; pours = 0; full = 1; draw(); };
  const T = ['predCone', 'predSphere', 'coneCalc', 'sphereCalc', 'coneMl', 'sphereD'];
  return {
    n: 6,
    intro: 'Konen och klotet har samma radie som cylindern, och lika hög höjd. Hur mycket rymmer de jämfört med cylindern? Först gissar du – sedan häller du och ser.',
    learned: 'en kon rymmer en tredjedel och ett klot två tredjedelar av cylindern runt dem, och du kan räkna volymen av kon och klot.',
    example: '<p>En kon har radien 3 cm och höjden 8 cm.</p><ol><li>Cylindern runt den: π · 3² · 8 = 72π ≈ 226 cm³.</li><li>Konen är en tredjedel: 72π / 3 = 24π ≈ <b>75 cm³</b>.</li></ol><p>Ett klot med r = 3 cm: 4 · π · 3³ / 3 = 36π ≈ 113 cm³.</p>',
    discuss: 'En glasstrut och en glasskula har samma radie, och struten är lika hög som kulans diameter. Vilken rymmer mest – och hur många gånger mer? Använd det du hällde.',
    init() {
      S.ctrl.innerHTML = '<div class="row"><button type="button" class="secondary" id="kk-pour">Häll en gång till</button><button type="button" class="ghost" id="kk-empty">Töm cylindern</button></div>';
      pourBtn = S.ctrl.firstElementChild; pourBtn.hidden = true;
      $('kk-pour').onclick = () => pour(); $('kk-empty').onclick = () => { level = 0; pours = 0; draw(); S.read.textContent = ''; };
      this_stop(() => cancelAnimationFrame(anim));
      show('cone');
    },
    gen(k) {
      const t = T[k];
      if (t === 'predCone') {
        return { solid: 'cone', q: 'Hur många fulla koner behövs för att fylla cylindern? Gissa – sedan häller vi.',
          opts: opts('3', ['2', 'Två räcker inte: varje kon fyller bara en tredjedel.'], ['4', 'Fyra blir för många – den fjärde rinner över.'], ['π ≈ 3,14', 'Nära, men det blir exakt 3.']),
          right: 'Exakt 3. Därför är konens volym π · r² · h / 3 – en tredjedel av cylinderns.',
          after: () => { level = 0; pours = 0; pour(() => pour(() => pour(() => { pourBtn.hidden = false; }))); } };
      }
      if (t === 'predSphere') {
        return { solid: 'sphere', q: 'Klotet passar precis i cylindern: samma radie, och cylinderns höjd är klotets diameter. Hur stor del av cylindern fyller klotet?',
          opts: opts('2/3', ['1/2', 'Hälften är för lite – klotet fyller mer än så.'], ['3/4', 'Tre fjärdedelar är för mycket.'], ['1/3', 'En tredjedel gäller konen. Klotet är större än konen.']),
          right: 'Två tredjedelar. Cylindern rymmer π · r² · 2r = 2 · π · r³, och 2/3 av det är 4 · π · r³ / 3 – klotets formel.',
          after: () => { level = 0; pours = 0; pour(); } };
      }
      if (t === 'coneCalc') {
        const r = ri(2, 6), h = pick([6, 9, 12, 15]); const V = PI * r * r * h / 3; const g = (x) => `≈ ${nf(x, 0)} cm³`;
        return { solid: 'cone', q: `En kon har radien <b>${r} cm</b> och höjden <b>${h} cm</b>. Hur stor är volymen?`,
          opts: opts(g(V), [g(3 * V), 'Det är cylinderns volym. Konen rymmer en tredjedel av den.'], [g(1.5 * V), 'Det behövs tre koner för att fylla cylindern, inte två – dela med 3.'], [g(PI * r * h / 3), 'Basytan är π · r² – du glömde kvadrera radien.']),
          right: `π · ${r}² · ${h} / 3 ≈ ${nf(V, 0)} cm³.` };
      }
      if (t === 'sphereCalc') {
        const r = pick([2, 3, 4, 5, 6, 10]); const V = 4 * PI * r ** 3 / 3; const g = (x, u = 'cm³') => `≈ ${nf(x, 0)} ${u}`;
        return { solid: 'sphere', q: `Ett klot har radien <b>${r} cm</b>. Hur stor är volymen?`,
          opts: opts(g(V), [g(4 * PI * r * r, 'cm³'), '4 · π · r² är klotets area – ytan, i cm². Volymen har r³.'], [g(4 * PI * r ** 3), 'Du glömde dela med 3: V = 4 · π · r³ / 3.'], [g(4 * PI * r * r / 3), 'Radien ska upphöjas till 3 – volym har tre dimensioner.']),
          right: `4 · π · ${r}³ / 3 = 4 · π · ${r ** 3} / 3 ≈ ${nf(V, 0)} cm³.` };
      }
      if (t === 'coneMl') {
        const r = pick([2.5, 3]), h = pick([10, 12]); const V = PI * r * r * h / 3;
        return { solid: 'cone', q: `En glasstrut är en kon med radien ${nf(r, 1)} cm och höjden ${h} cm. Hur många ml glass ryms i struten (utan kulan ovanpå)?`,
          opts: opts(`≈ ${nf(V, 0)} ml`, [`≈ ${nf(3 * V, 0)} ml`, 'Det är en cylinder med samma mått. Konen rymmer en tredjedel.'],
            [`≈ ${nf(V / 1000, 2)} ml`, 'Det är i liter. 1 cm³ = 1 ml, så talet ändras inte.'], [`≈ ${nf(V * 10, 0)} ml`, '1 cm³ = 1 ml, inte 10 ml.']),
          right: `π · ${nf(r, 1)}² · ${h} / 3 ≈ ${nf(V, 0)} cm³, och 1 cm³ = 1 ml.` };
      }
      // sphereD: a ball given by its diameter, in litres
      const d = pick([20, 22, 24, 30]), r = d / 2; const V = 4 * PI * r ** 3 / 3; const l = (x) => `≈ ${nf(x / 1000, 1)} liter`;
      return { solid: 'sphere', q: `En boll har diametern <b>${d} cm</b>. Ungefär hur många liter luft finns i den?`,
        opts: opts(l(V), [l(4 * PI * d ** 3 / 3), `Du räknade med diametern som radie. Radien är hälften: ${r} cm.`],
          [`≈ ${nf(V, 0)} liter`, 'Det är antalet cm³. 1 liter = 1 000 cm³.'], [l(V * 10), '1 liter = 1 000 cm³, inte 100 cm³.']),
        right: `r = ${r} cm. 4 · π · ${r}³ / 3 ≈ ${nf(V, 0)} cm³ ≈ ${nf(V / 1000, 1)} liter.` };
    },
    setup(task) { cancelAnimationFrame(anim); show(task.solid); pourBtn.hidden = true; S.read.innerHTML = ''; },
  };
};

// ---------- Station 5: Skala (length ×k, area ×k², volume ×k³) ----------
FACTORY.sk = (S) => {
  let k; let showAll = true;
  const draw = () => {
    const m = k.v; const small = iso(1, 1, 1, { ox: -6.4, oy: 3.6, col: ['#fde0c4', ORANGE, '#d9823c'] }); const big = iso(m, m, m, { ox: 1.4, oy: 4.6 - m });
    S.stage.innerHTML = `<svg viewBox="-8.6 -6.4 15.6 12.6" role="img" aria-label="En liten kub med kanten 1 och en stor kub med kanten ${m}, byggd av ${m ** 3} små kuber">${small.svg}${big.svg}` +
      text(-6.4, 5.6, 'kant 1', { size: 0.75 }) + text(1.4, 5.85, `kant ${m}`, { size: 0.75 }) + '</svg>';
    S.read.innerHTML = showAll
      ? `Kanten <b>×${m}</b> &nbsp;·&nbsp; en sidas area <b>×${m * m}</b> (${m}·${m}) &nbsp;·&nbsp; volymen <b>×${m ** 3}</b> (${m}·${m}·${m})`
      : `Kanten ×${m}. Arean och volymen – räkna själv.`;
  };
  const T = ['buildV', 'predV', 'buildA', 'inverse', 'modelV', 'drawingA'];
  const times = (n) => (n === 1 ? 'lika' : `${n} gånger`);
  return {
    n: 6,
    intro: 'Förstora kuben med reglaget. Kanten blir k gånger längre – men vad händer med arean och volymen?',
    learned: 'när längderna blir k gånger större blir arean k² och volymen k³ gånger större – och du kan använda det för modeller och ritningar i skala.',
    predict: { q: 'Kanten på en kub blir 3 gånger så lång. Hur många små kuber behövs för att bygga den stora kuben?',
      opts: ['3', '9', '27'], right: '27',
      show: () => { k.set(3); showAll = true; draw(); return '3 · 3 · 3 = 27. Kanten ×3, en sida ×9, volymen ×27.'; } },
    example: '<p>En leksaksbil i skala 1:10 är 40 cm lång.</p><ol><li>Längd ×10: den riktiga bilen är 400 cm = 4 m.</li><li>Area ×10² = ×100: en dörr på 1,5 dm² i modellen är 150 dm² = 1,5 m².</li><li>Volym ×10³ = ×1 000: 3 liter i modellen motsvarar 3 000 liter = <b>3 m³</b>.</li></ol>',
    discuss: 'En jätte som är 10 gånger så lång som du skulle väga ungefär 1 000 gånger så mycket, men tvärsnittet av hans ben blir bara 100 gånger så stort. Skulle benen hålla? Vad säger det om jättar på film?',
    init() { S.ctrl.innerHTML = ''; k = slider(S.ctrl, { name: 'förstoringen', label: 'Förstoring k', min: 1, max: 5, value: 2, onchange: draw }); draw(); },
    explore() { showAll = true; draw(); },
    gen(i) {
      const t = T[i];
      if (t === 'buildV' || t === 'buildA') {
        const m = ri(2, 5); const vol = t === 'buildV'; const f = vol ? m ** 3 : m * m;
        return { build: true, q: `Ställ in en kub vars ${vol ? 'volym' : 'sida har en area som'} är <b>${f} gånger</b> så stor som den lilla kubens.`,
          test: () => k.v === m, right: `Kanten ×${m} ger ${vol ? `volymen ${m}·${m}·${m}` : `arean ${m}·${m}`} = ${f} gånger så stor.`,
          wrong: () => `Med kanten ×${k.v} blir ${vol ? 'volymen' : 'arean'} ${times(vol ? k.v ** 3 : k.v ** 2)} så stor.`,
          sol: `Vilket tal ${vol ? 'gånger sig självt tre gånger' : 'gånger sig självt'} blir ${f}? ${vol ? `${m} · ${m} · ${m}` : `${m} · ${m}`} = ${f}, så kanten ska vara ×${m}.`,
          reveal: () => { k.set(m); showAll = true; draw(); } };
      }
      if (t === 'predV') {
        const m = pick([2, 3, 4, 10]); const w = { 2: 'dubblas', 3: 'tredubblas', 4: 'fyrdubblas', 10: 'blir tio gånger så långa' }[m];
        return { show: Math.min(m, 5), q: `Alla mått på en kartong ${w}. Hur många gånger mer rymmer den?`,
          opts: opts(`${nf(m ** 3)} gånger`, [`${m} gånger`, `Längden blir ${m} gånger – men volymen växer åt tre håll.`], [`${nf(m * m)} gånger`, `${m * m} gånger gäller arean (två riktningar). Volymen har tre.`], [`${3 * m} gånger`, `Det är inte ${m} + ${m} + ${m} utan ${m} · ${m} · ${m}.`]),
          right: `${m} · ${m} · ${m} = ${nf(m ** 3)}.` };
      }
      if (t === 'inverse') {
        const m = ri(2, 5); const f = m ** 3;
        return { show: m, q: `En kub förstoras så att volymen blir <b>${f} gånger</b> så stor. Hur många gånger längre blir kanten?`,
          opts: opts(`${m} gånger`, [`${m * m} gånger`, `${m * m} · ${m * m} · ${m * m} blir alldeles för mycket.`], [`${nf(f / 3, 1)} gånger`, 'Dela inte med 3 – leta efter ett tal som gånger sig självt tre gånger blir volymfaktorn.'], [`${m + 1} gånger`, `${m + 1} · ${m + 1} · ${m + 1} = ${(m + 1) ** 3}, inte ${f}.`]),
          right: `${m} · ${m} · ${m} = ${f}.` };
      }
      if (t === 'modelV') {
        const s = pick([2, 5, 10]); const v = pick([2, 3, 4]); const big = v * s ** 3;
        const lit = (x) => `${nf(x)} liter`;
        return { show: Math.min(s, 5), q: `En modell av en vattentank är byggd i skala 1:${s}. Modellen rymmer ${v} liter. Hur mycket rymmer den riktiga tanken?`,
          opts: opts(lit(big), [lit(v * s), `Längderna är ×${s}, men volymen är ×${s}·${s}·${s} = ${nf(s ** 3)}.`], [lit(v * s * s), `×${s * s} gäller arean. Volymen är ×${nf(s ** 3)}.`], [lit(v * 3 * s), `Volymen blir inte ×3·${s} utan ×${s}·${s}·${s}.`]),
          right: `Volymen ×${s}³ = ×${nf(s ** 3)}: ${v} · ${nf(s ** 3)} = ${nf(big)} liter${big >= 1000 ? ` = ${nf(big / 1000)} m³` : ''}.` };
      }
      // drawingA: an area on a drawing in scale
      const s = pick([50, 100]); const a = s === 50 ? pick([8, 12, 16, 24]) : pick([6, 9, 12, 15]); const realM2 = a * s * s / 10000;
      const m2 = (x) => `${nf(x, 2)} m²`;
      return { show: 2, q: `På en ritning i skala 1:${s} har ett rum arean ${a} cm². Hur stor är golvarean i verkligheten?`,
        opts: opts(m2(realM2), [m2(a * s / 10000), `Både längden och bredden förstoras ${s} gånger, så arean blir ×${s}·${s}.`], [m2(a * s * s / 100), '1 m² = 10 000 cm², inte 100 cm².'], [m2(a * s / 100), `Arean ska vara ×${s}·${s} = ×${nf(s * s)}, och 1 m² = 10 000 cm².`]),
        right: `${a} cm² · ${s}² = ${nf(a * s * s)} cm² = ${nf(realM2, 2)} m² (1 m² = 10 000 cm²).` };
    },
    setup(task) {
      showAll = false; k.show(!!task.build); k.set(task.build ? 1 : task.show || 2); draw();
      if (!task.build) S.read.innerHTML = '';
    },
  };
};

// ---------- Station 6: Uppskatta (estimates and reasonable answers) ----------
// Every item gives its measures, so the answer follows from them; ov is the rough estimate (överslag).
const THINGS = [
  { s: 'Vattnet i ett badkar', d: '150 cm långt, 60 cm brett, vattnet 40 cm djupt', unit: 'liter', v: 360, ov: '15 dm · 6 dm · 4 dm = 360 dm³ = 360 liter.' },
  { s: 'Ett akvarium', d: '60 cm × 30 cm × 35 cm', unit: 'liter', v: 63, ov: '6 dm · 3 dm · 3,5 dm = 63 dm³ = 63 liter.' },
  { s: 'Ett mjölkpaket', d: '7 cm × 7 cm × 20 cm', unit: 'ml', v: 980, ov: '7 · 7 · 20 ≈ 50 · 20 = 1 000 cm³ ≈ 1 000 ml.' },
  { s: 'Luften i ett klassrum', d: '8 m × 7 m, 3 m i takhöjd', unit: 'm³', v: 168, ov: '8 · 7 · 3 = 168 m³.' },
  { s: 'Vattnet i en simbassäng', d: '25 m × 12,5 m, 2 m djup', unit: 'm³', v: 625, ov: '25 · 12,5 · 2 = 25 · 25 = 625 m³.' },
  { s: 'En vattenflaska (cylinder)', d: 'radie 3,5 cm, höjd 20 cm', unit: 'ml', v: PI * 3.5 ** 2 * 20, ov: 'π ≈ 3: 3 · 3,5² · 20 ≈ 3 · 12 · 20 = 720 cm³ ≈ 700 ml.' },
  { s: 'En hink (cylinder)', d: 'radie 13 cm, höjd 25 cm', unit: 'liter', v: PI * 13 ** 2 * 25 / 1000, ov: 'π ≈ 3: 3 · 170 · 25 ≈ 12 750 cm³ ≈ 13 liter.' },
  { s: 'Luften i en basketboll', d: 'diameter 24 cm', unit: 'liter', v: 4 * PI * 12 ** 3 / 3000, ov: 'r = 12 cm, π ≈ 3: 4 · 3 · 12³ / 3 = 4 · 1 728 ≈ 6 900 cm³ ≈ 7 liter.' },
  { s: 'Ett kylskåp (insidan)', d: '50 cm × 45 cm × 140 cm', unit: 'liter', v: 315, ov: '5 dm · 4,5 dm · 14 dm ≈ 5 · 4,5 · 14 = 315 liter.' },
  { s: 'En mobiltelefon', d: '15 cm × 7 cm × 0,8 cm', unit: 'cm³', v: 84, ov: '15 · 7 · 0,8 ≈ 105 · 0,8 ≈ 84 cm³.' },
  { s: 'En container', d: '6 m × 2,4 m × 2,4 m', unit: 'm³', v: 6 * 2.4 * 2.4, ov: '2,4 · 2,4 ≈ 6, och 6 · 6 = 36 m³.' },
  { s: 'En sockerbit (kub)', d: 'kanten 1,5 cm', unit: 'cm³', v: 1.5 ** 3, ov: '1,5 · 1,5 · 1,5 ≈ 2,25 · 1,5 ≈ 3,4 cm³.' },
  { s: 'En kaffekopp (cylinder)', d: 'radie 4 cm, höjd 8 cm', unit: 'ml', v: PI * 16 * 8, ov: 'π ≈ 3: 3 · 16 · 8 ≈ 380 cm³ ≈ 4 dl.' },
  { s: 'En fotbollsplan', d: '105 m × 68 m', unit: 'm²', v: 105 * 68, ov: '100 · 70 = 7 000 m².' },
  { s: 'En tegelsten', d: '25 cm × 12 cm × 6,5 cm', unit: 'cm³', v: 25 * 12 * 6.5, ov: '25 · 12 = 300, och 300 · 6,5 ≈ 2 000 cm³.' },
  { s: 'En snögubbe av tre klot', d: 'diametrarna 60 cm, 40 cm och 30 cm', unit: 'liter', v: 4 * PI * (30 ** 3 + 20 ** 3 + 15 ** 3) / 3000, ov: 'π ≈ 3 ger V ≈ 4 · r³: 4 · (27 000 + 8 000 + 3 375) ≈ 150 000 cm³ = 150 liter.' },
  { s: 'Glassen i en strut (kon)', d: 'radie 2,5 cm, höjd 12 cm', unit: 'ml', v: PI * 2.5 ** 2 * 12 / 3, ov: 'π ≈ 3: 3 · 6,25 · 12 / 3 ≈ 75 cm³ = 75 ml.' },
  { s: 'En pizza', d: 'diameter 30 cm', unit: 'cm²', v: PI * 15 ** 2, ov: 'r = 15 cm, π ≈ 3: 3 · 225 ≈ 675 cm².' },
];
FACTORY.up = (S) => {
  let deck = shuffle(THINGS); let item; let lo = 0; let guess = 1; let marks = {}; let box; let inp; let out;
  const pos = (x) => 6 + 88 * (Math.log10(x) - lo) / 4;
  const draw = () => {
    let g = `<line x1="6" y1="15" x2="94" y2="15" stroke="${INK}" stroke-width=".6"/>`;
    for (let p = Math.ceil(lo); p <= lo + 4; p++) {
      const x = pos(10 ** p); g += `<line x1="${x}" y1="12.5" x2="${x}" y2="17.5" stroke="${INK}" stroke-width=".5"/>` + text(x, 23.5, nf(10 ** p, 3), { size: 4.2, weight: 600 });
      for (let q = 2; q < 10; q++) { const xx = pos(q * 10 ** p); if (xx < 94) g += `<line x1="${xx}" y1="13.6" x2="${xx}" y2="16.4" stroke="${INK}" stroke-width=".25"/>`; }
    }
    for (const [key, m] of Object.entries(marks)) {
      const x = Math.max(6, Math.min(94, pos(m.v)));
      g += key === 'right' ? `<path d="M${x} 16.2l-2.2 3.6h4.4z" fill="#1f8a6f"/>` + text(Math.max(14, Math.min(86, x)), 29.5, `✓ ≈ ${sig(m.v)}`, { size: 4.2, fill: '#1f8a6f' })
        : `<path d="M${x} 13.8l-2.2 -3.6h4.4z" fill="#e07b2a"/>` + text(Math.max(18, Math.min(82, x)), 8.2, `${m.label} ${sig(m.v)}`, { size: 4.2, fill: '#9a4a10' });
    }
    S.stage.innerHTML = `<svg viewBox="0 0 100 31" role="img" aria-label="En logaritmisk skala i ${item ? item.unit : ''} där uppskattningen visas">${g}</svg><p class="cap">Varje streck med tal är tio gånger mer än det förra.</p>`;
  };
  const fromT = (t) => 10 ** (lo + 4 * t / 400);
  const showGuess = () => { guess = round2(fromT(+inp.value)); out.textContent = `${nf(guess, 3)} ${item.unit}`; marks.guess = { v: guess, label: 'du:' }; draw(); };
  const T = ['est', 'est', 'rim', 'est', 'rim', 'est'];
  return {
    n: 6,
    intro: null,
    learned: 'göra överslag med avrundade mått och π ≈ 3, och avgöra om ett svar är rimligt – ett svar som är 1 000 gånger för stort är ofta ett enhetsfel.',
    example: '<p>Ett badkar är 160 cm × 70 cm, och vattnet är 45 cm djupt. Ungefär hur många liter?</p><ol><li>Gör om till dm: 16 dm · 7 dm · 4,5 dm.</li><li>Avrunda: 16 · 7 = 112 ≈ 110, och 110 · 4,5 ≈ 500.</li><li>dm³ = liter: ungefär <b>500 liter</b> (exakt 504).</li></ol>',
    discuss: 'När räcker ett överslag, och när behövs ett exakt svar? Ge ett exempel på var – och ett exempel där ett enhetsfel skulle bli dyrt.',
    init() {
      S.ctrl.innerHTML = '';
      box = document.createElement('div'); box.className = 'sl stack';
      box.innerHTML = '<span class="sl-l">Din uppskattning: <b></b></span><span class="sl-r"><button type="button" class="pm" aria-label="Minska uppskattningen">−</button><input type="range" min="0" max="400" step="1" value="200" aria-label="Din uppskattning"><button type="button" class="pm" aria-label="Öka uppskattningen">+</button></span>';
      inp = box.querySelector('input'); out = box.querySelector('b');
      inp.addEventListener('input', showGuess);
      const [mi, pl] = box.querySelectorAll('.pm');
      mi.onclick = () => { inp.value = Math.max(0, +inp.value - 2); showGuess(); }; pl.onclick = () => { inp.value = Math.min(400, +inp.value + 2); showGuess(); };
      S.ctrl.append(box);
    },
    gen(k) {
      if (!deck.length) deck = shuffle(THINGS);
      const it = deck.pop(); const t = T[k];
      if (t === 'est') {
        return { item: it, est: true, q: `<b>${it.s}</b>: ${it.d}. Dra till din uppskattning i <b>${it.unit}</b> – ett överslag räcker.`,
          test: () => Math.abs(Math.log10(guess / it.v)) <= Math.log10(1.3),
          right: `Exakt ≈ ${sig(it.v)} ${it.unit}. ${it.ov}`,
          wrong: () => { const r = guess / it.v; return `${nf(guess, 3)} ${it.unit} är ungefär ${nf(r > 1 ? r : 1 / r, r > 1.9 || r < 0.53 ? 0 : 1)} gånger för ${r > 1 ? 'mycket' : 'lite'}.`; },
          sol: `${it.ov} Exakt ≈ ${sig(it.v)} ${it.unit}.`,
          reveal: () => { marks.right = { v: it.v }; draw(); },
          after: () => { marks.right = { v: it.v }; draw(); } };
      }
      const f = pick([1, 1, 1000, 0.001, 100, 10]); const claim = round2(it.v * f); const ok = f === 1;
      const off = f > 1 ? `${nf(f)} gånger för stort` : `${nf(1 / f)} gånger för litet`;
      return { item: it, claim, q: `<b>${it.s}</b>: ${it.d}. En elev har räknat och fått <b>${sig(claim)} ${it.unit}</b>. Är det rimligt?`,
        opts: [{ t: 'Rimligt', ok, why: `Ett överslag ger ungefär ${sig(it.v)} ${it.unit}. Svaret är ${off} – ofta ett fel i enhetsbytet.` },
          { t: 'Orimligt', ok: !ok, why: `Det är faktiskt rimligt: ${it.ov}` }],
        right: ok ? `Rimligt: ${it.ov}` : `Svaret är ${off}. ${it.ov}`,
        after: () => { marks.right = { v: it.v }; draw(); } };
    },
    setup(task) {
      item = task.item; marks = {};
      lo = Math.log10(item.v) - 2 + (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.4);
      box.hidden = !task.est;
      if (task.est) { inp.value = 200; showGuess(); } else { marks.claim = { v: task.claim, label: 'elevens svar:' }; lo = Math.min(Math.log10(item.v), Math.log10(task.claim)) - 0.5; draw(); }
    },
  };
};

// ---------- The quiz: mixed, with a why for every wrong answer ----------
const BANK = [
  ['Hur många liter är 1 m³?', '1 000 liter', ['100 liter', '1 m = 10 dm, så 1 m³ = 10 · 10 · 10 dm³ – tre riktningar.'], ['10 liter', '1 m³ är en kub med kanten 10 dm: 10 · 10 · 10 = 1 000 dm³.'], ['10 000 liter', 'För mycket: 10 · 10 · 10 = 1 000.'], '1 m³ = 1 000 dm³ = 1 000 liter.'],
  ['Hur många cm³ är 1 liter?', '1 000 cm³', ['100 cm³', '1 liter = 1 dm³ = 10 · 10 · 10 cm³.'], ['10 cm³', '1 dm = 10 cm i varje riktning: 10 · 10 · 10.'], ['10 000 cm³', 'För mycket: 10 · 10 · 10 = 1 000.'], '1 liter = 1 dm³ = 1 000 cm³.'],
  ['1 ml är lika mycket som …', '1 cm³', ['1 dm³', '1 dm³ är 1 liter = 1 000 ml.'], ['1 mm³', '1 mm³ är tusen gånger mindre än 1 ml.'], ['10 cm³', '1 ml = 1 cm³, en tusendels liter.'], '1 ml = 1 cm³ – en tusendels liter.'],
  ['Hur många cm² är 1 m²?', '10 000 cm²', ['100 cm²', 'Det gäller längd: 1 m = 100 cm. Area har två riktningar: 100 · 100.'], ['1 000 cm²', 'Area är 100 · 100, inte 10 · 10 · 10.'], ['1 000 000 cm²', 'Så många cm³ finns i 1 m³. Area har bara två riktningar.'], '1 m² = 100 cm · 100 cm = 10 000 cm².'],
  ['Ett rätblock är 5 cm × 4 cm × 3 cm. Hur stor är volymen?', '60 cm³', ['12 cm³', 'Du adderade måtten. Volym = l · b · h.'], ['60 cm²', 'Rätt tal men fel enhet: volym mäts i cm³.'], ['94 cm³', '94 cm² är begränsningsarean – ytan, inte volymen.'], '5 · 4 · 3 = 60 cm³.'],
  ['Vilken formel ger volymen av en cylinder?', 'π · r² · h', ['2 · π · r · h', 'Det är mantelarean – den böjda sidan.'], ['π · r² · h / 3', 'Det är konens volym – en tredjedel av cylinderns.'], ['4 · π · r³ / 3', 'Det är klotets volym.'], 'Basyta π · r² gånger höjden h.'],
  ['En kon och en cylinder har samma basyta och höjd. Konen rymmer …', 'en tredjedel av cylindern', ['hälften av cylindern', 'Det behövs tre fulla koner för att fylla cylindern.'], ['två tredjedelar av cylindern', 'Två tredjedelar gäller klotet i en cylinder.'], ['lika mycket', 'Konen smalnar av mot spetsen och rymmer mindre.'], 'V = π · r² · h / 3.'],
  ['En kub har kanten 3 cm. Hur stor är volymen?', '27 cm³', ['9 cm³', '9 cm² är arean av en sida. Volymen är 3 · 3 · 3.'], ['54 cm³', '54 cm² är hela ytan, begränsningsarean.'], ['12 cm³', 'Volymen är 3 · 3 · 3, inte 3 + 3 + 3 + 3.'], '3 · 3 · 3 = 27 cm³.'],
  ['Alla mått på en kartong fördubblas. Volymen blir …', '8 gånger så stor', ['2 gånger så stor', 'Måtten fördubblas åt tre håll: 2 · 2 · 2.'], ['4 gånger så stor', 'Fyra gånger gäller arean. Volymen: 2 · 2 · 2.'], ['6 gånger så stor', 'Det är gånger, inte plus: 2 · 2 · 2 = 8.'], '2 · 2 · 2 = 8.'],
  ['En modell är byggd i skala 1:10. Hur många gånger större är originalets area?', '100 gånger', ['10 gånger', '10 gånger gäller längder. Area har två riktningar: 10 · 10.'], ['1 000 gånger', '1 000 gånger gäller volymen.'], ['20 gånger', 'Inte 10 + 10 utan 10 · 10.'], '10 · 10 = 100.'],
  ['Vilken volym är rimlig för en vanlig hink?', 'ungefär 10 liter', ['ungefär 10 ml', '10 ml är två teskedar.'], ['ungefär 10 m³', '10 m³ är lika mycket som ett litet rum.'], ['ungefär 1 dl', '1 dl är ett halvt glas.'], 'En hink rymmer oftast runt 10 liter.'],
  ['Vilken volym är rimlig för ett vanligt dricksglas?', 'ungefär 2 dl', ['ungefär 2 liter', '2 liter är en stor flaska.'], ['ungefär 2 ml', '2 ml är några droppar.'], ['ungefär 2 m³', '2 m³ fyller en hel liten bod.'], 'Ett dricksglas rymmer ungefär 2 dl.'],
  ['Hur många dl är 1,5 liter?', '15 dl', ['150 dl', '1 liter = 10 dl, inte 100 dl.'], ['1,5 dl', 'dl är en mindre enhet – talet ska bli större.'], ['0,15 dl', 'Åt fel håll: till en mindre enhet blir talet större.'], '1 liter = 10 dl, så 1,5 liter = 15 dl.'],
  ['Hur många liter är 2 500 cm³?', '2,5 liter', ['25 liter', '1 liter = 1 000 cm³, inte 100 cm³.'], ['250 liter', 'Dela med 1 000, inte med 10.'], ['0,25 liter', '2 500 / 1 000 = 2,5.'], '1 000 cm³ = 1 liter, så 2 500 cm³ = 2,5 liter.'],
  ['Ett prisma har basytan 6 cm² och längden 10 cm. Hur stor är volymen?', '60 cm³', ['30 cm³', 'Basytan är redan uträknad – dela inte med 2 igen.'], ['16 cm³', 'Basyta · längd, inte basyta + längd.'], ['600 cm³', '6 · 10 = 60.'], 'Basyta · längd = 6 · 10 = 60 cm³.'],
  ['Ett klot har radien 3 cm. Vilket uttryck ger volymen?', '4 · π · 3³ / 3', ['4 · π · 3²', 'Det är klotets area – ytan.'], ['π · 3² · 3', 'Det är en cylinder med höjden 3.'], ['4 · π · 6³ / 3', '6 cm är diametern. Formeln använder radien.'], '4 · π · 27 / 3 = 36π ≈ 113 cm³.'],
  ['Hur stor är basytan i en cylinder med radien 5 cm?', '≈ 78,5 cm²', ['≈ 31,4 cm²', '2 · π · r är omkretsen – en längd i cm.'], ['≈ 15,7 cm²', 'π · r är halva omkretsen. Basytan är π · r².'], ['25 cm²', 'Du glömde π.'], 'π · 5² = 25π ≈ 78,5 cm².'],
  ['Ett akvarium är 50 cm × 30 cm × 40 cm. Hur många liter rymmer det?', '60 liter', ['600 liter', '60 000 cm³ / 1 000 = 60 liter.'], ['6 liter', '60 000 cm³ är 60 liter, inte 6.'], ['60 000 liter', 'Det är antalet cm³, inte liter.'], '5 dm · 3 dm · 4 dm = 60 dm³ = 60 liter.'],
  ['Vilken enhet passar bäst för vattnet i en simbassäng?', 'm³', ['ml', 'I ml blir talet enormt – hundratals miljoner.'], ['cl', 'cl passar för en flaska, inte en bassäng.'], ['cm³', 'I cm³ blir talet enormt.'], 'En bassäng rymmer hundratals m³.'],
  ['Kanten i en kub blir 3 gånger längre. Hur mycket mer färg behövs för att måla ytan?', '9 gånger så mycket', ['3 gånger så mycket', 'Ytan växer åt två håll: 3 · 3.'], ['27 gånger så mycket', '27 gånger gäller volymen, inte ytan.'], ['6 gånger så mycket', 'Det är gånger: 3 · 3 = 9.'], 'Arean blir 3 · 3 = 9 gånger så stor.'],
  ['En kub har volymen 64 cm³. Hur lång är kanten?', '4 cm', ['8 cm', '8 · 8 = 64, men en kub har tre dimensioner: 8 · 8 · 8 = 512.'], ['16 cm', '64 / 4 = 16, men kanten ska gånger sig själv tre gånger.'], ['32 cm', '64 / 2 – men vi söker ett tal där tal · tal · tal = 64.'], '4 · 4 · 4 = 64.'],
  ['En cylinder har r = 10 cm och h = 10 cm. Ungefär hur mycket rymmer den?', 'ungefär 3 liter', ['ungefär 300 ml', 'π ≈ 3: 3 · 100 · 10 = 3 000 cm³, inte 300.'], ['ungefär 30 liter', '3 000 cm³ är 3 liter.'], ['ungefär 3 m³', '3 m³ är 3 000 liter – alldeles för mycket.'], 'π ≈ 3: 3 · 10² · 10 = 3 000 cm³ = 3 liter.'],
  ['1 dm³ är lika med …', '1 liter', ['1 ml', '1 ml = 1 cm³.'], ['1 dl', '1 dl är en tiondels liter.'], ['1 m³', '1 m³ = 1 000 liter.'], '1 dm³ = 1 liter.'],
  ['En kon har r = 3 cm och h = 10 cm. Hur stor är volymen?', '≈ 94 cm³', ['≈ 283 cm³', 'Det är cylinderns volym. Dela med 3.'], ['≈ 31 cm³', 'π · 3 · 10 / 3 – radien ska kvadreras.'], ['≈ 141 cm³', 'Dela med 3, inte med 2.'], 'π · 9 · 10 / 3 = 30π ≈ 94 cm³.'],
  ['Ett torg är 2 cm × 3 cm på en karta i skala 1:1 000. Hur stort är det i verkligheten?', '600 m²', ['60 m²', 'Sidorna blir 20 m och 30 m, och 20 · 30 = 600.'], ['6 m²', 'I verkligheten är sidorna 2 cm · 1 000 = 20 m och 3 cm · 1 000 = 30 m.'], ['6 000 m²', 'Räkna med sidorna: 20 m · 30 m = 600 m².'], '20 m · 30 m = 600 m².'],
  ['Hur många ml är 3 cl?', '30 ml', ['3 ml', '1 cl = 10 ml.'], ['300 ml', '1 cl = 10 ml, inte 100 ml.'], ['0,3 ml', 'Åt fel håll: ml är mindre, så talet blir större.'], '1 cl = 10 ml, så 3 cl = 30 ml.'],
  ['En modell av ett akvarium i skala 1:2 rymmer 8 liter. Hur mycket rymmer det riktiga akvariet?', '64 liter', ['16 liter', 'Längderna blir ×2, men volymen blir ×2 · 2 · 2 = ×8.'], ['32 liter', '×4 gäller arean. Volymen växer åt tre håll: ×8.'], ['10 liter', 'Skala förändrar genom att gånga, inte genom att lägga till.'], 'Volymen ×2³ = ×8: 8 · 8 = 64 liter.'],
  ['En burk (cylinder) har radien 5 cm och höjden 10 cm. Ungefär hur många dl rymmer den?', '≈ 8 dl', ['≈ 80 dl', '785 cm³ = 785 ml, och 1 dl = 100 ml – dela med 100, inte med 10.'], ['≈ 0,8 dl', '785 ml är ungefär 0,8 liter – det är 8 dl.'], ['≈ 1,6 dl', 'π · 5 · 10 ≈ 157 – radien ska kvadreras: π · 25 · 10.'], 'π · 5² · 10 ≈ 785 cm³ = 785 ml ≈ 7,9 dl.'],
  ['En kub med kanten 2 dm fylls med vatten. Hur många liter ryms?', '8 liter', ['4 liter', '2 · 2 = 4 är arean av en sida. Volymen är 2 · 2 · 2.'], ['6 liter', 'Det är gånger, inte plus: 2 · 2 · 2.'], ['8 000 liter', '2 dm · 2 dm · 2 dm = 8 dm³ och 1 dm³ = 1 liter. 8 000 är antalet cm³.'], '2 · 2 · 2 = 8 dm³ = 8 liter.'],
  ['En pizza har diametern 30 cm. Ungefär hur stor är arean?', '≈ 707 cm²', ['≈ 94 cm²', 'π · 30 är omkretsen – en längd.'], ['≈ 2 827 cm²', 'Du räknade med diametern som radie. r = 15 cm.'], ['≈ 180 cm²', 'π · r² = π · 225 ≈ 707.'], 'r = 15 cm: π · 15² ≈ 707 cm².'],
];
FACTORY.quiz = (S) => {
  const drawn = shuffle(BANK).slice(0, 8);
  return {
    n: 8, noStage: true,
    learned: 'blanda allt: rätblock, prismor, cylindrar, koner och klot, enhetsbyten, skala och rimliga svar.',
    discuss: 'Vilken fråga var svårast? Vilket misstag var lättast att göra – och hur kan man upptäcka det med ett överslag?',
    init() { S.ctrl.innerHTML = ''; },
    gen(k) {
      const [q, right, ...rest] = drawn[k]; const why = rest.pop();
      return { q: `<span class="qbig">${q}</span>`, opts: opts(right, ...rest), right: why };
    },
    setup() { S.read.innerHTML = ''; },
  };
};

// stations are registered with core.js; each start() runs a fresh round
let this_stop = () => {};
const G = game({ id: 'volymverkstan', stations: ['kb', 'et', 'bh', 'kk', 'sk', 'up', 'quiz'].map((id) => ({ id, max: id === 'quiz' ? 8 : 6, start: () => runStation(id) })) });
const { feedback, finish } = G;
showKlar();
function runStation(id) {
  const fns = []; this_stop = (f) => fns.push(f); G.cleanups.push(() => { while (fns.length) fns.pop()(); });
  run(id);
}
