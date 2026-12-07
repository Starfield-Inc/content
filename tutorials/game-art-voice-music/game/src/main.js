import Phaser from 'phaser';
import { playSfx } from './sfx.js';

const A = 'assets/';
const ROOFS = [
  { x: 0, w: 520, y: 430 },
  { x: 600, w: 360, y: 380 },
  { x: 1040, w: 420, y: 440 },
  { x: 1540, w: 520, y: 400 },
];

// Every sound the game starts goes into this log, with the audio clock time and the
// output level a moment later, so a test can prove playback without hearing it.
const played = [];
window.__played = played;
window.__roofs = ROOFS;

class LanternRun extends Phaser.Scene {
  preload() {
    this.load.image('skyline', A + 'sprites/skyline.png');
    this.load.image('rooftop', A + 'sprites/rooftop.png');
    this.load.image('courier', A + 'sprites/courier.png');
    this.load.image('lantern', A + 'sprites/lantern.png');
    this.load.json('lines', A + 'voice/lines.json');
    this.load.audio('music', A + 'music/night-loop.wav');
    this.load.on('filecomplete-json-lines', (key, type, lines) => {
      for (const line of lines) this.load.audio(line.id, A + 'voice/' + line.file);
    });
  }

  create() {
    const worldWidth = 2060;
    this.physics.world.setBounds(0, 0, worldWidth, 700);
    this.add.image(0, 0, 'skyline').setOrigin(0).setDisplaySize(960, 540).setScrollFactor(0);

    const roofs = this.physics.add.staticGroup();
    for (const r of ROOFS) {
      const roof = this.add.tileSprite(r.x, r.y, r.w, 540 - r.y + 60, 'rooftop').setOrigin(0).setTileScale(0.25);
      roofs.add(roof);
    }

    this.courier = this.physics.add.sprite(80, 300, 'courier').setScale(96 / this.textures.get('courier').source[0].height);
    this.courier.body.setSize(this.courier.width * 0.5, this.courier.height * 0.9);
    this.physics.add.collider(this.courier, roofs, () => this.onLand());

    this.lantern = this.physics.add.staticImage(1900, 340, 'lantern');
    this.lantern.setScale(56 / this.lantern.height).refreshBody();
    this.physics.add.overlap(this.courier, this.lantern, () => this.onPickup());

    this.cameras.main.setBounds(0, 0, worldWidth, 540).startFollow(this.courier, true, 0.1, 0.1);
    this.keys = this.input.keyboard.createCursorKeys();
    this.subtitle = this.add.text(480, 500, 'Press any key to start', {
      font: '20px system-ui, sans-serif', color: '#f6e7c1', backgroundColor: '#000a', padding: { x: 10, y: 6 },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(10);
    this.nowPlaying = this.add.text(12, 10, '', { font: '14px monospace', color: '#9fd0ff' }).setScrollFactor(0).setDepth(10);

    const ctx = this.sound.context;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.sound.masterVolumeNode.connect(this.analyser);

    this.lines = Object.fromEntries(this.cache.json.get('lines').map((l) => [l.who, l]));
    this.physics.pause();
    this.input.keyboard.once('keydown', () => this.start());
  }

  level() {
    const data = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(data);
    return Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length);
  }

  log(what, key, extra = {}) {
    const ctx = this.sound.context;
    const entry = { what, key, audioTime: +ctx.currentTime.toFixed(3), state: ctx.state, ...extra };
    played.push(entry);
    this.time.delayedCall(300, () => { entry.levelAfter300ms = +this.level().toFixed(4); });
  }

  say(who) {
    const line = this.lines[who];
    const sound = this.sound.add(line.id);
    sound.play();
    this.subtitle.setText(`${line.name}: "${line.text}"`);
    this.log('voice', line.file, { seconds: +sound.duration.toFixed(2) });
  }

  sfx(name) {
    playSfx(this.sound.context, this.sound.masterVolumeNode, name);
    this.log('sfx', name);
  }

  status() {
    const ctx = this.sound.context;
    return { context: ctx.state, audioTime: +ctx.currentTime.toFixed(2), level: +this.level().toFixed(4),
      musicPlaying: this.music.isPlaying, musicPosition: +this.music.seek.toFixed(2), musicLoops: this.music.loop };
  }

  start() {
    this.physics.resume();
    this.music = this.sound.add('music', { loop: true, volume: 0.5 });
    this.music.play();
    this.nowPlaying.setText('music: night-loop.wav (loop)');
    this.log('music', 'night-loop.wav', { seconds: +this.music.duration.toFixed(2), loop: this.music.loop });
    this.say('lamplighter');
  }

  onLand() {
    if (this.wasInAir && this.courier.body.blocked.down) this.sfx('land');
    this.wasInAir = false;
  }

  onPickup() {
    if (this.lantern.visible === false) return;
    this.lantern.setVisible(false);
    this.lantern.body.enable = false;
    this.sfx('pickup');
    this.say('dispatcher');
  }

  update() {
    if (this.physics.world.isPaused) return;
    const body = this.courier.body;
    const speed = 240;
    if (this.keys.left.isDown) this.courier.setVelocityX(-speed).setFlipX(true);
    else if (this.keys.right.isDown) this.courier.setVelocityX(speed).setFlipX(false);
    else this.courier.setVelocityX(0);

    if ((this.keys.up.isDown || this.keys.space.isDown) && body.blocked.down) {
      this.courier.setVelocityY(-560);
      this.wasInAir = true;
      this.sfx('jump');
    }
    if (!body.blocked.down) this.wasInAir = true;

    if (this.courier.y > 640) {
      this.sfx('fall');
      this.courier.setPosition(80, 300).setVelocity(0, 0);
    }
  }
}

window.__game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  backgroundColor: '#0b0e17',
  physics: { default: 'arcade', arcade: { gravity: { y: 1300 } } },
  scene: LanternRun,
});
