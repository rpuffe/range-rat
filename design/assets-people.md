# Asset swarm, lane 1: Gary and the four Rats

The owner asked for "the rest ... much further". This lane replaces the procedural people (capsules and spheres)
with a rigged CC0 character, for **the four Rats and Gary only**. Customers and crowds stay procedural (CPU).
Everything keeps its old build as the fallback, and **`?models=off`** (or `?classic`) in the URL shows it.

| Before: the procedural Rats (`?models=off`) | After: the rigged Rats |
|---|---|
| ![](shots/people-rats-before.jpg) | ![](shots/people-rats-after.jpg) |

Same poses on both: idle, walk, address, swing, impact. Below, the rest of the row (knocked, cheer, bucket carry):

![The rigged Rats: knocked flat, cheering with both arms up, walking with the bucket](shots/people-rats-after-2.jpg)

| Gary in his cart, before | after |
|---|---|
| ![](shots/people-gary-before.png) | ![](shots/people-gary-after.png) |

## The approach: the game's pose code, on a real skeleton

`people.js` already computes everything about a pose: joint angles (hips, knees, spine, head), a two-bone IK to a hand
target for each arm, and the club's position. That stays untouched. A new module, `web/js/rigmodel.js`, **copies that
pose onto the model's bones** each frame:

- **Legs and spine:** the procedural joint rotations, composed onto each bone's rest orientation.
- **Arms:** the same IK to the same hand target, solved with the model's own bone lengths (they match the procedural ones
  to within a few cm).
- **Feet:** pinned to the ground by the model's own ankle height (its legs are shorter than the procedural ones). A hopping
  or lying person keeps the pose's own height.

Because the pose code is unchanged, **the swing, the knockdown, the cheer and the blends keep their exact timing and
feel**, and every prop stays where it was: the bucket, tube, wand and club still hang from the (hidden) procedural
hand targets, which the model's hands reach, and the club bag and the pressure-washer gear stay on their groups.

## What shipped

- **The Rats** (`rat.glb`): the model's Shirt material is the Rat's **crew colour**, with its own skin and hair colour; the
  stars' **cap** (hat) and **safety vest** cosmetics are kept as procedural pieces parented to the model's Head and Torso
  bones, so they follow the body and recolour as before.
- **Gary** (`gary.glb`, "Man in Suit"): the cameo figure (the Lift ride, the return) is the rigged model with his tie
  flap kept. On his cart he sits in a new `sit` pose in people.js (hands on the wheel), in his navy blazer and green
  hat. The salute lifts his right hand to the brim and the hat with it; the clipboard moment lifts the arm in front of him
  (the same timers `main.js` already ran). Until the model has loaded, the old capsule driver shows.
- **The models:** Quaternius' "Man" (1,852 triangles, 221 KB) and "Man in Suit" (2,058 triangles, 280 KB), both CC0. They
  come with baked animation clips (500 KB to 1.5 MB), which the game doesn't use, so `tools/glbstrip.mjs` (plain Node)
  strips them. They share one 31-bone skeleton and use flat-colour materials, so recolouring a person is one material.
- **Draw calls:** each rigged person is 2 skinned meshes (the shirt, which casts the shadow, and the rest as one mesh with a
  group per colour): 6 draw calls, against the procedural person's 12. The vest and hat are 2 more small meshes on the Rats.

## Performance (the ×6-throttled headless bench, under swarm load)

At 4P (me plus three hired Rats, all rigged), looking at the field, `?models=off` against the default:

| Graphics | Build | avg ms | p95 ms | draw calls |
|---|---|---|---|---|
| Low | procedural | 45.2 | 70.8 | 252 |
| Low | **rigged** | 47.6 | 66.7 | 244 |
| High | procedural | 49.7 | 75.0 | 255 |
| High | **rigged** | 53.7 | 75.0 | 245 |

- That's **+2.4 ms (+5%) on Low and +4.0 ms (+8%) on High** at the ×6 throttle, with fewer draw calls and an unchanged p95.
- **How it got there:** the first version read +5.6 ms and +7.5 ms. Three fixes:
  1. six skinned meshes per person became two (each one costs a skeleton update and a bone-texture upload every frame);
  2. the cached rest orientation of the undriven parent bone replaced a per-frame matrix sweep;
  3. the final `updateMatrixWorld` was left to the renderer.
- **The pose update itself is cheap:** about 43 µs a person per frame in node, against 15 µs procedural, so under 1 ms even
  at ×6 with five rigged people. The rest of the cost is the renderer's skinning work.
- **Numbers were taken under swarm load** on a shared machine, and one baseline page read frozen numbers (the throttle
  hadn't taken) and was dropped, as in `design/models-pilot.md`. The lead's clean headful smoke is the check that
  matters; an Xbox is the real test of whether +5% is acceptable.
- **A bug the bench caught:** my first baseline compared rigged against rigged, because the `?models=off` regex in
  people.js held a literal backspace (an escaping slip in my edit script). Nothing in the first set of numbers was
  usable. Fixed, with a test that loads `people.js` under each query string.

## Decision

- **Gary: ships on by default.** He's one person, only on site during a visit, and the upgrade is large.
- **The Rats: ship on by default too.** The feel holds: the pose code is the same, the hands reach the same targets within
  a few cm, and the shots show the swing, knockdown, cheer and bucket carry intact. The cost is small but real
  (+5% on Low at 4P). If the Xbox disagrees, `?models=off` is the switch; the fallback is also automatic if the models fail
  to load.
- **Follow-up for the owner's call:** make Auto graphics drop the rigs when its p95 steps down (a one-line hook in
  `perf.js`), so a struggling Xbox falls back to the procedural people by itself. I did not add it: it touches the
  perf module, which this lane doesn't own.

## What stays procedural, and what isn't done

- **Customers and crowds:** untouched (never rigged; a test checks only the crew's Rats ask).
- **Crew-cart drivers** (the capsule and sphere of whoever drives a cart): still procedural; they're mostly seen from
  behind inside the cage. An easy next step with the `sit` pose.
- **Per-Rat build width** (0.92 to 1.12) isn't applied to the rigged body (non-uniform scale would shear the rotated limbs).
- **Hair and face** are the model's own; the Rats' random hairstyle is not. Skin, hair colour, shirt, hat and vest are.

## Tests

`test/people-rig.test.mjs` builds real rigged people under node (the bare `three` resolves to `web/lib`, and the vendored
GLTFLoader parses the shipped `.glb`). It checks:
- the fallback before a model loads, and after a failed load, which never throws;
- the budgets: skeleton, no baked animations, ≤ 10k triangles, ≤ 500 KB;
- the credits;
- the retargeting itself: the hands reach the procedural targets for idle, carry, address, swing and cheer; the feet stay
  pinned for standing, walking, swinging and sitting; the knockdown lies down and gets up; Gary's thighs run forward and
  his head stays under a 1.9 m cart roof, with the salute raising his hand;
- `?models=off` and `?classic`;
- that only the crew's Rats ask for a rig.
