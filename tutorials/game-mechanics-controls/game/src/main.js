import Phaser from 'phaser';
import { RULES } from './rules.js';
import { PROBE_LEVELS, VIEW } from './level.js';
import { RunScene } from './scene.js';

const params = new URLSearchParams(location.search);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW.width,
  height: VIEW.height,
  backgroundColor: '#0d1326',
  input: { gamepad: true },
  physics: { default: 'arcade', arcade: { gravity: { y: 0 }, fps: 60, fixedStep: true } },
  scene: []
});
game.scene.add('run', RunScene, true, { seed: Number(params.get('seed') ?? 1), level: PROBE_LEVELS[params.get('level')] });

// A small window into the game for the Playwright tests and the bots.
// It reads state; it never moves the courier.
window.lantern = {
  game,
  rules: RULES,
  scene: () => game.scene.getScene('run'),
  state() {
    const s = game.scene.getScene('run');
    if (!s?.ready) return null;
    const b = s.courier.body;
    const cam = s.cameras.main;
    return {
      x: s.courier.x, y: s.courier.y, vx: b.velocity.x, vy: b.velocity.y,
      onGround: b.blocked.down || b.touching.down, outcome: s.outcome, frame: s.frame,
      camera: { scrollX: cam.scrollX, scrollY: cam.scrollY, width: cam.width, height: cam.height },
      controls: s.lastControls ?? null
    };
  }
};

if (params.has('bots')) {
  const { createBotLab } = await import('./botlab.js');
  window.botlab = createBotLab(game);
}
