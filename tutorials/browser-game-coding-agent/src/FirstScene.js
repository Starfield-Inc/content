import Phaser from "phaser";

const WIDTH = 960;
const HEIGHT = 540;
const WALK_SPEED = 220;
const JUMP_SPEED = 480;
const COURIER_W = 24;
const COURIER_H = 40;
const LANTERN_SIZE = 16;

// Roofs: left x, right x, top y. Solid from the top down to the bottom of the screen.
const ROOFS = [
  { left: 0, right: 300, top: 440 },
  { left: 380, right: 620, top: 400 },
  { left: 700, right: 960, top: 440 },
];

const STARS = [
  [40, 50], [120, 130], [210, 40], [330, 110], [430, 60], [520, 150],
  [610, 40], [700, 110], [790, 70], [880, 150], [930, 30], [260, 200],
  [560, 230], [840, 240], [160, 280],
];

// Box overlap test. Each box is { x, y, w, h } with x and y at its center.
function overlaps(a, b) {
  return (
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 &&
    Math.abs(a.y - b.y) < (a.h + b.h) / 2
  );
}

export default class FirstScene extends Phaser.Scene {
  constructor() {
    super("FirstScene");
  }

  create() {
    this.state = "playing";
    this.hasLantern = false;
    this.falls = 0;
    this.statusEl = document.getElementById("status");

    // Night sky with a few small stars.
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x0b1a33);
    for (const [x, y] of STARS) {
      this.add.circle(x, y, 1.5, 0xffffff, 0.8);
    }

    // Rooftops: static bodies from their top down to the bottom of the screen.
    const roofBodies = ROOFS.map((roof) => {
      const w = roof.right - roof.left;
      const h = HEIGHT - roof.top;
      const rect = this.add.rectangle(roof.left + w / 2, roof.top + h / 2, w, h, 0x2a2f3a);
      this.physics.add.existing(rect, true);
      return rect;
    });

    // Courier: stands on roof A with its center at x 60.
    this.player = this.add.rectangle(60, ROOFS[0].top - COURIER_H / 2, COURIER_W, COURIER_H, 0xffb347);
    this.physics.add.existing(this.player);
    this.physics.add.collider(this.player, roofBodies);

    // Lantern: small yellow light standing on roof B with its center at x 500.
    this.lantern = this.add.container(500, ROOFS[1].top - LANTERN_SIZE / 2);
    this.lantern.add([
      this.add.circle(0, 0, 14, 0xffe066, 0.25),
      this.add.circle(0, 0, 7, 0xffe066),
    ]);

    // Door: 30 wide and 50 tall, standing on roof C with its center at x 900.
    this.door = { x: 900, y: ROOFS[2].top - 25, w: 30, h: 50 };
    this.add.rectangle(this.door.x, this.door.y, this.door.w, this.door.h, 0x6b3e1e);
    this.add.circle(this.door.x + 8, this.door.y + 2, 2, 0xffd966);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    this.publish();
  }

  update() {
    if (this.state === "playing" && this.player.y > HEIGHT) {
      this.fall();
    }

    const body = this.player.body;
    const onGround = body.blocked.down || body.touching.down;

    if (this.state === "playing") {
      if (this.cursors.left.isDown) {
        body.setVelocityX(-WALK_SPEED);
      } else if (this.cursors.right.isDown) {
        body.setVelocityX(WALK_SPEED);
      } else {
        body.setVelocityX(0);
      }

      const jumpPressed =
        Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
        Phaser.Input.Keyboard.JustDown(this.spaceKey);
      if (jumpPressed && onGround) {
        body.setVelocityY(-JUMP_SPEED);
      }

      const courier = { x: this.player.x, y: this.player.y, w: COURIER_W, h: COURIER_H };

      if (!this.hasLantern) {
        const lanternBox = { x: this.lantern.x, y: this.lantern.y, w: LANTERN_SIZE, h: LANTERN_SIZE };
        if (overlaps(courier, lanternBox)) {
          this.hasLantern = true;
          this.statusEl.textContent = "Bring the lantern to the door.";
        }
      }

      if (this.hasLantern) {
        // The courier carries the lantern above its head.
        this.lantern.setPosition(this.player.x, this.player.y - COURIER_H / 2 - 10);

        if (overlaps(courier, this.door)) {
          this.win();
        }
      }
    } else {
      body.setVelocityX(0);
    }

    this.publish(onGround);
  }

  // The courier fell below the screen: back to roof A, count the fall, and put the lantern back on roof B.
  fall() {
    this.falls += 1;
    this.player.body.reset(60, ROOFS[0].top - COURIER_H / 2);
    if (this.hasLantern) {
      this.hasLantern = false;
      this.lantern.setPosition(500, ROOFS[1].top - LANTERN_SIZE / 2);
    }
    this.statusEl.textContent = `Falls: ${this.falls}`;
  }

  win() {
    this.state = "won";
    this.player.body.setVelocity(0, 0);
    this.statusEl.textContent = "Lantern delivered!";
    this.add
      .text(WIDTH / 2, HEIGHT / 2, "Lantern delivered!", {
        fontFamily: "sans-serif",
        fontSize: "48px",
        color: "#ffe066",
        stroke: "#000000",
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(10);
  }

  publish(onGround) {
    const body = this.player.body;
    const grounded = onGround ?? (body.blocked.down || body.touching.down);
    window.lanternRun = {
      state: this.state,
      player: { x: this.player.x, y: this.player.y, onGround: !!grounded },
      hasLantern: this.hasLantern,
      falls: this.falls,
    };
  }
}
