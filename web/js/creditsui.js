// fb4-polish: the title card's "Credits" button (next to Controls) unfolds one quiet line: the 3D models' authors and
// licences, from GET /api/credits (server/server.mjs reads CREDITS.md at start; web/js/credits.js). A plain <button>, so
// the pad's menu focus walks to it like Controls. The DOM is written once, when the line arrives.
export async function initCredits({ doc = globalThis.document, get = () => fetch('/api/credits').then(r => r.json()) } = {}) {
  const toggle = doc?.getElementById('credits-toggle'), line = doc?.getElementById('credits-line');
  if (!toggle || !line) return false;
  let text = '';
  try { text = String((await get())?.line ?? ''); } catch { /* no line: the button stays hidden */ }
  if (!text) return false;
  line.textContent = text;
  toggle.classList.remove('hidden');
  toggle.addEventListener('click', () => {
    const open = line.classList.toggle('hidden') === false;
    toggle.setAttribute('aria-expanded', String(open));
  });
  return true;
}
