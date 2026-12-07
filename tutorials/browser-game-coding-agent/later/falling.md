
## Falling

- If the courier falls below the bottom of the screen, put it back on roof A with its center at x 60.
- If it was carrying the lantern, the lantern goes back to its place on roof B.
- Count the falls. `window.lanternRun.falls` starts at 0 and goes up by 1 on each fall.
- After a fall the status line says `Falls: 1` (with the real count), until the courier picks up the lantern.
