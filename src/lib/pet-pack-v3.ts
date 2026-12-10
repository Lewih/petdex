import { z } from "zod";

import { SPRITE_MAX_PIXELS, SPRITE_MAX_ROWS } from "@/lib/sprite-atlas";

export const PET_PACK_V3_SCHEMA_VERSION = 3 as const;

export const PET_ANIMATION_STATES = [
  "idle",
  "running-right",
  "running-left",
  "waving",
  "jumping",
  "failed",
  "waiting",
  "running",
  "review",
] as const;

export type PetAnimationState = (typeof PET_ANIMATION_STATES)[number];

export const PET_LICENSES = [
  "unspecified",
  "cc0",
  "cc-by",
  "cc-by-sa",
  "cc-by-nc",
  "all-rights-reserved",
] as const;

export type PetLicense = (typeof PET_LICENSES)[number];

export const GAME_DERIVATABLE_LICENSES = ["cc0", "cc-by", "cc-by-sa"] as const;

export type GameDerivatableLicense = (typeof GAME_DERIVATABLE_LICENSES)[number];

const GAME_DERIVATABLE_LICENSE_SET: ReadonlySet<string> = new Set(
  GAME_DERIVATABLE_LICENSES,
);

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const petAnimationStateSchema = z.enum(PET_ANIMATION_STATES);
export const petLicenseSchema = z.enum(PET_LICENSES);

export const PET_INTERACTION_BEHAVIORS = [
  "poke",
  "held",
  "fall",
  "land",
  "sleep",
  "wake",
] as const;

export const PET_BEHAVIOR_KEYS = [
  ...PET_ANIMATION_STATES,
  ...PET_INTERACTION_BEHAVIORS,
] as const;

export type PetBehaviorKey = (typeof PET_BEHAVIOR_KEYS)[number];

const EXTRA_ROW_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const CANONICAL_STATE_SET: ReadonlySet<string> = new Set(PET_ANIMATION_STATES);

export const petAtlasStateSpecSchema = z.object({
  row: z.int().nonnegative(),
  frames: z.int().positive(),
  frameDurationMs: z.int().positive().optional(),
});

export const petPackAtlasSchema = z
  .object({
    width: z.int().positive(),
    height: z.int().positive(),
    frameWidth: z.int().positive(),
    frameHeight: z.int().positive(),
    states: z
      .partialRecord(petAnimationStateSchema, petAtlasStateSpecSchema)
      .refine((states) => states.idle !== undefined, {
        message: "atlas.states must include the canonical 'idle' state",
      }),
    // Optional named rows beyond the nine canonical states.
    rows: z
      .record(
        z
          .string()
          .min(1)
          .max(32)
          .regex(
            EXTRA_ROW_NAME_PATTERN,
            "row name must be lowercase kebab-case",
          ),
        petAtlasStateSpecSchema,
      )
      .optional(),
  })
  .superRefine((atlas, ctx) => {
    if (atlas.width % atlas.frameWidth !== 0) {
      ctx.addIssue({
        code: "custom",
        path: ["width"],
        message: "atlas.width must be an integer multiple of atlas.frameWidth",
      });
    }

    if (atlas.height % atlas.frameHeight !== 0) {
      ctx.addIssue({
        code: "custom",
        path: ["height"],
        message:
          "atlas.height must be an integer multiple of atlas.frameHeight",
      });
    }

    const columns = Math.floor(atlas.width / atlas.frameWidth);
    const rows = Math.floor(atlas.height / atlas.frameHeight);

    if (rows > SPRITE_MAX_ROWS) {
      ctx.addIssue({
        code: "custom",
        path: ["height"],
        message: `atlas has ${rows} rows; the maximum is ${SPRITE_MAX_ROWS}`,
      });
    }
    if (atlas.width * atlas.height > SPRITE_MAX_PIXELS) {
      ctx.addIssue({
        code: "custom",
        path: ["width"],
        message: `atlas exceeds ${SPRITE_MAX_PIXELS} pixels`,
      });
    }

    const groups = [
      ["states", atlas.states],
      ["rows", atlas.rows ?? {}],
    ] as const;
    for (const [group, specs] of groups) {
      for (const [stateName, spec] of Object.entries(specs)) {
        if (!spec) continue;
        if (spec.row >= rows) {
          ctx.addIssue({
            code: "custom",
            path: [group, stateName, "row"],
            message: `${group} '${stateName}' row ${spec.row} exceeds atlas row count ${rows}`,
          });
        }
        if (spec.frames > columns) {
          ctx.addIssue({
            code: "custom",
            path: [group, stateName, "frames"],
            message: `${group} '${stateName}' frames ${spec.frames} exceeds atlas column count ${columns}`,
          });
        }
      }
    }

    if (Object.keys(atlas.rows ?? {}).length > SPRITE_MAX_ROWS) {
      ctx.addIssue({
        code: "custom",
        path: ["rows"],
        message: `atlas.rows names more than ${SPRITE_MAX_ROWS} rows`,
      });
    }

    // Two names on one grid row would draw the same art for different
    // meanings, which is always an authoring mistake.
    const seenRows = new Map<number, string>();
    for (const [group, specs] of groups) {
      for (const [name, spec] of Object.entries(specs)) {
        if (!spec) continue;
        const prior = seenRows.get(spec.row);
        if (prior !== undefined) {
          ctx.addIssue({
            code: "custom",
            path: [group, name, "row"],
            message: `${group} '${name}' reuses grid row ${spec.row} already used by '${prior}'`,
          });
        } else {
          seenRows.set(spec.row, name);
        }
      }
    }

    for (const name of Object.keys(atlas.rows ?? {})) {
      if (CANONICAL_STATE_SET.has(name)) {
        ctx.addIssue({
          code: "custom",
          path: ["rows", name],
          message: `atlas.rows '${name}' collides with a canonical state name`,
        });
      }
    }
  });

