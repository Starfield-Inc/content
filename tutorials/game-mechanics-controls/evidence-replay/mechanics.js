import { RULES } from './rules.js';
import { VIEW } from './level.js';

// Moves a number toward a target by at most `step`, never past it.
const moveToward = (value, target, step) => {
  if (value < target) return Math.min(value + step, target);
  return Math.max(value - step, target);
};

export function setupMechanics(scene) {
  const { courier, level } = scene;
  const keyboard = scene.input.keyboard;
  scene.keys = {
    left: keyboard?.addKey('LEFT'),
    a: keyboard?.addKey('A'),
    right: keyboard?.addKey('RIGHT'),
    d: keyboard?.addKey('D'),
    space: keyboard?.addKey('SPACE'),
    w: keyboard?.addKey('W'),
    up: keyboard?.addKey('UP')
  };
  scene.jumpState = { held: false, buffer: 0, coyote: 0 };

  scene.physics.add.collider(courier, scene.roofs);
  scene.physics.add.overlap(courier, scene.sparks, () => scene.endRun('hit'));
  scene.physics.add.overlap(courier, scene.goal, () => scene.endRun('goal'));

  scene.cameras.main.setBounds(0, 0, level.width, VIEW.height);
  scene.cameras.main.startFollow(courier, true, 0.1, 0.1);
}

export function readControls(scene) {
  const k = scene.keys ?? {};
  const pad = scene.input.gamepad?.pad1;
  const stick = pad?.axes?.[0]?.value ?? 0;
  const deadzone = RULES.stickDeadzone;
  const button = (i) => Boolean(pad?.buttons?.[i]?.pressed);

  return {
    left: Boolean(k.left?.isDown || k.a?.isDown) || stick < -deadzone || button(14),
    right: Boolean(k.right?.isDown || k.d?.isDown) || stick > deadzone || button(15),
    jump: Boolean(k.space?.isDown || k.w?.isDown || k.up?.isDown) || button(0)
  };
}

export function stepCourier(scene, controls, dt) {
  if (scene.outcome) return;
  const body = scene.courier.body;
  const st = scene.jumpState;
  const seconds = dt / 1000;
  const onGround = body.blocked.down || body.touching.down;

  // Running: steer toward the held direction; with none (or both) held, slow down.
  const dir = controls.left === controls.right ? 0 : controls.left ? -1 : 1;
  const share = onGround ? 1 : RULES.airControl;
  if (dir !== 0) {
    body.setVelocityX(moveToward(body.velocity.x, dir * RULES.runSpeed, RULES.runAccel * share * seconds));
  } else {
    body.setVelocityX(moveToward(body.velocity.x, 0, RULES.runDecel * share * seconds));
  }

  // Jump timers, all counted from dt.
  const pressed = controls.jump && !st.held;
  st.held = controls.jump;
  if (pressed) st.buffer = RULES.jumpBufferMs;
  if (onGround) st.coyote = RULES.coyoteMs;

  if (st.buffer > 0 && (onGround || st.coyote > 0)) {
    body.setVelocityY(-Math.sqrt(2 * RULES.gravity * RULES.jumpHeight));
    st.buffer = 0;
    st.coyote = 0;
    return;
  }
  st.buffer = Math.max(0, st.buffer - dt);
  st.coyote = onGround ? st.coyote : Math.max(0, st.coyote - dt);

  // Gravity every frame, even on a roof, so the courier keeps pressing into it and stays grounded.
  body.setVelocityY(Math.min(body.velocity.y + RULES.gravity * seconds, RULES.maxFallSpeed));
}

