// Every number the mechanics use. RULES.md says what each one means.
export const RULES = {
  runSpeed: 220,      // px per second, top speed on a roof
  runAccel: 1800,     // px per second squared, speeding up while a direction is held
  runDecel: 2400,     // px per second squared, slowing down when no direction is held
  airControl: 0.6,    // share of runAccel and runDecel that applies in the air
  gravity: 1500,      // px per second squared
  jumpHeight: 120,    // px the courier's feet rise on a full jump
  maxFallSpeed: 700,  // px per second
  coyoteMs: 100,      // a jump still works this long after running off an edge
  jumpBufferMs: 120,  // a jump pressed this long before landing still happens
  stickDeadzone: 0.25 // gamepad stick values smaller than this count as zero
};

// The bot harness and the mistake step change rules from the page address,
// for example ?set=coyoteMs:0. This runs before any other module reads RULES.
const set = new URLSearchParams(globalThis.location?.search ?? '').get('set');
for (const pair of set ? set.split(',') : []) {
  const [name, value] = pair.split(':');
  if (!(name in RULES) || !Number.isFinite(Number(value))) throw new Error(`unknown rule override ${pair}`);
  RULES[name] = Number(value);
}
