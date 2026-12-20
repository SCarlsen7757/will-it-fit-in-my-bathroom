function bindFit(model, onPreview) {
  const form = document.getElementById('size');
  const result = document.getElementById('result');
  const { room, isClose } = model;
  const side = room.alignRight ? 'left' : 'right';
  const floorGap = `Floor gap on ${side}`;
  const cm = n => (n > 0 && n < 0.005 ? '<0.01' : n.toFixed(2)) + ' cm';
  const row = (name, value, tone = '') =>
    `<p class="row"><span>${name}</span><strong class="${tone}">${value}</strong></p>`;

  // A displayed maximum must still fit when typed back into the form.
  function maximum(value) {
    return value < 0.01 ? '&lt;0.01 cm' : cm(Math.floor(value * 100 + 1e-9) / 100);
  }

  function describe(state) {
    const { mode, width, height, status, spare, limit, clearance, horizontal, offset, invalidDepth } = state;
    if (mode === 'empty') return '';
    if (mode === 'invalid') {
      return '<h2>&gt; Enter width or height</h2>Use positive numbers. Leave one dimension blank to find its limit.';
    }
    const title = {good:'[OK] FITS',close:'[!] CLOSE FIT',warn:'[!] EXACT FIT',bad:'[X] DOES NOT FIT'};
    let html = `<h2 class="${status === 'close' ? 'warn' : status}">${title[status]}</h2>`;
    if (mode === 'maxWidth') {
      html = width
        ? `<h2 class="warn">Max width: ${maximum(width)}</h2>` + row(floorGap, cm(spare))
        : `<h2 class="bad">[X] NO WIDTH AVAILABLE</h2>Height must be below ${room.high} cm.`;
    } else if (mode === 'maxHeight' && spare >= 0) {
      html = `<h2 class="warn">Max height: ${maximum(limit)}</h2>`;
      html += row(floorGap, cm(spare));
    } else if (status !== 'bad') {
      const gap = (label, n) => row(label, cm(n),
        isClose(n) ? 'warn' : 'good');
      html += gap(`Above ${side} corner`, clearance) + gap(`To ${side} at top`, horizontal);
      html += row(floorGap, cm(Math.max(0, spare))) + row('Max height', maximum(limit));
    } else if (spare < 0) {
      html += row('Too wide by', cm(-spare), 'bad');
      if (height > room.low) html += row(`Too tall at ${side} wall by`, cm(height - room.low), 'bad');
    } else {
      html += row('Too tall by', cm(-clearance), 'bad');
      if (height < room.high) html += row('Or reduce width by', cm(-horizontal), 'bad');
      html += row('Max height', maximum(limit));
    }
    if (offset !== null) {
      html += row('Depth offset', (offset > 0 ? '+' : offset < 0 ? '−' : '') + cm(Math.abs(offset)),
        offset > 0 ? 'warn' : '');
      html += offset > 0 ? '<small class="warn">Protrudes · depth excluded from fit</small>'
        : offset < 0 ? '<small>Recessed</small>' : '<small>Flush</small>';
    } else if (invalidDepth) {
      html += '<p class="warn">Use a positive depth or leave it blank.</p>';
    }
    return html;
  }

  function update() {
    const state = model.evaluate(...['w', 'h', 'd'].map(id => form.elements[id].value));
    result.innerHTML = describe(state);
    onPreview(state.preview);
  }

  form.addEventListener('input', update);
  form.addEventListener('reset', () => requestAnimationFrame(update));
  update();
}
