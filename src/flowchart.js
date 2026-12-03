const BR  = { BNE:'Z=0', BEQ:'Z=1', BCC:'C=0', BCS:'C=1', BMI:'N=1', BPL:'N=0', BVC:'V=0', BVS:'V=1' };
const END = ['BRK', 'RTS', 'RTI'];

const MINW = 140, GAP = 36, LANE = 28, PAD = 24;
const CH = 7.8, LH = 18, VPAD = 13, HPAD = 14, DEC_H = 70;   // CH: ancho de carácter a 13px monospace

const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const txt = (x, y, s, cls = '') => `<text x="${x}" y="${y}" class="${cls}">${esc(s)}</text>`;

// Texto: una <text> por línea, apiladas. Centrado si es una sola, alineado a la izquierda si son varias.
const lines = (n, cx, y) => n.lines.length === 1
  ? txt(cx, y + n.h / 2 + 4, n.lines[0])
  : n.lines.map((l, i) => txt(n.l + HPAD, y + VPAD + LH * i + 13, l, 'ml')).join('');

const box = (n, y, extra = '') =>
  `<rect x="${n.l}" y="${y}" width="${n.w}" height="${n.h}" rx="${n.kind === 'end' ? 22 : 4}" ${extra}/>`;

// Un template por tipo de nodo: (nodo, y, cx) => svg
const TPL = {
  proc: (n, y, cx) => box(n, y) + lines(n, cx, y),
  jmp:  (n, y, cx) => box(n, y, 'stroke-dasharray="5 3"') + lines(n, cx, y),
  end:  (n, y, cx) => box(n, y) + lines(n, cx, y),
  dec:  (n, y, cx) => `<polygon points="${cx},${y} ${n.r},${y + n.h / 2} ${cx},${y + n.h} ${n.l},${y + n.h / 2}"/>`
                    + txt(cx, y + 32, n.lines[0]) + txt(cx, y + 48, BR[n.nme] + '?'),
  call: (n, y, cx) => box(n, y)
    + `<path class="e" d="M${n.l + 10} ${y}V${y + n.h}M${n.r - 10} ${y}V${y + n.h}"/>`
    + lines(n, cx, y),
};

const kindOf = (nme, multi) =>
  multi ? 'proc'
  : nme in BR ? 'dec'
  : nme === 'JMP' ? 'jmp'
  : nme === 'JSR' ? 'call'
  : END.includes(nme) ? 'end' : 'proc';

const isolated = it => kindOf(it.nme) !== 'proc';   // dec, jmp, end

function group(items) {
  return items.reduce((acc, item) => {
    const prev = acc.at(-1);

    // nuevo grupo si: es el primero, tiene label (destino de salto),
    // es un salto/fin, o el grupo anterior era un salto/fin
    if (!prev || item.label || isolated(item) || isolated(prev)) {
      acc.push({ ...item });
    } else {
      prev.src += '\n' + item.src;
    }
    return acc;
  }, []);
}

export function flowchart(items) {
    let is = group(items);

  console.log(is);

  // 1. Parseo: líneas, tipo, tamaño
  const nodes = is.map(it => {
    const ls = it.src.split('\n').map(s => s.trim()).filter(Boolean);
    const [nme, ...rest] = ls[0].split(/\s+/);
    const kind = kindOf(nme, ls.length > 1);
    const longest = Math.max(...ls.map(l => l.length));
    const w = kind === 'dec'
      ? Math.max(MINW, longest * CH * 1.7)                 // el rombo necesita más ancho que el texto
      : Math.max(MINW, longest * CH + HPAD * 2 + (kind === 'call' ? 20 : 0));
    const h = kind === 'dec' ? DEC_H : Math.max(44, ls.length * LH + VPAD * 2 - 4);
    return { ...it, lines: ls, nme, arg: rest.join(' '), kind, w, h };
  });

  // 2. Layout: columna centrada según el bloque más ancho
  const maxW = Math.max(...nodes.map(n => n.w));
  const CX = PAD + maxW / 2, R = CX + maxW / 2;
  let y = PAD;
  nodes.forEach(n => {
    n.y = y; n.l = CX - n.w / 2; n.r = CX + n.w / 2;
    y += n.h + GAP;
  });
  const byLabel = Object.fromEntries(nodes.filter(n => n.label).map(n => [n.label, n]));

  // 3. Nodos + aristas
  let out = '', lanes = 0;
  nodes.forEach((n, i) => {
    out += TPL[n.kind](n, n.y, CX);
    if (n.label) out += txt(n.l, n.y - 8, n.label + ':', 'lbl');

    const next = nodes[i + 1];
    if (next && n.kind !== 'end' && n.kind !== 'jmp') {
      out += `<path class="e" d="M${CX} ${n.y + n.h}V${next.y}" marker-end="url(#a)"/>`;
      if (n.kind === 'dec') out += txt(CX + 8, n.y + n.h + 16, 'no', 'lbl');
    }

    const t = (n.kind === 'dec' || n.kind === 'jmp') && byLabel[n.arg];
    if (t) {
      const x = R + LANE * ++lanes, a = n.y + n.h / 2, b = t.y + t.h / 2;
      out += `<path class="e" d="M${n.r} ${a}H${x}V${b}H${t.r}" marker-end="url(#a)"/>`;
      if (n.kind === 'dec') out += txt(n.r + 6, a - 6, 'sí', 'lbl');
    }
  });

  const width = R + LANE * (lanes + 1) + PAD, height = y - GAP + PAD;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}">
<style>
  svg{font:13px ui-monospace,monospace;color:#333}
  @media(prefers-color-scheme:dark){svg{color:#ddd}}
  rect,polygon,.e{fill:none;stroke:currentColor;stroke-width:1.5}
  text{fill:currentColor;text-anchor:middle}
  .ml{text-anchor:start}
  .lbl{text-anchor:start;opacity:.65;font-size:12px}
</style>
<defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8z" fill="currentColor"/></marker></defs>
${out}</svg>`;
}