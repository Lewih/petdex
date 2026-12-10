export const SPRITE_COLUMNS = 8;
export const SPRITE_FRAME_WIDTH = 192;
export const SPRITE_FRAME_HEIGHT = 208;

export type SpriteAtlasVersion = 1 | 2;

export type SpriteAtlasLayout = {
  version: SpriteAtlasVersion;
  rows: number;
  width: number;
  height: number;
  scale: number;
};

/** Rows in the classic sheet; the nine canonical states sit above any extras. */
export const SPRITE_CLASSIC_ROWS = 9;
/** Upper bound on rows in one sheet (the 8x11 v2 sheet is the standard tall one). */
export const SPRITE_MAX_ROWS = 40;
/** Largest sheet (width x height, in pixels) any pipeline stage will decode. */
export const SPRITE_MAX_PIXELS = 16_777_216;
/** Tallest side any stage accepts: SPRITE_MAX_ROWS rows at 1x. */
export const SPRITE_MAX_DIMENSION = SPRITE_MAX_ROWS * SPRITE_FRAME_HEIGHT;

/** Size limits shared by submission validation and policy review. */
export function withinSpriteLimits(width: number, height: number): boolean {
  return (
    width <= SPRITE_MAX_DIMENSION &&
    height <= SPRITE_MAX_DIMENSION &&
    width * height <= SPRITE_MAX_PIXELS
  );
}

/**
 * Identify a supported atlas from its dimensions without decoding pixels.
 * Scaled sheets are accepted only when each row and column still lands on an
 * integer cell boundary. Callers that render fixed 192x208 cells can then
 * normalize them without introducing fractional crop boundaries.
 */
export function detectSpriteAtlas(
  width: unknown,
  height: unknown,
): SpriteAtlasLayout | null {
  if (
    typeof width !== "number" ||
    typeof height !== "number" ||
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return null;
  }

  const canonicalWidth = SPRITE_COLUMNS * SPRITE_FRAME_WIDTH;
  for (let rows = SPRITE_CLASSIC_ROWS; rows <= SPRITE_MAX_ROWS; rows++) {
    const canonicalHeight = rows * SPRITE_FRAME_HEIGHT;
    if (
      width % SPRITE_COLUMNS !== 0 ||
      height % rows !== 0 ||
      BigInt(width) * BigInt(canonicalHeight) !==
        BigInt(height) * BigInt(canonicalWidth)
    )
      continue;

    return {
      // Anything taller than the classic sheet extends v2.
      version: rows === SPRITE_CLASSIC_ROWS ? 1 : 2,
      rows,
      width,
      height,
      scale: width / canonicalWidth,
    };
  }

  return null;
}

export function canonicalSpriteDimensions(
  version: SpriteAtlasVersion,
  rows = version === 2 ? 11 : SPRITE_CLASSIC_ROWS,
) {
  return {
    width: SPRITE_COLUMNS * SPRITE_FRAME_WIDTH,
    height: rows * SPRITE_FRAME_HEIGHT,
  };
}
