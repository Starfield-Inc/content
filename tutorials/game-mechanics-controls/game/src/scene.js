import Phaser from 'phaser';
import { COURIER, FALL_LINE, GOAL_HEIGHT, SPARK, VIEW, makeLevel, randomFrom } from './level.js';

// src/mechanics.js is the file the coding agent writes. Until it exists the scene
// still loads, so you can look at the level before any mechanics are in.
const mechanics = Object.values(import.meta.glob('./mechanics.js', { eager: true }))[0] ?? null;
const NO_CONTROLS = { left: false, right: false, jump: false };
const MESSAGES = { goal: 'Lantern delivered', fell: 'Fell between the roofs', hit: 'Hit by a chimney spark', timeout: 'Out of time' };

export class RunScene extends Phaser.Scene {
  constructor() {
    super('run');
  }

  init(data) {
    this.level = data.level ?? makeLevel(data.seed ?? 1);
    this.bot = data.bot ?? null;
    this.outcome = null;
    this.frame = 0;
    this.ready = false;
  }

  create() {
    const { level } = this;
    this.drawSky();

    this.roofs = this.physics.add.staticGroup();
    for (const r of level.roofs) {
      const h = VIEW.height + 200 - r.y;
      const building = this.add.rectangle(r.x + r.w / 2, r.y + h / 2, r.w, h, 0x232b3f).setStrokeStyle(2, 0x3c4866);
      this.roofs.add(building);
      this.drawWindows(r);
    }

    this.sparks = this.physics.add.staticGroup();
    for (const s of level.sparks) {
      const spark = this.add.rectangle(s.x, s.y, SPARK.size, SPARK.size, 0xff7a2f);
      this.sparks.add(spark);
      spark.body.setSize(SPARK.hitbox, SPARK.hitbox);
    }

    this.goal = this.add.rectangle(level.goal.x, level.goal.y, 10, GOAL_HEIGHT, 0xffd36b);
    this.physics.add.existing(this.goal, true);

    this.courier = this.add.rectangle(level.start.x, level.start.y, COURIER.width, COURIER.height, 0x5ad1c4);
    this.physics.add.existing(this.courier);
    this.lanternGlow = this.add.image(0, 0, this.glowTexture()).setBlendMode(Phaser.BlendModes.ADD);
    this.lantern = this.add.circle(0, 0, 5, 0xffe9a8);
    this.events.on('postupdate', this.placeLantern, this);
    this.placeLantern();

    this.physics.world.setBounds(0, -400, level.width, VIEW.height + 800);
    this.hud = this.add.text(12, 10, '', { fontFamily: 'monospace', fontSize: '14px', color: '#e8ecf5' }).setScrollFactor(0).setDepth(10);
    this.banner = this.add.text(VIEW.width / 2, 150, '', { fontFamily: 'monospace', fontSize: '24px', color: '#ffd36b', align: 'center' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(10);

    if (mechanics) mechanics.setupMechanics(this);
    else this.banner.setText('src/mechanics.js is not written yet\nThe courier cannot move.');

    this.input.keyboard?.on('keydown-R', () => this.scene.restart({ level: this.level }));
    this.ready = true;
  }

  endRun(outcome) {
    if (this.outcome) return;
    this.outcome = outcome;
    this.courier.body.setVelocity(0, 0);
    this.courier.body.moves = false;
    this.banner.setText(`${MESSAGES[outcome]}\nPress R to run again`);
  }

  update(_time, delta) {
    this.frame += 1;
    if (!this.outcome) {
      const controls = this.bot ? this.bot(this) : mechanics ? mechanics.readControls(this) : NO_CONTROLS;
      this.lastControls = controls;
      if (mechanics) mechanics.stepCourier(this, controls, delta);
      if (this.courier.y > FALL_LINE) this.endRun('fell');
    }
    this.hud.setText(`Lantern Run   level ${this.level.seed ?? 'test'}   x ${Math.round(this.courier.x)}`);
  }

  placeLantern() {
    const x = this.courier.x + COURIER.width / 2 + 4;
    const y = this.courier.y - 2;
    this.lantern.setPosition(x, y);
    this.lanternGlow.setPosition(x, y);
  }

  glowTexture() {
    if (!this.textures.exists('glow')) {
      const tex = this.textures.createCanvas('glow', 96, 96);
      const g = tex.context.createRadialGradient(48, 48, 2, 48, 48, 48);
      g.addColorStop(0, 'rgba(255, 210, 120, 0.55)');
      g.addColorStop(1, 'rgba(255, 170, 60, 0)');
      tex.context.fillStyle = g;
      tex.context.fillRect(0, 0, 96, 96);
      tex.refresh();
    }
    return 'glow';
  }

  drawSky() {
    const rand = randomFrom(7);
    const width = this.level.width;
    this.add.circle(VIEW.width * 0.8, 70, 26, 0xf2f0e6).setScrollFactor(0.1);
    for (let i = 0; i < width / 12; i++) {
      this.add.circle(rand() * width, rand() * 240, rand() < 0.15 ? 1.6 : 1, 0xc9d3ff, 0.4 + rand() * 0.5).setScrollFactor(0.3);
    }
  }

  drawWindows(r) {
    const rand = randomFrom(r.x + r.y);
    for (let x = r.x + 16; x < r.x + r.w - 16; x += 28) {
      for (let y = r.y + 24; y < VIEW.height; y += 34) {
        if (rand() < 0.3) this.add.rectangle(x + 6, y, 10, 14, 0xffd36b, 0.55);
      }
    }
  }
}
