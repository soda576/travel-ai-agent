import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/**
 * Monochrome design-system contract.
 *
 * Guards the 2026-08-15 monochrome redesign against reintroducing the old
 * colorful visual system:
 *   - no legacy hardcoded brand colors in the new tokenized styles
 *   - the new `--qn-*` light/dark token pair must exist
 *   - panels must not default to oversized (24-32px) radii
 *   - footprint statistics must not use the pink/yellow/green/blue grid
 *   - dark theme must not be patched with per-class `!important` overrides
 */

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stylesDir = resolve(projectRoot, "src/styles");

const readStyleFiles = () => {
  const files = ["design-tokens.css", "foundations.css", "workspace.css", "components.css", "pages.css"]
    .map((name) => ({ name, path: resolve(stylesDir, name) }))
    .filter((entry) => existsSync(entry.path))
    .map((entry) => ({ ...entry, content: readFileSync(entry.path, "utf8") }));
  return files;
};

const LEGACY_COLORS = ["#20B8E8", "#2FA66A", "#F5FBFF"];

describe("monochrome design-system contract", () => {
  test("design token files exist with a full --qn-* light/dark pair", () => {
    const tokensPath = resolve(stylesDir, "design-tokens.css");
    expect(existsSync(tokensPath), "src/styles/design-tokens.css must exist").toBe(true);
    const css = readFileSync(tokensPath, "utf8");

    const requiredTokens = [
      "--qn-canvas",
      "--qn-sidebar",
      "--qn-surface",
      "--qn-surface-muted",
      "--qn-ink",
      "--qn-body",
      "--qn-muted",
      "--qn-line",
      "--qn-line-strong",
      "--qn-focus",
    ];
    for (const token of requiredTokens) {
      expect(css, `design-tokens.css must define ${token}`).toContain(token);
    }

    // Both the light (default :root) and the dark (:root[data-theme="night"]) blocks must exist.
    expect(css, "design-tokens.css must contain a dark theme block").toMatch(/:root\[data-theme="night"\]/);
  });

  test("new style files never reintroduce legacy brand colors", () => {
    const files = readStyleFiles();
    expect(files.length, "at least design-tokens.css must exist").toBeGreaterThan(0);
    for (const file of files) {
      const lower = file.content.toLowerCase();
      for (const color of LEGACY_COLORS) {
        expect(lower, `${file.name} must not contain ${color}`).not.toContain(color.toLowerCase());
      }
      expect(lower, `${file.name} must not define a legacy --primary-rgb token`).not.toContain("--primary-rgb");
    }
  });

  test("panels default to 12px radius without an oversized global radius", () => {
    const files = readStyleFiles();
    const componentsCss = files.find((file) => file.name === "components.css")?.content ?? "";
    const tokensCss = files.find((file) => file.name === "design-tokens.css")?.content ?? "";
    const all = componentsCss + tokensCss;

    expect(all, "components.css must style .ui-panel with a 12px radius").toContain(".ui-panel");
    const panelBlock = all.slice(all.indexOf(".ui-panel"), all.indexOf("}", all.indexOf(".ui-panel")));
    expect(panelBlock).toMatch(/border-radius\s*:\s*(?:12px|var\(--qn-radius-panel\))/);

    // No 24px/32px radius as the global panel default anywhere in the new system.
    expect(all, "legacy --radius-panel: 24px must not exist in the new system").not.toContain("--radius-panel: 24px");
    expect(all, "--qn-radius control must be 8px").toMatch(/--qn-radius-control\s*:\s*8px/);
  });

  test("footprint statistics use monochrome dividers, not the color grid", () => {
    const files = readStyleFiles();
    const css = files.map((file) => file.content).join("\n");
    // The redesign removes pink/yellow/green/blue stat blocks. Their class names
    // must not reappear in the new style system.
    expect(css).not.toContain("footprint-stat-color");
    expect(css).not.toContain("stat-grid-color");
  });

  test("dark theme is token-driven, not !important patchwork", () => {
    const files = readStyleFiles();
    for (const file of files) {
      const importantLines = [];
      let inReducedMotionBlock = false;
      file.content.split("\n").forEach((line, index) => {
        if (/@media\s*\(prefers-reduced-motion/.test(line)) inReducedMotionBlock = true;
        if (inReducedMotionBlock && /^\s*}/.test(line)) inReducedMotionBlock = false;
        if (line.includes("!important") && !inReducedMotionBlock) {
          // prefers-reduced-motion is the one sanctioned !important block.
          importantLines.push({ line, index: index + 1 });
        }
      });
      expect(
        importantLines,
        `${file.name} must not contain per-class dark-theme !important patches`,
      ).toHaveLength(0);
    }
  });
});
