// Wave 3 run lane (design/fb3-run.md): runtime bugs the browser sweep found, pinned in Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCentre, CENTRE, PRI } from '../web/js/centre.js';
import { garyBubbleShown } from '../web/js/centrehooks.js';

// scripts/sweep.mjs (club2 and club4, a 90 s shift): Gary's hello bubble came back the moment "Gary's coming" left the
// model, while the toast was still fading out on screen: two centre texts. The bubble now waits for the fade too.
test("Gary's bubble waits for the outgoing centre text's fade, then shows", () => {
  let t = 0; const c = createCentre({ now: () => t });
  c.request({ id: 'gary', pri: PRI.ALERT, kind: 'ALERT', text: "Gary's coming: clean up, then huddle.", secs: 3.5 });
  c.update();
  const shown = () => garyBubbleShown({ says: true, centreUp: !!c.up() || c.fading });
  assert.equal(shown(), false, 'under the toast');
  t = 3.6; c.update();
  assert.equal(c.up(), null, 'the model has let the toast go');
  assert.equal(shown(), false, 'but it is still fading on screen');
  t = 3.6 + CENTRE.FADE + 0.05; c.update();   // the fade runs from the update that let it go
  assert.equal(shown(), true, 'faded: his hello shows');
  const main = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /centreUp: !!sayer\.centre\.up\(\) \|\| sayer\.centre\.fading/, 'main.js passes the fade');
  const say = readFileSync(new URL('../web/js/say.js', import.meta.url), 'utf8');
  assert.match(say, /get fading\(\) \{ return model\.centre\.fading; \}/, 'say.js exposes it');
});

// The same sweep (club4-1p): a pay float at the return over Gary's hello. His bubble, when he is ahead of the camera,
// holds the centre like any centre text: the floats step aside (they vanish at once, as for the toast), and the floats
// also wait for an outgoing text's fade.
test("the pay floats give way to Gary's bubble in view, and to a fading centre text", async () => {
  const { worldTextHidden } = await import('../web/js/centrehooks.js');
  assert.equal(worldTextHidden({ garyBubble: true }), true);
  assert.equal(worldTextHidden({}), false);
  const main = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /const popsHidden = \(\) => worldTextHidden\(\{ centreUp: !!sayer\.centre\.up\(\) \|\| sayer\.centre\.fading, [^\n]*garyBubble: garyAhead\(\) \}\)/);
});
