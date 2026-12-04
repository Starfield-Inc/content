import Phaser from "phaser";

const WIDTH = 960;
const HEIGHT = 540;
const WALK_SPEED = 220;
const JUMP_SPEED = 480;

const STAR_POSITIONS = [
  [40, 50], [130, 110], [250, 60], [340, 150], [470, 40], [600, 100],
  [720, 60], [850, 130], [920, 40], [660, 170], [190, 200], [800, 210],
];

class LanternRunScene extends Phaser.Scene {
  constructor() {
    super("LanternRun");
  }

  create() {
    this.won = false;
    this.hasLantern = false;
    this.falls = 0;
    this.statusEl = document.getElementById("status");

    for (const [x, y] of STAR_POSITIONS) {
      this.add.circle(x, y, 1.5, 0xffffff, 0.8);
    }

    // The courier: 24 by 40, standing on roof A with center at x 60.
    this.player = this.add.rectangle(60, 420, 24, 40, 0xf4a261);
    this.physics.add.existing(this.player);

    // Roofs: solid from their top down to the bottom of the screen.
    this.makeRoof(0, 300, 440);
    this.makeRoof(380, 620, 400);
    this.makeRoof(700, 960, 440);

    // The lantern stands on roof B with center at x 500.
    this.lantern = this.add.circle(500, 392, 8, 0xffe066);

    // The door: 30 by 50, standing on roof C with center at x 900.
    this.door = this.add.rectangle(900, 415, 30, 50, 0x6b4226);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    this.publishState();
  }

  makeRoof(left, right, top) {
    const width = right - left;
    const height = HEIGHT - top;
    const roof = this.add.rectangle(left + width / 2, top + height / 2, width, height, 0x2a2d4a);
    this.physics.add.existing(roof, true);
    this.physics.add.collider(this.player, roof);
  }

  update() {
    const body = this.player.body;

    if (!this.won) {
      const left = this.cursors.left.isDown;
      const right = this.cursors.right.isDown;
      if (left && !right) {
        body.setVelocityX(-WALK_SPEED);
      } else if (right && !left) {
        body.setVelocityX(WALK_SPEED);
      } else {
        body.setVelocityX(0);
      }

      const jumpPressed =
        Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
        Phaser.Input.Keyboard.JustDown(this.spaceKey);
      if (jumpPressed && body.onFloor()) {
        body.setVelocityY(-JUMP_SPEED);
      }

      if (body.top > HEIGHT) {
        // Fell below the bottom of the screen: start over on roof A.
        this.fall();
      } else {
        if (!this.hasLantern && this.overlaps(this.player, this.lantern)) {
          this.hasLantern = true;
          this.statusEl.textContent = "Bring the lantern to the door.";
        }

        if (this.hasLantern) {
          // Carry the lantern above the courier's head.
          this.lantern.x = this.player.x;
          this.lantern.y = this.player.y - 28;

          if (this.overlaps(this.player, this.door)) {
            this.win();
          }
        }
      }
    } else {
      body.setVelocityX(0);
    }

    this.publishState();
  }

  fall() {
    this.falls += 1;
    this.hasLantern = false;

    // Back to roof A, center at x 60, standing on it.
    this.player.setPosition(60, 420);
    this.player.body.reset(60, 420);

    // The lantern goes back to its place on roof B.
    this.lantern.setPosition(500, 392);

    this.statusEl.textContent = `Falls: ${this.falls}`;
  }

  win() {
    this.won = true;
    this.player.body.setVelocityX(0);
    this.statusEl.textContent = "Lantern delivered!";
    this.add
      .text(WIDTH / 2, HEIGHT / 2, "Lantern delivered!", {
        fontFamily: "sans-serif",
        fontSize: "40px",
        color: "#ffe066",
      })
      .setOrigin(0.5);
  }

  overlaps(a, b) {
    return Phaser.Geom.Intersects.RectangleToRectangle(a.getBounds(), b.getBounds());
  }

  publishState() {
    const body = this.player.body;
    window.lanternRun = {
      state: this.won ? "won" : "playing",
      player: {
        x: this.player.x,
        y: this.player.y,
        onGround: body.onFloor(),
      },
      hasLantern: this.hasLantern,
      falls: this.falls,
    };
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: "#0b1230",
  physics: {
    default: "arcade",
    arcade: { gravity: { y: 1000 }, debug: false },
  },
  scene: [LanternRunScene],
});
