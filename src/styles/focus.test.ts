import { describe, expect, it } from "vitest";
import { themeTokens } from "../theme/themes";
import stylesheet from "./app.css?raw";

/**
 * Focus is always the secondary colour (updates-404): every style for a
 * focused thing that draws a line (an outline, a border, a ring) uses
 * var(--focus), and --focus is made from the theme's secondary colour.
 */
describe("focus", () => {
	const css = stylesheet.replace(/\/\*[\s\S]*?\*\//g, "");
	const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({
		sel: sel.replace(/\s+/g, " ").trim(),
		body,
	}));

	it("draws every focus line in the focus colour", () => {
		const wrong = rules
			.filter(({ sel }) =>
				sel.split(",").some((s: string) => /:focus(-visible|-within)?\b|\.is-focused\b/.test(s) && !/:hover/.test(s)),
			)
			.filter(({ body }) => /(^|;|\s)(outline|border-color|border|box-shadow)\s*:/.test(body))
			.filter(({ body }) => !/var\(--focus\)/.test(body) && !/(outline|border)\s*:\s*(none|0)\s*;/.test(body))
			.map(({ sel }) => sel);
		expect(wrong).toEqual([]);
	});

	it("makes the focus colour from the secondary colour", () => {
		const t = themeTokens({ preset: "custom", mode: "dark", accent: "#ECECEC", secondary: "#B3261E" });
		expect(t.focus).not.toBe(t.accent);
		expect(t.focus).toBe(t["secondary-text"]);
	});
});
