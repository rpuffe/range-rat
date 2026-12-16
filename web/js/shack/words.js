// The Rat Shack's words: the memos, the notes on the fridge, the things the vending machine does. Pure.
// Everything painted in the room (shack/signs.js) and every feed line the view says comes from here.

export const MEMOS = Object.freeze([
  { head: 'RE: THE ROOF', body: ['The break room roof is not', 'rated for golf balls.', 'Neither are you. Carry on.'] },
  { head: 'RE: BREAKS', body: ['Breaks are permitted.', 'The shift does not take one.', 'Plan accordingly.'] },
  { head: 'RE: THE FRIDGE', body: ['Food left over a weekend', 'becomes property of Regional.', 'Gary has a fork.'] },
  { head: 'RE: BALLS OUTSTANDING', body: ['A range ball is a loan.', 'We have noticed the loans.', 'All of them.'] },
  { head: 'RE: THE MOUSE', body: ['There is no mouse.', 'Stop feeding the mouse.'] },
  { head: 'RE: MORALE', body: ['Morale is up 4%.', 'Please do not ask', 'what it was before.'] },
  { head: 'RE: CASUAL FRIDAY', body: ['Hard hats remain mandatory.', 'The hat may be casual.'] },
  { head: 'RE: THE GOLD TOILET', body: ['Regional did not approve', 'a gold toilet. Regional', 'would like to see it.'] },
]);
export const NOTICE_TITLE = 'FAIRWAY HOLDINGS INTERNATIONAL · NOTICES';
export const INCIDENT_SIGN = 'DAYS SINCE LAST INCIDENT';
export const BATH_SIGN = Object.freeze({ head: 'EMPLOYEES', lines: ['MUST WASH BALLS', 'BEFORE RETURNING', 'TO WORK'], foot: 'This is the only one. Knock.' });
export const POSTER = Object.freeze({ head: 'HANG IN THERE', foot: 'The bell rings eventually.' });
export const SITE_SIGN = Object.freeze({ head: 'FUTURE SITE OF', foot: 'SOMETHING NICE' });
export const FRIDGE_NOTES = Object.freeze(["GARY'S. DO NOT.", 'Whose soup is this', 'Milk: day 1', 'I know it was you', 'Buy ketchup', 'Smile! :)']);
export const TV_CHANNELS = Object.freeze([
  { name: 'GOLF', line: 'LIVE: a man considers a putt' },
  { name: 'WEATHER', line: 'Today: balls. Tonight: balls.' },
  { name: 'SHOP', line: 'Bucket. Only $19.99. It is a bucket.' },
]);
export const ARCADE = Object.freeze({ title: 'PICKER PANIC', hi: 'HI  GARY  999999', lines: ['GAME OVER. Gary keeps the high score.', 'So close. Gary is still on top.', 'A new personal best. Gary is unmoved.'] });

// Feed lines, picked by a counter so they come round in order.
export const LINES = Object.freeze({
  fridgeOpen: ['A lunch, labelled GARY. Day 1 vintage.', 'One egg. It is looking back.', 'Ketchup packets. Hundreds.', 'The light works. Nothing else does.'],
  fridgeFancy: ['Range balls, on ice. Chilled to spec.', 'Sparkling water. Flat, but sparkling.', 'A cheese board. For the mouse. There is no mouse.'],
  vend: ['It takes the dollar. Nothing drops.', 'B4 is stuck. B4 is always stuck.', 'THUNK. A can of something warm.', 'It hums at you. Fondly.', 'CLUNK. A single range ball. Vintage.'],
  bell: ['Ding.', 'Ding. Nobody comes.', 'Service is a state of mind.', 'Ding. Dimples heard that.'],
  bellMany: 'A squeak, from the wall. There is no mouse.',
  flush: ['It flushes. Barely.', 'The handle comes off. You put it back.'],
  flushGold: ['It flushes with a small choir.', 'Regional felt that.'],
  plantDead: ['You water the dead fern. It stays dead.', 'The fern has seen things.'],
  plant: ['Watered. It likes you. It is a plant.'],
  sit: ['You sit. The shift does not.'],
  tank: ['A fish looks at you. Then away.', 'That one is called Bogey.'],
  gold: ['It holds nothing. It is perfect.', 'You may not put balls in it.'],
  site: ['A cardboard sign. Somebody has plans.'],
  tvOff: 'Click. The quiet is nice.',
  dartsBull: 'BULLSEYE. With a golf ball.',
  puttIn: 'In the cup!',
  boss: 'MOW-E is loose. Break over.',
  thrown: 'Knocked out of the Shack. Roof: not rated.',
  first: 'The Rat Shack. Staff only. Mostly.',
});
export const lineAt = (key, n = 0) => { const a = LINES[key]; return Array.isArray(a) ? a[((n | 0) % a.length + a.length) % a.length] : a ?? ''; };

// HUD prompts: a few words each. ibtn is Interact, btn is Use; the view fills them in.
export const PROMPT = Object.freeze({
  enter: 'go in', leave: 'step outside', closer: 'look closer', back: 'step back', next: 'next',
  door: 'step outside', board: 'read the notices', tv: 'TV', seat: 'sit', stand: 'stand up', sign: 'read the sign', toilet: 'flush',
  bell: 'ring the bell', fridge: 'fridge', vend: 'vending machine', locker: 'look in the locker', cabinet: 'inspect the trophies',
  swatch: 'next sample', darts: 'throw', photos: 'look at the photos', putt: 'putt', arcade: 'play', plant: 'water it', tank: 'look at the fish',
  gold: 'admire it', site: 'read the sign',
});
