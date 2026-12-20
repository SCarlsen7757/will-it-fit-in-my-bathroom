type Point = [number, number];

export function bindZoom(preview: SVGSVGElement, getFocus: () => Point) {
  const byId = (id: string) => document.querySelector<HTMLButtonElement>('#' + id)!;
  const view = preview.viewBox.baseVal;
  let zoom = 1;
  const pointers = new Map<number, PointerEvent>();

  function centerView(x: number, y: number) {
    view.width = 320 / zoom;
    view.height = 315 / zoom;
    view.x = Math.max(0, Math.min(320 - view.width, x - view.width / 2));
    view.y = Math.max(0, Math.min(315 - view.height, y - view.height / 2));
  }

  function setZoom(next: number, center: Point) {
    zoom = Math.min(8, Math.max(1, next));
    centerView(...center);
    preview.classList.toggle('enlarged', zoom > 1);
    document.querySelector<HTMLOutputElement>('#level')!.value = Number(zoom.toFixed(2)) + '×';
    byId('minus').disabled = byId('fit').disabled = zoom === 1;
    byId('plus').disabled = zoom === 8;
  }

  function step(factor: number) {
    const center: Point = zoom === 1 ? getFocus()
      : [view.x + view.width / 2, view.y + view.height / 2];
    setZoom(zoom * factor, center);
  }

  byId('plus').onclick = () => step(2);
  byId('minus').onclick = () => step(0.5);
  byId('fit').onclick = reset;

  // Keep the point under the cursor or pinch midpoint anchored as the scale changes.
  function transform(from: { x: number, y: number }, to: { x: number, y: number }, factor: number) {
    const matrix = preview.getScreenCTM()!;
    const anchor = new DOMPoint(from.x, from.y).matrixTransform(matrix.inverse());
    const rect = preview.getBoundingClientRect();
    const next = Math.min(8, Math.max(1, zoom * factor));
    const scale = matrix.a * next / zoom;
    setZoom(next, [
      anchor.x + (rect.left + rect.width / 2 - to.x) / scale,
      anchor.y + (rect.top + rect.height / 2 - to.y) / scale
    ]);
  }

  preview.addEventListener('wheel', event => {
    if (!event.deltaY || (zoom === 1 && event.deltaY > 0)) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 320 : 1;
    const delta = Math.max(-240, Math.min(240, event.deltaY * unit));
    transform(event, event, 2 ** (-delta / 300));
  }, { passive: false });

  function gesture() {
    const [a, b] = pointers.values();
    if (!b) return { x: a.x, y: a.y, distance: 1 };
    return {
      x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
    };
  }

  preview.onpointerdown = event => {
    if (event.button !== 0 || pointers.size >= 2) return;
    preview.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, event);
  };
  preview.onpointermove = event => {
    if (!pointers.has(event.pointerId)) return;
    const before = gesture();
    pointers.set(event.pointerId, event);
    const after = gesture();
    transform(before, after, after.distance / before.distance);
  };
  preview.onpointerup = preview.onpointercancel = preview.onlostpointercapture =
    event => pointers.delete(event.pointerId);
  function reset() { step(0); }
  reset();
  return reset;
}
