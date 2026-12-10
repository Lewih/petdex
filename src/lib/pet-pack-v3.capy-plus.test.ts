import { describe, expect, it } from "bun:test";

import {
  PET_ANIMATION_STATES,
  type PetAnimationState,
  parsePetPackV3,
} from "@/lib/pet-pack-v3";

// Real-world check: the Capy Plus pet (github.com/Lewih/hermes-capy-plus,
// 34 rows, built for Hermes Agent's pet.json) expressed as a v3 pack. The
// row and behavior lists are copied from its pet.json; Hermes names its
// states wave/jump/run, which map onto the canonical waving/jumping/running.
const STATE_ROWS = [
  "idle",
  "running-right",
  "running-left",
  "waving",
  "jumping",
  "failed",
  "waiting",
  "running",
  "review",
  "smiling",
  "crying",
  "thinking",
  "dancing",
  "tinkering",
  "juggling",
  "munching",
  "bird",
  "onsen",
  "sign",
  "laptop",
  "top-hat",
  "party-hat",
  "umbrella-hat",
  "mortarboard-hat",
  "hard-hat",
  "cowboy-hat",
  "propeller-hat",
  "bird-in",
  "yawn",
  "poked",
  "held",
  "falling",
  "landing",
  "waking",
];

const HERMES_BEHAVIORS = {
  idle: { rows: ["idle", "munching", "bird"] },
  failed: { row: "crying" },
  wave: { row: "smiling" },
  jump: { row: "smiling" },
  review: { rows: ["tinkering", "dancing", "juggling", "thinking", "laptop"] },
  waiting: { row: "sign" },
  run: { rows: ["tinkering", "dancing", "juggling", "thinking", "laptop"] },
  sleep: { row: "onsen", afterSeconds: 300 },
  poke: { row: "poked" },
  held: { row: "held" },
  fall: { row: "falling" },
  land: { row: "landing" },
  wake: { row: "waking" },
} as const;

const RENAME: Record<string, string> = {
  wave: "waving",
  jump: "jumping",
  run: "running",
};

function capyPlusPack() {
  const spec = (row: number) => ({ row, frames: 6 });
  const states: Record<string, { row: number; frames: number }> = {};
  const rows: Record<string, { row: number; frames: number }> = {};
  STATE_ROWS.forEach((name, row) => {
    if ((PET_ANIMATION_STATES as readonly string[]).includes(name)) {
      states[name as PetAnimationState] = spec(row);
    } else {
      rows[name] = spec(row);
    }
  });
  const behaviors = Object.fromEntries(
    Object.entries(HERMES_BEHAVIORS).map(([key, value]) => [
      RENAME[key] ?? key,
      value,
    ]),
  );
  return {
    schemaVersion: 3,
    slug: "capy-plus",
    displayName: "Capy Plus",
    license: "cc-by-sa",
    atlas: {
      width: 1536,
      height: STATE_ROWS.length * 208,
      frameWidth: 192,
      frameHeight: 208,
      states,
      rows,
    },
    behaviors,
    facing: "right",
  };
}

describe("Capy Plus as a v3 pack", () => {
  it("parses: 34 rows, 25 named extras, behaviors and facing", () => {
    const pack = parsePetPackV3(capyPlusPack());
    expect(STATE_ROWS).toHaveLength(34);
    expect(Object.keys(pack.atlas.rows ?? {})).toHaveLength(25);
    expect(pack.behaviors?.sleep).toEqual({ row: "onsen", afterSeconds: 300 });
    expect(pack.behaviors?.waving).toEqual({ row: "smiling" });
    expect(pack.facing).toBe("right");
  });

  it("keeps the nine canonical states on the first nine rows", () => {
    const { atlas } = parsePetPackV3(capyPlusPack());
    PET_ANIMATION_STATES.forEach((state, row) => {
      expect(atlas.states[state]?.row).toBe(row);
    });
  });
});
