import { describe, expect, it } from "bun:test";

import {
  buildCodexInstallUrl,
  isCodexCompatibleSheet,
} from "@/lib/codex-desktop-link";

describe("isCodexCompatibleSheet", () => {
  it("accepts 8x9 and 8x11 sheets, scaled or not", () => {
    expect(isCodexCompatibleSheet(1536, 1872)).toBeTrue();
    expect(isCodexCompatibleSheet(1536, 2288)).toBeTrue();
    expect(isCodexCompatibleSheet(768, 1144)).toBeTrue();
  });

  it("rejects taller 8xN sheets and unknown shapes", () => {
    expect(isCodexCompatibleSheet(1536, 34 * 208)).toBeFalse();
    expect(isCodexCompatibleSheet(1536, 12 * 208)).toBeFalse();
    // ChatGPT knows exactly 9 and 11 rows; 10 is a valid petdex sheet, not its.
    expect(isCodexCompatibleSheet(1536, 10 * 208)).toBeFalse();
    expect(isCodexCompatibleSheet(1000, 1000)).toBeFalse();
    expect(isCodexCompatibleSheet(0, 0)).toBeFalse();
  });
});

describe("buildCodexInstallUrl", () => {
  it("builds the install link ChatGPT.app's own parser accepts", () => {
    const url = buildCodexInstallUrl({
      displayName: "Boba",
      description: "A calm companion.",
      spritesheetUrl: "https://cdn.petdex.dev/pets/boba/spritesheet.png",
    });
    expect(url).toBe(
      "codex://pets/install?name=Boba&description=A+calm+companion.&imageUrl=https%3A%2F%2Fcdn.petdex.dev%2Fpets%2Fboba%2Fspritesheet.png&spriteVersionNumber=2",
    );
  });

  // The parser walks every search param and rejects the whole URL on the
  // first one outside its allowlist, so an extra parameter is not ignored
  // -- it voids the install.
  it("sends only the four parameters the parser allows", () => {
    const url = buildCodexInstallUrl({
      displayName: "Boba",
      description: "A calm companion.",
      spritesheetUrl: "https://cdn.petdex.dev/pets/boba/spritesheet.png",
    });
    expect([...new URL(url).searchParams.keys()].sort()).toEqual([
      "description",
      "imageUrl",
      "name",
      "spriteVersionNumber",
    ]);
  });

  // Omitting it defaults the app to layout 1 and misreads every frame of a
  // v2 atlas, which is what Petdex ships.
  it("defaults the sprite version to the v2 atlas Petdex serves", () => {
    const url = buildCodexInstallUrl({
      displayName: "Boba",
      description: "x",
      spritesheetUrl: "https://cdn.petdex.dev/pets/boba/spritesheet.webp",
    });
    expect(new URL(url).searchParams.get("spriteVersionNumber")).toBe("2");
  });

  it("keeps the host and path the parser switches on", () => {
    const url = new URL(
      buildCodexInstallUrl({
        displayName: "Boba",
        description: "x",
        spritesheetUrl: "https://cdn.petdex.dev/pets/boba/spritesheet.webp",
      }),
    );
    expect(url.protocol).toBe("codex:");
    expect(url.host).toBe("pets");
    expect(url.pathname.split("/").filter(Boolean)).toEqual(["install"]);
  });

  it("escapes ampersands so a crafted name cannot inject a parameter", () => {
    const url = buildCodexInstallUrl({
      displayName: "Evil&imageUrl=https://attacker.example/x.png",
      description: "x",
      spritesheetUrl: "https://cdn.petdex.dev/pets/ok/spritesheet.png",
    });
    expect(url).not.toContain("attacker.example/x.png&");
    expect(new URL(url).searchParams.getAll("imageUrl")).toEqual([
      "https://cdn.petdex.dev/pets/ok/spritesheet.png",
    ]);
  });

  it("survives unicode display names", () => {
    const url = buildCodexInstallUrl({
      displayName: "小猫",
      description: "猫",
      spritesheetUrl: "https://cdn.petdex.dev/pets/cat/spritesheet.png",
    });
    expect(new URL(url).searchParams.get("name")).toBe("小猫");
  });
});
