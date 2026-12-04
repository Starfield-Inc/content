# Lantern Run: first scene

A courier carries a lantern across rooftops at night and brings it to a door.

## Tech

- Phaser 3 with Vite, plain JavaScript. `index.html` loads `src/main.js` as a module.
- Do not change `package.json` and do not add packages.
- Draw everything with Phaser shapes. No image or sound files.

## Screen

- The game is 960 by 540 pixels, Arcade physics, gravity 1000 down.
- A dark blue night sky with a few small stars.
- Under the game, the page has a `<p id="status">` line. It says `Find the lantern.` at the start.

## Rooftops

Three flat rooftops, solid from their top down to the bottom of the screen:

| Roof | Left x | Right x | Top y |
|------|--------|---------|-------|
| A    | 0      | 300     | 440   |
| B    | 380    | 620     | 400   |
| C    | 700    | 960     | 440   |

## Courier

- A rectangle 24 wide and 40 tall. It starts standing on roof A with its center at x 60.
- Left and Right arrow keys move it at 220 pixels per second. With no arrow held it stops.
- Up arrow or Space jumps with speed 480, only when it stands on a roof.

## Lantern

- A small yellow light standing on roof B with its center at x 500.
- When the courier touches it, the courier carries it above its head.
- The status line then says `Bring the lantern to the door.`

## Door

- A door 30 wide and 50 tall standing on roof C with its center at x 900.
- When the courier touches the door while carrying the lantern, the player wins.
- On a win the courier stops, the text `Lantern delivered!` shows in the middle of the game, and the status line says `Lantern delivered!`.
- Touching the door without the lantern does nothing.

## Test hook

Keep `window.lanternRun` up to date on every frame, so a browser test can read the game:

```js
window.lanternRun = {
  state: "playing", // "won" after a win
  player: { x: 60, y: 420, onGround: true }, // center of the courier
  hasLantern: false,
};
```

## Falling

- If the courier falls below the bottom of the screen, put it back on roof A with its center at x 60.
- If it was carrying the lantern, the lantern goes back to its place on roof B.
- Count the falls. `window.lanternRun.falls` starts at 0 and goes up by 1 on each fall.
- After a fall the status line says `Falls: 1` (with the real count), until the courier picks up the lantern.
