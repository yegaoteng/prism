/**
 * 轻量 SVG 折线图（无依赖）
 * data: [{ label: '12-01', a: 3, b: 5 }, ...]
 * series: [{ key:'a', name:'注册', color:'#818cf8' }, ...]
 */
export function lineChart({ data, series, height = 210, id = 'c' }) {
  const W = 720;
  const H = height;
  const padL = 38, padR = 14, padT = 14, padB = 26;
  const iw = W - padL - padR;
  const ih = H - padT - padB;

  const maxVal = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key] || 0))));
  // 取整刻度
  const step = niceStep(maxVal / 4);
  const top = Math.ceil(maxVal / step) * step || 4;

  const x = (i) => (data.length <= 1 ? padL + iw / 2 : padL + (iw * i) / (data.length - 1));
  const y = (v) => padT + ih - (ih * Number(v || 0)) / top;

  const gridLines = [];
  for (let v = 0; v <= top; v += step) {
    gridLines.push(
      `<line x1="${padL}" y1="${y(v).toFixed(1)}" x2="${W - padR}" y2="${y(v).toFixed(1)}" stroke="rgba(255,255,255,.075)" stroke-width="1" stroke-dasharray="${v === 0 ? '0' : '3 5'}"/>` +
        `<text x="${padL - 9}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end" fill="#6d7390" font-size="10.5">${v}</text>`
    );
  }

  // x 轴标签（最多 8 个）
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));
  const xLabels = data
    .map((d, i) =>
      i % labelEvery === 0 || i === data.length - 1
        ? `<text x="${x(i).toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="#6d7390" font-size="10.5">${d.label}</text>`
        : ''
    )
    .join('');

  const paths = series
    .map((s, si) => {
      const pts = data.map((d, i) => [x(i), y(d[s.key])]);
      if (!pts.length) return '';
      const line = smoothPath(pts);
      const area = `${line} L ${pts[pts.length - 1][0].toFixed(1)} ${(padT + ih).toFixed(1)} L ${pts[0][0].toFixed(1)} ${(padT + ih).toFixed(1)} Z`;
      const dots = pts
        .map(
          (p, i) =>
            `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="${s.color}" opacity="0" class="dot-${id}-${si}" data-i="${i}"/>`
        )
        .join('');
      return `
      <defs><linearGradient id="lg-${id}-${si}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${s.color}" stop-opacity=".34"/>
        <stop offset="1" stop-color="${s.color}" stop-opacity="0"/>
      </linearGradient></defs>
      <path d="${area}" fill="url(#lg-${id}-${si})"/>
      <path d="${line}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"
            style="filter:drop-shadow(0 6px 14px ${s.color}55)"/>
      ${dots}`;
    })
    .join('');

  // 悬停热区
  const hot = data
    .map((d, i) => {
      const w = iw / Math.max(1, data.length - 1);
      const cx = x(i) - w / 2;
      const payload = encodeURIComponent(
        JSON.stringify({ label: d.label, vals: series.map((s) => ({ name: s.name, color: s.color, v: Number(d[s.key] || 0) })) })
      );
      return `<rect x="${Math.max(padL, cx).toFixed(1)}" y="${padT}" width="${w.toFixed(1)}" height="${ih}"
        fill="transparent" data-hot="${payload}" style="cursor:crosshair"/>`;
    })
    .join('');

  return `<div class="chartwrap" data-chart="${id}">
  <svg class="linechart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="height:${H}px">
    ${gridLines.join('')}
    ${xLabels}
    ${paths}
    ${hot}
  </svg>
  <div class="chart-tip" id="tip-${id}"></div>
</div>
<script>
(() => {
  const box = document.querySelector('[data-chart="${id}"]');
  if (!box) return;
  const tip = document.getElementById('tip-${id}');
  const dots = Array.from(box.querySelectorAll('circle[class^="dot-"]'));
  box.querySelectorAll('rect[data-hot]').forEach((r) => {
    r.addEventListener('mouseenter', (e) => {
      const d = JSON.parse(decodeURIComponent(r.getAttribute('data-hot')));
      const idx = Array.from(box.querySelectorAll('rect[data-hot]')).indexOf(r);
      dots.forEach((dd, k) => { dd.setAttribute('opacity', dd.dataset.i == String(idx) ? '1' : '0'); });
      tip.innerHTML = '<div style="font-weight:700;margin-bottom:5px;color:#c7d2fe">' + d.label + '</div>' +
        d.vals.map(v => '<div style="display:flex;align-items:center;gap:6px;line-height:1.7">' +
          '<i style="width:7px;height:7px;border-radius:2px;background:' + v.color + ';display:inline-block"></i>' +
          '<span style="color:#8f95ad">' + v.name + '</span>' +
          '<b style="margin-left:auto">' + v.v + '</b></div>').join('');
      tip.classList.add('show');
    });
    r.addEventListener('mousemove', (e) => {
      tip.style.left = Math.min(window.innerWidth - tip.offsetWidth - 12, e.clientX + 14) + 'px';
      tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + 'px';
    });
    r.addEventListener('mouseleave', () => {
      tip.classList.remove('show');
      dots.forEach((dd) => dd.setAttribute('opacity', '0'));
    });
  });
})();
</script>
</div>`;
}

function niceStep(raw) {
  const v = Math.max(1, raw);
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  let m;
  if (n <= 1) m = 1;
  else if (n <= 2) m = 2;
  else if (n <= 5) m = 5;
  else m = 10;
  return Math.max(1, Math.round(m * pow));
}

/** Catmull-Rom 转贝塞尔，平滑折线 */
function smoothPath(pts) {
  if (pts.length === 1) {
    return `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} L ${(pts[0][0] + 0.1).toFixed(1)} ${pts[0][1].toFixed(1)}`;
  }
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const t = 0.18;
    const c1x = p1[0] + (p2[0] - p0[0]) * t;
    const c1y = p1[1] + (p2[1] - p0[1]) * t;
    const c2x = p2[0] - (p3[0] - p1[0]) * t;
    const c2y = p2[1] - (p3[1] - p1[1]) * t;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}