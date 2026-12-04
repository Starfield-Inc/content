# Lantern Run: how the courier moves

A courier carries a lantern across rooftops at night. These are the rules for how the courier moves and what ends a run.
Every number lives in `src/rules.js`. Code reads the number from `RULES` each time it needs it and never copies it into a constant, so a test can change one rule from the page address.

## Running

1. Left or right held: the courier speeds up by `runAccel` px/s² toward `runSpeed` px/s and never goes faster than `runSpeed`.
2. Nothing held, or both held: the courier slows down by `runDecel` px/s² until it stops. It never turns around by itself.
3. In the air the courier can still steer, with `airControl` times the ground acceleration and slowdown.

## Jumping

4. Gravity pulls the courier down at `gravity` px/s². It never falls faster than `maxFallSpeed` px/s.
5. A jump starts when jump is pressed, not while it is held. Holding jump after landing does not jump again.
6. A full jump lifts the courier's feet `jumpHeight` px. The take-off speed is `sqrt(2 * gravity * jumpHeight)`.
7. Coyote time: for `coyoteMs` ms after the courier runs off an edge without jumping, a jump press still jumps.
8. Jump buffer: a jump pressed up to `jumpBufferMs` ms before the courier lands happens on the frame it lands.
9. Time for rules 7 and 8 is counted only from the `dt` the game passes in, never from a clock, so a test that runs frames faster than real time gets the same result.
10. One press makes at most one jump.

## What ends a run

11. Roofs are solid. The courier lands on top of a roof and stops against its side. It never ends up inside a roof.
12. A chimney spark is a hit: when the courier's body overlaps a spark's body, call `scene.endRun('hit')`. The spark's body is already smaller than its picture, so a near miss is not a hit.
13. Touching the lantern post at the end of the level is the goal: call `scene.endRun('goal')`.
14. Falling below the screen is a fall. The scene already handles this one.

## Controls

15. Keyboard: left arrow or A runs left, right arrow or D runs right, Space, W or up arrow jumps.
16. Gamepad 1 (standard layout): left stick or d-pad runs, button 0 (A on most pads) jumps. Stick values smaller than `stickDeadzone` count as zero.
17. Keyboard and gamepad work at the same time.

## Camera

18. The camera follows the courier smoothly and keeps it near the middle of the screen.
19. The camera never shows anything left of x = 0 or right of the end of the level.

## The file to write: `src/mechanics.js`

The scene in `src/scene.js` calls three functions from `src/mechanics.js`:

- `setupMechanics(scene)`, once when a run starts. Set up gravity, collisions, overlaps and the camera here.
- `readControls(scene)`, every frame. Return `{ left, right, jump }`, three booleans from the keyboard and gamepad.
- `stepCourier(scene, controls, dt)`, every frame after the physics step. `dt` is the frame time in ms. Running and jumping happen here.

The scene gives you `scene.courier` (a rectangle with an Arcade Physics body), `scene.roofs`, `scene.sparks` (static groups), `scene.goal` (a static body), `scene.level` (the level data, with `width`) and `scene.endRun(outcome)`.
Bots call `stepCourier` with their own controls instead of `readControls`, so keep all movement in `stepCourier`.
