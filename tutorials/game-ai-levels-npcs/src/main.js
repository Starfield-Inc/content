import Phaser from "phaser";
import { STARTER_LEVEL, extractMap, fitMap, validateLevel, fallbackLevel } from "./level.js";
import { levelMessages, copiesExample, npcMessages, guardReply } from "./prompts.js";
import { startModel } from "./ai-client.js";
import { pickModel } from "./model.js";

// 32 columns of 30 px fill the 960 px canvas, so the whole level is on screen.
const TILE = 30;
const params = new URLSearchParams(location.search);
const useModel = params.get("level") === "ai" || params.has("npc");
const seed = Number(params.get("seed") ?? 7);

// window.lantern is what the Playwright scripts read. The game itself does not need it.
const state = (window.lantern = { status: "starting", log: [] });
const say = (line) => {
  state.log.push(line);
  console.log(line);
};

const ATTEMPTS = 3;

// Ask the model for a level, check it, and use the seeded generator if no attempt can be finished.
async function makeLevel(model) {
  if (params.get("level") === "seed") return { rows: fallbackLevel(seed), source: `seeded level ${seed}` };
  if (params.get("level") !== "ai") return { rows: STARTER_LEVEL, source: "hand-made starter level" };
  const theme = params.get("theme") ?? "windy rooftops";
  let problem = "";
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    // A map is about 40 to 100 tokens. A reply that runs past 160 is stuck repeating a row.
    const reply = await model.chat(levelMessages(theme), 160, { temperature: 0.7, seed: seed + attempt });
    const rows = fitMap(extractMap(reply.text));
    const check = validateLevel(rows);
    problem = copiesExample(rows) ? "copied an example" : check.ok ? "" : check.problems[0];
    say(`attempt ${attempt}: ${reply.ms} ms, ${reply.tokens} tokens, ${problem || "can be finished"}`);
    say(reply.text.split("\n").slice(0, 10).join("\n"));
    if (!problem) return { rows, source: `model level "${theme}", attempt ${attempt}` };
  }
  return { rows: fallbackLevel(seed), source: `fallback seed ${seed}: ${ATTEMPTS} model levels failed (last: ${problem})` };
}

class Run extends Phaser.Scene {
  constructor() {
    super("run");
  }

  init(data) {
    this.level = data.level;
    this.model = data.model;
    this.modelName = data.modelName;
  }

  create() {
    const rows = this.level.rows;
    const width = rows[0].length * TILE;
    const height = 540;
    const top = height - rows.length * TILE;
    this.cameras.main.setBounds(0, 0, width, height);
    this.physics.world.setBounds(0, 0, width, height + 200);
    this.add.rectangle(0, 0, width, height, 0x141a2e).setOrigin(0);
    for (let i = 0; i < 70; i++) {
      this.add.circle((i * 397) % width, (i * 131) % (top + 60), 1 + (i % 2), 0xe8e2cf, 0.6);
    }
    this.add.circle(width - 120, 80, 30, 0xf4efd8);

    const roofs = this.physics.add.staticGroup();
    let start = { x: 0, y: 0 };
    let exit = { x: 0, y: 0 };
    rows.forEach((row, r) =>
      [...row].forEach((ch, c) => {
        const x = c * TILE + TILE / 2;
        const y = top + r * TILE + TILE / 2;
        if (ch === "#") {
          const roofTop = r === 0 || rows[r - 1][c] !== "#";
          roofs.add(this.add.rectangle(x, y, TILE, TILE, roofTop ? 0x4a5370 : 0x2c3248).setStrokeStyle(1, 0x1b2033));
        }
        if (ch === "S") start = { x, y };
        if (ch === "E") exit = { x, y };
      }),
    );

    this.exit = this.add.rectangle(exit.x, exit.y + 2, 6, TILE - 4, 0x8a6a3a);
    this.add.circle(exit.x, exit.y - 14, 7, 0xffd36b);
    this.add.circle(exit.x, exit.y - 14, 18, 0xffd36b, 0.18);

    this.npc = this.add.rectangle(start.x + TILE * 1.5, start.y + 2, 16, 26, 0x7fb0a0);
    this.add.text(this.npc.x, this.npc.y - 28, "Wren", { fontSize: "13px", color: "#bfe3d6" }).setOrigin(0.5);
    this.bubble = this.add.text(this.npc.x - 20, this.npc.y - 44, "", {
      fontSize: "14px", color: "#1a1208", backgroundColor: "#f4efd8", padding: { x: 8, y: 6 },
      wordWrap: { width: 300 },
    }).setOrigin(0, 1).setVisible(false);

    this.start = start;
    this.top = top;
    this.player = this.add.rectangle(start.x, start.y, 18, 26, 0xd9734a);
    this.glow = this.add.circle(start.x, start.y, 24, 0xffd36b, 0.22);
    this.physics.add.existing(this.player);
    this.player.body.setGravityY(1400);
    this.physics.add.collider(this.player, roofs);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);

