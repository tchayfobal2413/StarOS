// Draws a 3D view over the whole app while keeping its framing: the picture is composed in the
// view's own box, and carries on behind the rest of the screen, so that zooming in never cuts it.

/**
 * Sizes the canvas to the app and the camera to `container`. The style sheet dims what is outside
 * the box, from the distances set here (--l, --t, --r, --b: the box's sides, in the canvas).
 */
export function bleed(container, renderer, camera) {
  const box = container.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const all = (container.closest('.app') ?? container).getBoundingClientRect();
  const left = box.left - all.left, top = box.top - all.top;
  renderer.setSize(all.width, all.height, false);
  const { style } = renderer.domElement;
  Object.assign(style, { left: `${-left}px`, top: `${-top}px`, width: `${all.width}px`, height: `${all.height}px` });
  for (const [side, at] of [['l', left], ['t', top], ['r', left + box.width], ['b', top + box.height]]) style.setProperty(`--${side}`, `${at}px`);
  camera.aspect = box.width / box.height;
  camera.setViewOffset(box.width, box.height, -left, -top, all.width, all.height); // also updates the projection
}

/** Calls `resize` when the box or the app changes size. */
export function watch(container, resize) {
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  const app = container.closest('.app');
  if (app) observer.observe(app);
  return observer;
}
