function createFrontView(room) {
  const { floorWidth, alignRight } = room;
  document.getElementById('alignment').textContent = alignRight ? 'RIGHT ALIGNED' : 'LEFT ALIGNED';
  const preview = document.getElementById('preview');
  let focus = [160, 157.5];
  const reset = bindZoom(preview, () => focus);

  function render(closet) {
    const { width, height, status } = closet ?? { width: 0, height: 0 };
    const amber = status === 'close' || status === 'warn';
    document.getElementById('closet-key').classList.toggle('warn', amber);
    const span = Math.max(floorWidth, width);
    const scale = Math.min(196 / span, 246 / Math.max(room.high, height));
    const edge = span * scale / 2;
    const left = alignRight ? 160 + edge - floorWidth * scale : 160 - edge;
    const right = left + floorWidth * scale;
    const leftTop = 272 - room.left * scale;
    const rightTop = 272 - room.right * scale;
    const w = width * scale, h = height * scale;
    const x = alignRight ? right - w : left;
    focus = width ? [alignRight ? x : x + w, 272 - h] : [160, 157.5];
    const box = `x="${x}" y="${272-h}" width="${w}" height="${h}"`;
    document.getElementById('space').setAttribute('d', `M${left} 272V${leftTop}L${right} ${rightTop}V272Z`);
    document.getElementById('drawing').innerHTML = `
      <use href="#space" fill="#192426"/>
      <rect ${box} fill="url(#danger)" stroke="#ff8379"/>
      <g clip-path="url(#inside)" stroke="${amber ? '#ffd47d' : '#80fbb4'}">
        <rect ${box} fill="${amber ? '#805419' : '#204839'}" stroke-width="2"/>
        <path d="M${x+w/2} 272v-${h}"/>
        ${w > 24 && h > 24 ? `<path d="M${x+w/2-5} ${266-h/2}v12m10 -12v12" stroke-width="2"/>` : ''}
      </g>
      <use href="#space" stroke="#dae8e5" stroke-width="1.5" fill="none"/>
      <text x="${left-8}" y="${leftTop+4}" text-anchor="end">${room.left}</text>
      <text x="${right+8}" y="${rightTop+4}">${room.right}</text>
      <path d="M${left} 285v8m0 -4H${right}m0 -4v8" stroke="#82968f"/>
      <text x="${(left+right)/2}" y="306" text-anchor="middle">${floorWidth.toFixed(2)} cm</text>`;
  }

  return { render, reset };
}
