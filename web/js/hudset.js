// Write-on-change DOM helpers for the HUD (wave 2, the `ui` lane; design/ui-style.md "HUD").
// The DOM is slow on Xbox Edge: setting textContent, a class or a style to the value it already has still dirties
// the element (a text node swap, a style recalc). hud() runs every frame, so every HUD write goes through these and
// touches the DOM only when the value really changes. Bars are quantized to whole percent, angles to 5°.
// Pure enough to test on a stub element (test/hudset.test.mjs).

export function createHudSet() {
  const last = new WeakMap();   // el -> { t: text, c: { class: on }, s: { prop: value } }
  const memo = el => { let m = last.get(el); if (!m) { m = { t: undefined, c: Object.create(null), s: Object.create(null) }; last.set(el, m); } return m; };
  let writes = 0;
  return {
    text(el, v) {
      if (!el) return false;
      const m = memo(el), s = v == null ? '' : String(v);
      if (m.t === s) return false;
      m.t = s; el.textContent = s; writes++; return true;
    },
    cls(el, name, on) {
      if (!el) return false;
      const m = memo(el), b = !!on;
      if (m.c[name] === b) return false;
      m.c[name] = b; el.classList.toggle(name, b); writes++; return true;
    },
    style(el, prop, v) {
      if (!el) return false;
      const m = memo(el);
      if (m.s[prop] === v) return false;
      m.s[prop] = v; el.style[prop] = v; writes++; return true;
    },
    // A bar's width as a fraction 0..1, quantized to 1%.
    bar(el, frac) { return this.style(el, 'width', `${Math.round(Math.max(0, Math.min(1, Number(frac) || 0)) * 100)}%`); },
    // A rotation in radians, quantized to 5° (an arrow does not need more).
    turn(el, rad) { return this.style(el, 'transform', `rotate(${quantDeg(rad)}deg)`); },
    // innerHTML only when the key changes (a list rebuilt from a snapshot).
    html(el, key, build) {
      if (!el) return false;
      const m = memo(el);
      if (m.h === key) return false;
      m.h = key; el.innerHTML = build(); writes++; return true;
    },
    get writes() { return writes; },
  };
}
export const quantDeg = rad => Math.round(((Number(rad) || 0) * 180) / Math.PI / 5) * 5;
