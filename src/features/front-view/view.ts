import type { FitModel, RenderPreview } from '../fit/model';
import { fixtureCatalog } from './catalog';
import { bindZoom } from './zoom';

export function createFrontView(room: FitModel['room']) {
  const { floorWidth, alignRight } = room;
  document.getElementById('alignment')!.textContent = alignRight ? 'RIGHT ALIGNED' : 'LEFT ALIGNED';
  const preview = document.querySelector<SVGSVGElement>('#preview')!;
  const tip = document.getElementById('fixture-tip')!;
  const hideTip = () => { tip.hidden = true; };
  document.addEventListener('pointerdown', hideTip, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hideTip();
  });
  preview.addEventListener('wheel', hideTip);
  preview.addEventListener('pointermove', event => {
    if (event.buttons) hideTip();
  });
  const fixtures = room.obstacles.map(({ type, height, color }) => {
    const item = type && fixtureCatalog.get(type);
    // Only insert named colors and hex literals into SVG attributes.
    const custom = typeof color === 'string' && /^(?:[a-z]+|#[\da-f]{3}|#[\da-f]{6})$/i.test(color)
      && CSS.supports('color', color);
    return { item, drawnHeight: height ?? item?.height,
      stroke: custom ? color : '#8bcaff',
      fill: custom ? `color-mix(in srgb, ${color} 23%, #102127)` : '#203e54' };
  });
  const sceneHeight = Math.max(room.high, ...fixtures.map(f => f.drawnHeight ?? 0));
  if (fixtures.length) {
    preview.setAttribute('aria-label', 'Front view of the closet and ' +
      room.obstacles.map(o => o.name).join(', ') + ' under the sloping ceiling');
  }
  let focus: [number, number] = [160, 157.5];
  const reset = bindZoom(preview, () => focus);

  function bindTooltip(target: SVGGElement) {
    const index = Number(target.dataset.index);
    const { name, width, height, wall, offset, fromBack } = room.obstacles[index];
    const side = wall === 'left' ? 'Left' : 'Right';
    const { drawnHeight } = fixtures[index];
    const lines = [name, `Width · ${width} cm`];
    if (drawnHeight !== undefined) lines.push(`Height · ${height ?? '≈' + drawnHeight} cm`);
    lines.push(`${side} wall gap · ${offset} cm`, `Back wall gap · ${fromBack} cm`);
    const details = lines.join('\n');
    target.setAttribute('aria-label', details);
    function show() {
      const bounds = preview.getBoundingClientRect();
      const above = target.getBoundingClientRect().top - bounds.top > bounds.height / 2;
      tip.style.top = above ? '6px' : 'auto';
      tip.style.bottom = above ? 'auto' : '6px';
      tip.textContent = details;
      tip.hidden = false;
    }
    target.onpointerenter = event => { if (event.pointerType === 'mouse') show(); };
    target.onpointerleave = event => { if (event.pointerType === 'mouse') hideTip(); };
    target.onpointerdown = target.onfocus = show;
    target.onblur = hideTip;
  }

  const render: RenderPreview = (closet, gaps = []) => {
    hideTip();
    const { width, height, status } = closet ?? { width: 0, height: 0, status: undefined };
    const amber = status === 'close' || status === 'warn';
    document.getElementById('closet-key')!.classList.toggle('warn', amber);
    const span = Math.max(floorWidth, width);
    const scale = Math.min(196 / span, 246 / Math.max(sceneHeight, height));
    const edge = span * scale / 2;
    const left = alignRight ? 160 + edge - floorWidth * scale : 160 - edge;
    const right = left + floorWidth * scale;
    const leftTop = 272 - room.left * scale;
    const rightTop = 272 - room.right * scale;
    const w = width * scale, h = height * scale;
    const x = alignRight ? right - w : left;
    const markers = room.obstacles.map((obstacle, index) => {
      const { item, drawnHeight, stroke, fill } = fixtures[index];
      const overlap = gaps[index]?.gap < 0;
      const close = Boolean(gaps[index]?.close);
      const start = left + obstacle.x * scale;
      const span = obstacle.width * scale;
      const color = overlap ? '#ff8379' : close ? '#ffd47d' : stroke;
      const attributes = `class="fixture" data-index="${index}" tabindex="0" role="img"`;
      const tall = (drawnHeight ?? 0) * scale;
      const hitbox = obstacle.showHitbox && drawnHeight !== undefined
        ? `<rect class="hitbox" x="${start}" y="${272 - tall}" width="${span}" height="${tall}"
            fill="none" stroke="${color}" stroke-dasharray="4 3"/>`
        : '';
      if (!item) {
        return `${hitbox}<g ${attributes}>
          <rect x="${start}" y="265" width="${span}" height="24" fill="transparent"/>
          <path d="M${start} 277h${span}" stroke="${color}" stroke-width="4"/>
        </g>`;
      }
      const mirror = obstacle.wall === 'left';
      return `<g ${attributes}
          transform="translate(${mirror ? start + span : start} ${272 - tall})
          scale(${(mirror ? -span : span) / item.width} ${tall / item.height})"
          stroke="${color}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"
          fill="${overlap ? '#512d30' : close ? '#59401e' : fill}">
          <path d="M0 0H${item.width}V${item.height}H0Z" fill="transparent" stroke="none"/>
          ${item.profile}</g>${hitbox}`;
    }).join('');
    focus = width ? [alignRight ? x : x + w, 272 - h] : [160, 157.5];
    const box = `x="${x}" y="${272-h}" width="${w}" height="${h}"`;
    document.getElementById('space')!.setAttribute('d', `M${left} 272V${leftTop}L${right} ${rightTop}V272Z`);
    document.getElementById('drawing')!.innerHTML = `
      <use href="#space" fill="#192426"/>
      <rect ${box} fill="url(#danger)" stroke="#ff8379"/>
      <g clip-path="url(#inside)" stroke="${amber ? '#ffd47d' : '#80fbb4'}">
        <rect ${box} fill="${amber ? '#805419' : '#204839'}" stroke-width="2"/>
        <path d="M${x+w/2} 272v-${h}"/>
        ${w > 24 && h > 24 ? `<path d="M${x+w/2-5} ${266-h/2}v12m10 -12v12" stroke-width="2"/>` : ''}
      </g>
      <use href="#space" stroke="#dae8e5" stroke-width="1.5" fill="none"/>
      ${markers}
      ${closet?.nearCeiling ? `<path class="near-ceiling" d="M${left} ${leftTop}L${right} ${rightTop}"
        stroke="#ffd47d" stroke-width="3"/>` : ''}
      ${closet?.nearWall ? `<path class="near-wall" d="M${alignRight ? left : right} 272V${alignRight ? leftTop : rightTop}"
        stroke="#ffd47d" stroke-width="3"/>` : ''}
      <text x="${left-8}" y="${leftTop+4}" text-anchor="end">${room.left}</text>
      <text x="${right+8}" y="${rightTop+4}">${room.right}</text>
      <path d="M${left} 285v8m0 -4H${right}m0 -4v8" stroke="#82968f"/>
      <text x="${(left+right)/2}" y="306" text-anchor="middle">${floorWidth.toFixed(2)} cm</text>`;
    preview.querySelectorAll<SVGGElement>('.fixture').forEach(bindTooltip);
  };

  return { render, reset };
}
