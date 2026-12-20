import type { FitModel, FitState, RenderPreview } from './model';

export function bindFit(model: FitModel, onPreview: RenderPreview) {
  const form = document.getElementById('size')!;
  const result = document.getElementById('result')!;
  const { room, isClose } = model;
  const side = room.alignRight ? 'left' : 'right';
  const floorGap = `Floor gap on ${side}`;
  const obstacleNames = room.obstacles.map(({ name }) => {
    const span = document.createElement('span');
    span.textContent = name;
    return span.innerHTML;
  });
  const cm = (n: number) => (n > 0 && n < 0.005 ? '<0.01' : n.toFixed(2)) + ' cm';
  const row = (name: string, value: string, tone = '') =>
    `<p class="row"><span>${name}</span><strong class="${tone}">${value}</strong></p>`;

  // A displayed maximum must still fit when typed back into the form.
  function maximum(value: number) {
    return value < 0.01 ? '&lt;0.01 cm' : cm(Math.floor(value * 100 + 1e-9) / 100);
  }

  function describe(state: FitState) {
    const { mode } = state;
    if (mode === 'empty') return '';
    if (mode === 'invalid') {
      return '<h2>&gt; Enter width or height</h2>Use positive numbers. Leave one dimension blank to find its limit.';
    }
    const { width, height, status, spare, limit, clearance, horizontal, offset, invalidDepth } = state;
    const title = {good:'[OK] FITS',close:'[!] CLOSE FIT',warn:'[!] EXACT FIT',bad:'[X] DOES NOT FIT'};
    let html = `<h2 class="${status === 'close' ? 'warn' : status}">${title[status]}</h2>`;
    if (mode === 'maxWidth') {
      html = width
        ? `<h2 class="warn">Max width: ${maximum(width)}</h2>` + row(floorGap, cm(spare))
        : '<h2 class="bad">[X] NO WIDTH AVAILABLE</h2>' +
          (height >= room.high ? `Height must be below ${room.high} cm.` : 'An obstacle blocks the tall wall.');
    } else if (mode === 'maxHeight' && height > 0) {
      html = `<h2 class="warn">Max height: ${maximum(limit)}</h2>`;
      html += row(floorGap, cm(spare));
    } else if (status !== 'bad') {
      const gap = (label: string, n: number) => row(label, cm(n),
        isClose(n) ? 'warn' : 'good');
      html += gap(`Above ${side} corner`, clearance) + gap(`To ${side} at top`, horizontal);
      html += row(floorGap, cm(Math.max(0, spare))) + row('Max height', maximum(limit));
    } else if (spare < 0) {
      html += row('Too wide by', cm(-spare), 'bad');
      if (height > room.low) html += row(`Too tall at ${side} wall by`, cm(height - room.low), 'bad');
    } else if (clearance < 0) {
      html += row('Too tall by', cm(-clearance), 'bad');
      if (height < room.high) html += row('Or reduce width by', cm(-horizontal), 'bad');
      html += row('Max height', maximum(limit));
    }
    state.gaps.forEach(({ gap, front, side }, index) => {
      const name = obstacleNames[index];
      if (gap < 0) {
        const { distance, fromBack } = room.obstacles[index];
        html += row(name, 'Overlap', 'bad');
        if (distance > 0) html += row('Width to clear', maximum(distance));
        if (fromBack > 0) html += row(distance > 0 ? 'Or depth to clear' : 'Depth to clear', maximum(fromBack));
      } else if (width > 0) {
        html += row(`${name} · ${front >= side ? 'depth' : 'side'} gap`, cm(gap), isClose(gap) ? 'warn' : '');
      }
    });
    if (offset !== null) {
      html += row('Depth offset', (offset > 0 ? '+' : offset < 0 ? '−' : '') + cm(Math.abs(offset)),
        offset > 0 ? 'warn' : '');
      html += offset > 0 ? '<small class="warn">Protrudes beyond flush depth</small>'
        : offset < 0 ? '<small>Recessed</small>' : '<small>Flush</small>';
    } else if (invalidDepth) {
      html += '<p class="warn">Use a positive depth or leave it blank.</p>';
    }
    if (offset === null && state.gaps.length) {
      html += `<small>Checking obstacles at ${room.depth} cm depth.</small>`;
    }
    return html;
  }

  function update() {
    const value = (id: string) => document.querySelector<HTMLInputElement>('#' + id)!.value;
    const state = model.evaluate(value('w'), value('h'), value('d'));
    result.innerHTML = describe(state);
    if ('preview' in state) onPreview(state.preview, state.gaps);
    else onPreview();
  }

  form.addEventListener('input', update);
  form.addEventListener('reset', () => requestAnimationFrame(update));
  update();
}