    this.add.text(12, 10, this.modelName ? `${this.level.source}\nmodel: ${this.modelName}` : this.level.source, { fontSize: "14px", color: "#e8e2cf", backgroundColor: "#0b0e17cc", padding: { x: 6, y: 4 } })
      .setScrollFactor(0);
    // No key capture, so the talk box can still receive letters and spaces.
    this.keys = this.input.keyboard.addKeys("LEFT,RIGHT,UP,SPACE,A,D,W", false);
    this.done = false;
    this.setupTalk();
    state.status = "playing";
    state.source = this.level.source;
    state.rows = rows;
  }

  setupTalk() {
    const form = document.getElementById("talk");
    if (!this.model) return;
    form.hidden = false;
    const history = [];
    form.onsubmit = async (e) => {
      e.preventDefault();
      const input = document.getElementById("say");
      const text = input.value.trim().slice(0, 120);
      if (!text || state.status === "npc thinking") return;
      input.value = "";
      state.status = "npc thinking";
      this.bubble.setText("...").setVisible(true);
      const reply = await this.model.chat(npcMessages(history, text), 48);
      const line = guardReply(reply.text);
      say(`player: ${text}`);
      say(`model reply (${reply.ms} ms, ${reply.tokens} tokens): ${reply.text}`);
      say(`Wren says: ${line.text}${line.replaced ? ` [guard: ${line.replaced}]` : ""}`);
      history.push({ role: "user", content: text }, { role: "assistant", content: line.text });
      history.splice(0, history.length - 6);
      this.bubble.setText(`You: ${text}\nWren: ${line.text}`);
      state.status = "playing";
      state.lastReply = { ...reply, said: line.text, guard: line.replaced ?? null };
    };
  }

  update() {
    if (this.done) return;
    const body = this.player.body;
    const typing = document.activeElement?.id === "say";
    const left = this.keys.LEFT.isDown || this.keys.A.isDown;
    const right = this.keys.RIGHT.isDown || this.keys.D.isDown;
    // Speed and jump reach a little further than the validator assumes (see level.js).
    body.setVelocityX(typing ? 0 : left ? -180 : right ? 180 : 0);
    const jump = this.keys.UP.isDown || this.keys.SPACE.isDown || this.keys.W.isDown;
    if (jump && !typing && body.blocked.down) body.setVelocityY(-520);
    this.glow.setPosition(this.player.x + 8, this.player.y - 4);
    state.pos = { x: this.player.x / TILE, col: Math.floor(this.player.x / TILE), row: Math.floor((this.player.y - this.top) / TILE), grounded: body.blocked.down };
    if (this.player.y > this.physics.world.bounds.height - 100) {
      this.player.setPosition(this.start.x, this.start.y);
      body.setVelocity(0, 0);
    }
    if (Phaser.Math.Distance.Between(this.player.x, this.player.y, this.exit.x, this.exit.y) < 24) {
      this.done = true;
      state.status = "delivered";
      this.add.text(480, 200, "Lantern delivered", { fontSize: "24px", color: "#ffd36b" }).setOrigin(0.5).setScrollFactor(0);
    }
  }
}

async function boot() {
  let model = null;
  let modelName = "";
  if (useModel) {
    state.status = "loading model";
    const choice = await pickModel(params.get("engine"));
    model = startModel(choice, (text) => (state.progress = text));
    const loaded = await model.ready;
    modelName = `${choice.model} (${choice.engine})`;
    say(`model ${choice.model} (${choice.engine}${choice.device ? ", " + choice.device : ""}) loaded in ${loaded.ms} ms`);
  }
  state.status = "making level";
  const level = await makeLevel(model);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    width: 960,
    height: 540,
    backgroundColor: "#0b0e17",
    physics: { default: "arcade" },
    scene: [],
  });
  game.scene.add("run", Run, true, { level, model, modelName });
}

boot().catch((err) => {
  state.status = "error";
  say(`error: ${err.message}`);
});
