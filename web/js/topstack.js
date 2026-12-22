// One column at the top centre of the screen for the pieces that show during a shift: the last-minute clock, the claim
// chip, the betting ticker and the "left out there" label. Each used to have its own fixed spot, and they covered each
// other. A piece that is hidden with display:none takes no room. ORDER is top to bottom: the label fades with opacity, so
// it keeps its room and goes last. The column's place is in index.html (#topstack): it drops below the MOW-E health bar.
export const ORDER = { clock: 1, claim: 2, ticker: 3, label: 4 };

export function stackTop(el, order, doc = globalThis.document) {
  let col = doc.getElementById('topstack');
  if (!col) {
    col = doc.createElement('div'); col.id = 'topstack';
    doc.body.append(col);
  }
  el.style.order = String(order);
  col.append(el);
  return el;
}
