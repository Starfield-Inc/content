import { RULES } from './rules.js';

// Moves value toward target by at most step, never past it.
function approach(value, target, step) {
  if (value < target) return Math.min(value + step, target);
  return Math.max(value - step, target);
}

export function setupMechanics(scene) {
  scene.physics.world.gravity.y = RULES.gravity;
  scene.mech = {
    prevJump: false, // jump was held last frame, so a press is a change from false to true
    buffer: 0,       // ms left in which a jump press still counts
    coyote: 0,       // ms left in which a jump still works after leaving a roof
    keys: scene.input.keyboard?.addKeys({ left: 'LEFT', a: 'A', right: 'RIGHT', d: 'D', jump: 'SPACE', w: 'W', up: 'UP' }) ?? {}
  };

  scene.physics.add.collider(scene.courier, scene.roofs);
  scene.physics.add.overlap(scene.courier, scene.sparks, () => scene.endRun('hit'));
  scene.physics.add.overlap(scene.courier, scene.goal, () => scene.endRun('goal'));

  const cam = scene.cameras.main;
  cam.setBounds(0, 0, scene.level.width, cam.height);
  cam.startFollow(scene.courier, true, 0.1, 0.1);
}

export function readControls(scene) {
  const k = scene.mech.keys;
  const pad = scene.input.gamepad?.pad1;
  const x = pad?.axes?.[0]?.getValue() ?? 0;
  const stick = Math.abs(x) >= RULES.stickDeadzone ? x : 0;
  const button = (i) => pad?.buttons?.[i]?.pressed === true;
  return {
    left: !!(k.left?.isDown || k.a?.isDown) || stick < 0 || button(14),
    right: !!(k.right?.isDown || k.d?.isDown) || stick > 0 || button(15),
    jump: !!(k.jump?.isDown || k.w?.isDown || k.up?.isDown) || button(0)
  };
}

export function stepCourier(scene, controls, dt) {
  const body = scene.courier.body;
  const m = scene.mech;
  const secs = dt / 1000;
  const ground = body.blocked.down || body.touching.down;
  const share = ground ? 1 : RULES.airControl;

  // Running. Both or neither held means slow down to a stop, never past zero.
  const dir = controls.left === controls.right ? 0 : controls.right ? 1 : -1;
  const vx = dir
    ? approach(body.velocity.x, dir * RULES.runSpeed, RULES.runAccel * share * secs)
    : approach(body.velocity.x, 0, RULES.runDecel * share * secs);
  body.setVelocityX(vx);

  // Jumping. A jump starts on a press, and a press is remembered for jumpBufferMs.
  const pressed = controls.jump && !m.prevJump;
  m.prevJump = controls.jump;
  if (pressed) m.buffer = RULES.jumpBufferMs;
  m.coyote = ground ? RULES.coyoteMs : Math.max(0, m.coyote - dt);

  if (m.buffer > 0 && (ground || m.coyote > 0)) {
    body.setVelocityY(-Math.sqrt(2 * RULES.gravity * RULES.jumpHeight));
    m.buffer = 0;
    m.coyote = 0;
  } else {
    m.buffer = Math.max(0, m.buffer - dt);
  }

  // Gravity itself comes from the physics world. Only the fall limit is applied here.
  body.setVelocityY(Math.min(body.velocity.y, RULES.maxFallSpeed));
}
