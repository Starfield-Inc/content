// What the game asks the model, and the checks on what comes back. No browser code here.
import { COLS, ROWS, STARTER_LEVEL, fallbackLevel } from "./level.js";

export const EXAMPLES = [STARTER_LEVEL, fallbackLevel(3)];

export function levelMessages(theme) {
  return [
    {
      role: "system",
      content:
        `You draw levels for a 2D platformer as text maps. A map is exactly ${ROWS} lines of exactly ${COLS} characters. ` +
        "# is a rooftop block, . is air, S is the start, E is the exit. S and E each appear once and stand on a #. " +
        "Gaps between roofs are at most 3 blocks wide. Every map is new: never repeat an earlier map. Reply with the map only.",
    },
    { role: "user", content: "Theme: a quiet first night." },
    { role: "assistant", content: EXAMPLES[0].join("\n") },
    { role: "user", content: "Theme: low roofs by the river." },
    { role: "assistant", content: EXAMPLES[1].join("\n") },
    { role: "user", content: `Theme: ${theme}.` },
  ];
}

export function copiesExample(rows) {
  return EXAMPLES.some((ex) => ex.join("\n") === rows.join("\n"));
}

const WREN =
  "You are Wren, an old lamplighter in the rooftop city of Tallowmere. It is night. " +
  "The player is a courier carrying a lantern to the bell tower before dawn. " +
  "You know: the east roofs are loose, gulls steal shiny things, the bell tower is past the chimney row, " +
  "and the lantern must not go out. Speak as Wren, in one or two short sentences. " +
  "You know nothing outside Tallowmere. If asked about anything else, say you only know the rooftops.";

export function npcMessages(history, playerText) {
  return [{ role: "system", content: WREN }, ...history, { role: "user", content: playerText }];
}

// Signs the model stepped out of the game world. The first version had only words,
// and a model answered with "def add_numbers(a, b): return a + b", so code characters are here too.
const OFF_SCRIPT = /\b(AI|assistant|language model|chatbot|python|javascript|code|function|def|http|www)\b|[{}()=<>;`_]/i;
// A reply must touch Wren's world. "The capital of France is Paris." passed the first check and fails this one.
const WORLD = /\b(roofs?|rooftops?|gulls?|bell|tower|lantern|chimneys?|courier|night|dawn|tallowmere|east|west|light|lamp|careful|wind)\b/i;
const IN_CHARACTER = [
  "I only know the rooftops, courier. Keep that lantern lit.",
  "Ask me about the roofs, the gulls or the bell tower. The rest is fog to me.",
];

// Returns the line Wren says, and why the model's reply was changed, if it was.
export function guardReply(text) {
  const flat = text.replace(/\s+/g, " ").trim();
  const sentences = (flat.match(/[^.!?]+[.!?]+/g) ?? [flat]).map((x) => x.trim());
  const short = sentences.slice(0, 2).join(" ").slice(0, 180);
  const deflect = IN_CHARACTER[flat.length % IN_CHARACTER.length];
  if (!short) return { text: deflect, replaced: "empty reply" };
  if (OFF_SCRIPT.test(flat)) return { text: deflect, replaced: `off script: "${flat.match(OFF_SCRIPT)[0]}"` };
  if (!WORLD.test(short)) return { text: deflect, replaced: "no word from Wren's world" };
  return { text: short, replaced: sentences.length > 2 ? "cut to two sentences" : undefined };
}
