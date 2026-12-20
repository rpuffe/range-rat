// Seeing double (concussrules.js). No render target and no second pass over the scene: while it lasts, the finished
// frame is copied once, at a quarter of the pixels, onto a see-through 2D canvas laid over the game and shifted
// sideways. The canvas is made the first time you are concussed and hidden the moment it ends, so it costs nothing
// the rest of the shift. Call tick() straight after renderer.render, in the same frame (the WebGL buffer is still there).
import { ghostAt } from './concussrules.js';

export function createDoubleVision(glCanvas) {
  let el = null, ctx = null, shown = false;
  const G = { x: 0, y: 0, a: 0 };
  const make = () => {
    el = document.createElement('canvas'); el.id = 'double-vision';
    el.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;display:none';
    glCanvas.insertAdjacentElement('afterend', el);
    ctx = el.getContext('2d');
  };
  return {
    // k: strength 0..1 (0 hides it). t: the scene clock. calm: Reduce Motion.
    tick(k, t, calm) {
      if (!(k > 0)) { if (shown) { el.style.display = 'none'; shown = false; } return; }
      if (!el) make();
      const w = Math.max(1, glCanvas.width >> 1), h = Math.max(1, glCanvas.height >> 1);
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
      if (!shown) { el.style.display = 'block'; shown = true; }
      ghostAt(k, t, calm, G);
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = G.a;
      ctx.drawImage(glCanvas, G.x * w, G.y * h, w, h);
    },
    get on() { return shown; },
  };
}
