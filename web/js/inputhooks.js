// Hooks the input lane leaves for other lanes (design/controls.md). Plain mutable state, read where needed.
//   floatUp:   main.js sets it each frame: A / Space held while swimming. The dive lane reads it.
export const inputHooks = { floatUp: false };
