import { describe, expect, it } from "bun:test";

import {
  canonicalSpriteDimensions,
  detectSpriteAtlas,
  SPRITE_MAX_ROWS,
  withinSpriteLimits,
} from "@/lib/sprite-atlas";

describe("sprite atlas geometry", () => {
  it("recognizes classic and v2 canonical dimensions", () => {
    expect(detectSpriteAtlas(1536, 1872)).toMatchObject({
      version: 1,
      rows: 9,
      scale: 1,
    });
    expect(detectSpriteAtlas(1536, 2288)).toMatchObject({
      version: 2,
      rows: 11,
      scale: 1,
    });
  });

  it("recognizes preserved-ratio scaled sheets", () => {
    expect(detectSpriteAtlas(768, 936)).toMatchObject({
      version: 1,
      scale: 0.5,
    });
    expect(detectSpriteAtlas(3072, 4576)).toMatchObject({
      version: 2,
      scale: 2,
    });
  });

  it("keeps exact ratios for safe dimensions whose products exceed Number precision", () => {
    const scale = 4_000_000_000_000;
    const width = 1536 * scale;
    const height = 1872 * scale;
    expect(Number.isSafeInteger(width)).toBeTrue();
    expect(Number.isSafeInteger(height)).toBeTrue();
    expect(width * 1872).toBeGreaterThan(Number.MAX_SAFE_INTEGER);
    expect(height * 1536).toBeGreaterThan(Number.MAX_SAFE_INTEGER);
    expect(detectSpriteAtlas(width, height)).toMatchObject({
      version: 1,
      rows: 9,
      scale,
    });
  });

  it("rejects malformed, unsafe, and ambiguous dimensions", () => {
    expect(detectSpriteAtlas(1536, 2000)).toBeNull();
    expect(detectSpriteAtlas(256, 312)).toBeNull();
    expect(detectSpriteAtlas("1536", 1872)).toBeNull();
    expect(detectSpriteAtlas(Number.NaN, 1872)).toBeNull();
    expect(detectSpriteAtlas(Number.MAX_SAFE_INTEGER, 1872)).toBeNull();
  });

  it("recognizes taller sheets as v2 extensions, up to the row cap", () => {
    expect(detectSpriteAtlas(1536, 34 * 208)).toMatchObject({
      version: 2,
      rows: 34,
      scale: 1,
    });
    expect(detectSpriteAtlas(768, 34 * 104)).toMatchObject({
      version: 2,
      rows: 34,
      scale: 0.5,
    });
    expect(detectSpriteAtlas(1536, SPRITE_MAX_ROWS * 208)).toMatchObject({
      rows: SPRITE_MAX_ROWS,
    });
    expect(detectSpriteAtlas(1536, (SPRITE_MAX_ROWS + 1) * 208)).toBeNull();
    expect(detectSpriteAtlas(1536, 8 * 208)).toBeNull();
  });

  it("flags sheets over the dimension or pixel limits", () => {
    expect(withinSpriteLimits(1536, 2288)).toBeTrue();
    expect(withinSpriteLimits(3072, 4576)).toBeTrue();
    expect(withinSpriteLimits(1536, SPRITE_MAX_ROWS * 208)).toBeTrue();
    // 2x 40 rows: 3072 x 16640 is within neither limit.
    expect(withinSpriteLimits(3072, 16640)).toBeFalse();
    // Within the side limit but over the pixel budget (4x classic).
    expect(withinSpriteLimits(6144, 7488)).toBeFalse();
  });

  it("sizes canonical dimensions for an explicit row count", () => {
    expect(canonicalSpriteDimensions(2, 34)).toEqual({
      width: 1536,
      height: 34 * 208,
    });
  });

  it("keeps canonical dimensions tied to the declared version", () => {
    expect(canonicalSpriteDimensions(1)).toEqual({ width: 1536, height: 1872 });
    expect(canonicalSpriteDimensions(2)).toEqual({ width: 1536, height: 2288 });
  });
});
