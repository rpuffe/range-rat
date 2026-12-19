// Flat things shown inside the headset (vr.js): a headset cannot show the page's HTML, so it is drawn onto panels.
//
//   createDomMirror  a picture of one live card (the lobby, the shop, pause...) on a canvas texture. The card is cloned
//                    with the page's own stylesheets into an SVG <foreignObject>, which the browser paints exactly as
//                    it paints the page. Nothing is redrawn by hand, so every card works, present and future. It is
//                    repainted only when the card changes, at most five times a second.
//   createTextPanel  a few lines of text on a canvas texture: the HUD's numbers and prompts. Cheap enough for play.
import * as THREE from 'three';

const OVERRIDES = 'html,body{background:transparent!important}*{animation:none!important;transition:none!important}';
const MAX_SIDE = 2048;

function panelMesh(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  mesh.renderOrder = 1000; mesh.frustumCulled = false; mesh.visible = false;
  return { tex, mesh };
}

export function createDomMirror({ doc = globalThis.document, win = globalThis, gapMs = 200 } = {}) {
  const canvas = doc.createElement('canvas'), ctx = canvas.getContext('2d'), { tex, mesh } = panelMesh(canvas);
  const mo = new win.MutationObserver(() => { dirty = true; });
  let root = null, dirty = false, busy = false, lastAt = -Infinity, rect = null, css = '', cssN = -1, paints = 0;
  doc.addEventListener('focusin', () => { dirty = true; });
  doc.addEventListener('input', () => { dirty = true; });

  // Every rule the page has, as text. Read again only when a stylesheet gains or loses rules.
  function styles() {
    let n = 0; const sheets = [...doc.styleSheets];
    for (const s of sheets) { try { n += s.cssRules.length; } catch { /* a sheet we may not read */ } }
    if (n !== cssN) { cssN = n; css = sheets.map(s => { try { return [...s.cssRules].map(r => r.cssText).join('\n'); } catch { return ''; } }).join('\n'); }
    return css;
  }
  // The card as an SVG picture the size of the window, with the card where it sits on the page.
  function picture() {
    const clone = root.cloneNode(true), from = root.querySelectorAll('*'), to = clone.querySelectorAll('*');
    for (let i = 0; i < from.length; i++) {   // what a clone does not carry: typed values, ticks, scrolling, canvases
      const a = from[i], b = to[i], tag = a.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') { if (a.type === 'checkbox' || a.type === 'radio') b.toggleAttribute('checked', a.checked); else b.setAttribute('value', a.value); }
      else if (tag === 'OPTION') b.toggleAttribute('selected', a.selected);
      else if (tag === 'CANVAS') { try { const img = doc.createElement('img'); img.src = a.toDataURL(); img.style.cssText = `width:${a.clientWidth}px;height:${a.clientHeight}px`; b.replaceWith(img); } catch { /* a tainted canvas stays blank */ } }
      if (a.scrollTop > 0 || a.scrollLeft > 0) for (const kid of b.children) kid.style.transform = `translate(${-a.scrollLeft}px,${-a.scrollTop}px) ${kid.style.transform}`;
    }
    let node = clone;
    for (let p = root.parentElement; p; p = p.parentElement) { const shell = p.cloneNode(false); shell.appendChild(node); node = shell; }
    const style = doc.createElement('style'); style.textContent = styles() + OVERRIDES; node.insertBefore(style, node.firstChild);
    const w = win.innerWidth, h = win.innerHeight;
    return { w, h, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject x="0" y="0" width="100%" height="100%">${new win.XMLSerializer().serializeToString(node)}</foreignObject></svg>` };
  }
  function paint(now) {
    const r = root.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    busy = true; dirty = false; lastAt = now;
    const shown = root, { w, h, svg } = picture(), img = new win.Image();
    const done = () => { busy = false; };
    img.onerror = done;
    img.onload = () => {
      done();
      if (shown !== root) return;
      const k = Math.min(1.5, MAX_SIDE / r.width, MAX_SIDE / r.height), cw = Math.ceil(r.width * k), ch = Math.ceil(r.height * k);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; tex.dispose(); }
      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(img, -r.left * k, -r.top * k, w * k, h * k);
      const f = doc.activeElement;   // :focus does not reach a clone: ring the focused control ourselves
      if (f && f !== root && root.contains(f)) { const q = f.getBoundingClientRect(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4 * k; ctx.strokeRect((q.left - r.left) * k, (q.top - r.top) * k, q.width * k, q.height * k); }
      tex.needsUpdate = true; rect = r; paints++; mesh.visible = true;
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  return {
    mesh, canvas,
    get rect() { return rect; },      // the card's place on the page, as last painted (a laser hit maps back through it)
    get paints() { return paints; },
    show(el, now) {
      if (el !== root) { mo.disconnect(); root = el; rect = null; mesh.visible = false; dirty = !!el; if (el) mo.observe(el, { subtree: true, childList: true, attributes: true, characterData: true }); }
      if (root && dirty && !busy && now - lastAt >= gapMs) paint(now);
    },
  };
}

// lines: [{ text, size, color }]; a line with no text takes no room. Repainted only when the text changes.
export function createTextPanel({ doc = globalThis.document, w = 1024, h = 256 } = {}) {
  const canvas = doc.createElement('canvas'), ctx = canvas.getContext('2d'), { tex, mesh } = panelMesh(canvas);
  canvas.width = w; canvas.height = h;
  let was = null;
  return {
    mesh, canvas,
    set(lines) {
      const live = lines.filter(l => l.text), key = live.map(l => l.text).join('\n');
      if (key === was) return;
      was = key; ctx.clearRect(0, 0, w, h);
      if (live.length) {
        const total = live.reduce((s, l) => s + l.size * 1.3, 0);
        let y = (h - total) / 2;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineJoin = 'round';
        for (const l of live) {
          ctx.font = `700 ${l.size}px system-ui, sans-serif`;
          ctx.lineWidth = l.size * 0.22; ctx.strokeStyle = 'rgba(10,30,24,0.85)'; ctx.strokeText(l.text, w / 2, y, w - 24);
          ctx.fillStyle = l.color ?? '#fff'; ctx.fillText(l.text, w / 2, y, w - 24);
          y += l.size * 1.3;
        }
      }
      tex.needsUpdate = true;
    },
  };
}
