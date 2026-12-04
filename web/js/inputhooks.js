// Hooks the input lane leaves for other lanes (design/controls.md). Plain mutable state, read where needed.
//   cycleHand: the washer lane sets a function; Y / Q calls it (empty / knife -> washer -> back).
//   floatUp:   main.js sets it each frame: A / Space held while swimming. The dive lane reads it.
export const inputHooks = { cycleHand: null, floatUp: false };