export const petPackSoundSchema = z.object({
  url: z.url(),
  volume: z.number().min(0).max(1).optional(),
});

export const petPackHitboxSchema = z.object({
  x: z.number().min(0),
  y: z.number().min(0),
  width: z.number().positive(),
  height: z.number().positive(),
});

export const petPackAnchorSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

const fighterStatSchema = z.int().min(1).max(100);

export const petPackFighterStatsSchema = z.object({
  hp: fighterStatSchema,
  attack: fighterStatSchema,
  defense: fighterStatSchema,
  speed: fighterStatSchema,
});

export const petPackGameSchema = z.object({
  hitbox: petPackHitboxSchema,
  anchor: petPackAnchorSchema,
  stats: petPackFighterStatsSchema,
});

const rowRefSchema = z.string().min(1).max(32);

// Unknown keys are stripped, not rejected: a pack stays valid for clients
// that only know part of the vocabulary.
export const petPackBehaviorSchema = z
  .object({
    row: rowRefSchema.optional(),
    rows: z.array(rowRefSchema).min(1).max(16).optional(),
    holdSeconds: z.int().min(1).max(3600).optional(),
    afterSeconds: z.int().min(10).max(86400).optional(),
  })
  .refine((b) => (b.row === undefined) !== (b.rows === undefined), {
    message: "behavior needs exactly one of 'row' or 'rows'",
  });

export const petPackBehaviorsSchema = z.object(
  Object.fromEntries(
    PET_BEHAVIOR_KEYS.map((key) => [key, petPackBehaviorSchema.optional()]),
  ) as Record<PetBehaviorKey, z.ZodOptional<typeof petPackBehaviorSchema>>,
);

export const PET_FACINGS = ["left", "right"] as const;

export const petPackV3Schema = z
  .object({
    schemaVersion: z.literal(PET_PACK_V3_SCHEMA_VERSION),
    slug: z
      .string()
      .min(1)
      .max(64)
      .regex(SLUG_PATTERN, "slug must be lowercase kebab-case"),
    displayName: z.string().trim().min(1).max(80),
    license: petLicenseSchema,
    atlas: petPackAtlasSchema,
    sound: petPackSoundSchema.optional(),
    game: petPackGameSchema.optional(),
    behaviors: petPackBehaviorsSchema.optional(),
    facing: z.enum(PET_FACINGS).optional(),
  })
  .superRefine((pack, ctx) => {
    for (const [key, behavior] of Object.entries(pack.behaviors ?? {})) {
      if (!behavior) continue;
      if (behavior.afterSeconds !== undefined && key !== "sleep") {
        ctx.addIssue({
          code: "custom",
          path: ["behaviors", key, "afterSeconds"],
          message: "afterSeconds is only valid on the 'sleep' behavior",
        });
      }
      const refs = behavior.rows ?? (behavior.row ? [behavior.row] : []);
      for (const ref of refs) {
        const declared =
          (CANONICAL_STATE_SET.has(ref) &&
            Object.hasOwn(pack.atlas.states, ref)) ||
          Object.hasOwn(pack.atlas.rows ?? {}, ref);
        if (!declared) {
          ctx.addIssue({
            code: "custom",
            path: ["behaviors", key],
            message: `behavior '${key}' names undeclared row '${ref}'`,
          });
        }
      }
    }

    if (!pack.game) return;
    const { hitbox } = pack.game;
    if (hitbox.x + hitbox.width > pack.atlas.frameWidth) {
      ctx.addIssue({
        code: "custom",
        path: ["game", "hitbox", "width"],
        message: "game.hitbox exceeds atlas.frameWidth",
      });
    }
    if (hitbox.y + hitbox.height > pack.atlas.frameHeight) {
      ctx.addIssue({
        code: "custom",
        path: ["game", "hitbox", "height"],
        message: "game.hitbox exceeds atlas.frameHeight",
      });
    }
  });

export type PetPackV3 = z.infer<typeof petPackV3Schema>;

export type GameEligibilityResult = {
  eligible: true;
  pack: PetPackV3;
  license: GameDerivatableLicense;
  requiresAttribution: boolean;
  requiresShareAlike: boolean;
};

export class PetPackLicenseError extends Error {
  readonly code = "INELIGIBLE_PET_LICENSE" as const;
  readonly slug: string;
  readonly license: PetLicense;

  constructor(slug: string, license: PetLicense) {
    super(
      `Pet pack "${slug}" has license "${license}", which is not eligible for derivative games`,
    );
    this.name = "PetPackLicenseError";
    this.slug = slug;
    this.license = license;
  }
}

export function isGameDerivatableLicense(
  license: PetLicense,
): license is GameDerivatableLicense {
  return GAME_DERIVATABLE_LICENSE_SET.has(license);
}

export function parsePetPackV3(input: unknown): PetPackV3 {
  return petPackV3Schema.parse(input);
}

export function assertGameEligiblePetPack(
  pack: PetPackV3,
): GameEligibilityResult {
  if (!isGameDerivatableLicense(pack.license)) {
    throw new PetPackLicenseError(pack.slug, pack.license);
  }

  return {
    eligible: true,
    pack,
    license: pack.license,
    requiresAttribution:
      pack.license === "cc-by" || pack.license === "cc-by-sa",
    requiresShareAlike: pack.license === "cc-by-sa",
  };
}
