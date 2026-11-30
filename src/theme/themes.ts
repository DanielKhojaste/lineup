import { getPreviewChoice } from "../preview/designs";
import { contrast, isHexColor, luminance, mix, normalizeHex, readableOn } from "./color";

export type ThemeMode = "dark" | "light";

export interface ThemeSettings {
	/** A preset id, or "custom" once the user has changed a color. */
	preset: string;
	mode: ThemeMode;
	accent: string;
	secondary: string;
}

/** How tags and topics look: filled with the secondary, or a soft wash with a border in it. */
export type ChipStyle = "filled" | "outline";

export interface ThemePreset extends ThemeSettings {
	name: string;
	/** Colors set by hand in the theme's file, replacing the ones made from it. */
	tokens?: Record<string, string>;
	/** The same theme in the other mode (e.g. Amber Night and Amber Day). */
	pair?: string;
	chips?: ChipStyle;
	/**
	 * Moving backgrounds the theme comes with (Dune's drifting spice, say).
	 * The first is the one shown until the coach picks another.
	 */
	effects?: ThemeEffect[];
}

/** Every moving background there is; drawn by `effects/`. */
export const THEME_EFFECTS = ["spice", "desert-night"] as const;
export type ThemeEffect = (typeof THEME_EFFECTS)[number];

export function isThemeEffect(value: unknown): value is ThemeEffect {
	return THEME_EFFECTS.includes(value as ThemeEffect);
}

/**
 * The moving background to show for a theme: the one picked for it in
 * Settings, else its first. Null when it has none or it's turned off.
 */
export function chosenEffect(
	theme: Pick<ThemePreset, "preset" | "effects"> | undefined,
	choices: Record<string, string>,
): ThemeEffect | null {
	const effects = theme?.effects ?? [];
	if (!theme || !effects.length) return null;
	const choice = choices[theme.preset];
	if (choice === "off") return null;
	return effects.find((e) => e === choice) ?? effects[0];
}

/** What a theme file holds: a file in `src/theme/presets/`, or a `.lineup-theme` file. */
export interface ThemeFile {
	name?: unknown;
	order?: unknown;
	mode?: unknown;
	accent?: unknown;
	secondary?: unknown;
	tokens?: unknown;
	pair?: unknown;
	chips?: unknown;
	effects?: unknown;
	/** The old way of naming one effect: `"effect": "spice"`. */
	effect?: unknown;
}

function effectsFrom(raw: ThemeFile): { effects?: ThemeEffect[] } {
	const list = Array.isArray(raw.effects) ? raw.effects : raw.effect ? [raw.effect] : [];
	const effects = [...new Set(list.filter(isThemeEffect))];
	return effects.length ? { effects } : {};
}

/** A theme from a file's contents, or null when the file doesn't hold one. */
export function themeFromFile(raw: ThemeFile, id: string): ThemePreset | null {
	if (
		!raw ||
		typeof raw !== "object" ||
		typeof raw.name !== "string" ||
		!raw.name.trim() ||
		typeof raw.accent !== "string" ||
		typeof raw.secondary !== "string" ||
		!isHexColor(raw.accent) ||
		!isHexColor(raw.secondary)
	)
		return null;
	const tokens: Record<string, string> = {};
	if (raw.tokens && typeof raw.tokens === "object")
		for (const [key, value] of Object.entries(raw.tokens))
			// Only plain colors: a theme file can't slip anything else into the CSS.
			if (typeof value === "string" && /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|transparent)$/i.test(value.trim()))
				tokens[key] = value.trim();
	return {
		preset: id,
		name: raw.name.trim().slice(0, 40),
		mode: raw.mode === "light" ? "light" : "dark",
		accent: normalizeHex(raw.accent),
		secondary: normalizeHex(raw.secondary),
		...(Object.keys(tokens).length ? { tokens } : {}),
		...(typeof raw.pair === "string" ? { pair: raw.pair } : {}),
		...(raw.chips === "outline" ? { chips: "outline" as const } : {}),
		...effectsFrom(raw),
	};
}

/** Turn the theme files into presets, in their `order`. A broken file is skipped. */
export function presetsFromFiles(
	files: Record<string, ThemeFile | { default: ThemeFile }>,
): ThemePreset[] {
	const presets: { order: number; preset: ThemePreset }[] = [];
	for (const [path, module] of Object.entries(files)) {
		const raw = ("default" in module ? module.default : module) as ThemeFile;
		const id = path.split("/").pop()!.replace(/\.json$/, "");
		const preset = themeFromFile(raw, id);
		if (preset)
			presets.push({ order: typeof raw.order === "number" ? raw.order : 999, preset });
	}
	return presets
		.sort((a, b) => a.order - b.order || a.preset.name.localeCompare(b.preset.name))
		.map((p) => p.preset);
}

/** The themes in `src/theme/presets/`, one file each. */
export const THEME_PRESETS: ThemePreset[] = presetsFromFiles(
	import.meta.glob<ThemeFile>("./presets/*.json", { eager: true, import: "default" }),
);

/** The preset with this id, if there is one. */
export function findPreset(id: string): ThemePreset | undefined {
	return THEME_PRESETS.find((p) => p.preset === id);
}

/**
 * The same theme in the other mode: the one its file names as `pair`, or one
 * with the same name (Violet dark and Violet light).
 */
export function pairOf(
	theme: ThemePreset,
	themes: ThemePreset[] = THEME_PRESETS,
): ThemePreset | undefined {
	const other = (t: ThemePreset) => t.mode !== theme.mode;
	return (
		(theme.pair ? themes.find((t) => t.preset === theme.pair && other(t)) : undefined) ??
		themes.find((t) => t.pair === theme.preset && other(t)) ??
		themes.find((t) => t.name === theme.name && other(t) && t.preset !== theme.preset)
	);
}

const FALLBACK_THEME: ThemeSettings = {
	preset: "amber-night",
	mode: "dark",
	accent: "#FDB20B",
	secondary: "#2C0055",
};

export const DEFAULT_THEME: ThemeSettings = (() => {
	const first = findPreset("amber-night") ?? THEME_PRESETS[0];
	if (!first) return FALLBACK_THEME;
	const { preset, mode, accent, secondary } = first;
	return { preset, mode, accent, secondary };
})();

/** Neutral surfaces for each mode. Accent-derived tokens are added on top. */
const BASE: Record<ThemeMode, Record<string, string>> = {
	dark: {
		bg: "#111315",
		surface: "#16191C",
		sunken: "#0D0F11",
		raised: "#1F2328",
		hover: "#262B31",
		border: "#2A2F35",
		"border-strong": "#3A414A",
		text: "#E6E8EB",
		"text-muted": "#9AA3AD",
		"board-bg": "#0D0F11",
		danger: "#FF6B6B",
		shadow: "rgba(0, 0, 0, 0.45)",
	},
	light: {
		bg: "#F3F4F6",
		surface: "#FFFFFF",
		sunken: "#F5F6F8",
		raised: "#F1F3F5",
		hover: "#E9ECEF",
		border: "#DCE0E5",
		"border-strong": "#B8BFC7",
		text: "#16191C",
		"text-muted": "#5B6470",
		"board-bg": "#E6E9ED",
		danger: "#C62828",
		shadow: "rgba(22, 25, 28, 0.18)",
	},
};

/*
 * Preview (preview/themes): revised theme colors, to compare with the ones
 * above in Designs to compare. Dark themes take a little of their own
 * secondary color into their panels (Amber Night turns a plum night, like
 * site design 2b's calendar) instead of the same gray for all; light themes
 * lose the pure white and the near-black text that make them glare. Gray
 * text is a little lighter on dark themes, so it reads.
 */
export type ThemePalette = "revised" | "current";

/** The palette picked in Designs to compare; the current one outside the app (tests). */
export function currentPalette(): ThemePalette {
	if (typeof window === "undefined") return "current";
	return getPreviewChoice("palette") === "revised" ? "revised" : "current";
}

/**
 * The revised panels: each step's lightness (%), and the most color it may
 * take from the theme's secondary (saturation, %). The hue is the secondary's.
 * Amber Night (a deep purple secondary) comes out like site design 2b.
 */
const REVISED: Record<ThemeMode, Record<string, [number, number]>> = {
	dark: {
		bg: [7.5, 28],
		surface: [12, 25],
		sunken: [5.5, 26],
		raised: [16, 25],
		hover: [20, 24],
		border: [23, 22],
		"border-strong": [32, 18],
		text: [95, 30],
		"text-muted": [68, 14],
		"board-bg": [5.5, 26],
	},
	light: {
		bg: [90, 14],
		surface: [95, 12],
		sunken: [92.5, 12],
		raised: [92, 12],
		hover: [88, 13],
		border: [82, 12],
		"border-strong": [68, 10],
		text: [16, 15],
		"text-muted": [38, 10],
		"board-bg": [86, 12],
	},
};

function hueAndSaturation(hex: string): [number, number] {
	const n = parseInt(normalizeHex(hex).slice(1), 16);
	const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const l = (max + min) / 2;
	if (max === min) return [0, 0];
	const d = max - min;
	const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
	const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
	return [h, s * 100];
}

function hslHex(h: number, s: number, l: number): string {
	const sat = s / 100;
	const light = l / 100;
	const k = (n: number) => (n + h / 30) % 12;
	const a = sat * Math.min(light, 1 - light);
	const f = (n: number) => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
	return `#${[f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

function revisedBase(mode: ThemeMode, secondary: string): Record<string, string> {
	const base = { ...BASE[mode] };
	const [hue, saturation] = hueAndSaturation(secondary);
	for (const [key, [lightness, most]] of Object.entries(REVISED[mode]))
		base[key] = hslHex(hue, Math.min(saturation, most), lightness);
	return base;
}

/**
 * The revised palette, for a theme with its own panel colors (Dune, Fremen…):
 * on dark, gray text lifted a little toward the text so it reads, and edges a
 * touch clearer; on light, no pure white panels.
 */
function revisedLift(base: Record<string, string>, mode: ThemeMode): Record<string, string> {
	const next = { ...base };
	if (mode === "dark") {
		if (isHexColor(next["text-muted"]) && isHexColor(next.text)) next["text-muted"] = mix(next["text-muted"], next.text, 0.18);
		if (isHexColor(next.border) && isHexColor(next.text)) next.border = mix(next.border, next.text, 0.05);
	} else {
		for (const key of ["surface", "raised", "sunken"])
			if (isHexColor(next[key]) && isHexColor(next.bg) && luminance(next[key]) > 0.9)
				next[key] = mix(next[key], next.bg, 0.4);
		if (isHexColor(next.text) && luminance(next.text) < 0.02) next.text = mix(next.text, "#5A6470", 0.25);
	}
	return next;
}

/**
 * The secondary as it's shown. On a dark theme, a secondary too dark to see
 * against the panels (like a deep purple) is mixed with white until it reads;
 * light themes use it as it is.
 */
export function shownSecondary(
	secondary: string,
	mode: ThemeMode,
	surface = BASE[mode].surface,
): string {
	const color = normalizeHex(secondary);
	if (mode !== "dark") return color;
	for (let amount = 0; amount <= 0.8; amount += 0.05) {
		const lifted = amount === 0 ? color : mix(color, "#FFFFFF", amount);
		if (contrast(lifted, surface) >= 3) return lifted;
	}
	return mix(color, "#FFFFFF", 0.8);
}

/**
 * Turn theme settings into CSS custom properties (without the leading `--`).
 * `extras` are a theme file's own settings: hand-set `tokens` replace the
 * colors made here, and `chips` picks how tags and topics look.
 */
export function themeTokens(
	settings: ThemeSettings,
	extras: Pick<ThemePreset, "tokens" | "chips"> | undefined = settings.preset === "custom"
		? undefined
		: findPreset(settings.preset),
	palette: ThemePalette = currentPalette(),
): Record<string, string> {
	// A theme file's own backgrounds and text (Dune's sand, say) come first, so
	// every color made below is made from them.
	const revised = palette === "revised";
	let base = revised ? revisedBase(settings.mode, settings.secondary) : { ...BASE[settings.mode] };
	for (const key of Object.keys(base))
		if (extras?.tokens?.[key] && isHexColor(extras.tokens[key]))
			base[key] = normalizeHex(extras.tokens[key]);
	if (revised) base = revisedLift(base, settings.mode);
	const accent = normalizeHex(settings.accent);
	const surface = base.surface;
	const secondary = shownSecondary(settings.secondary, settings.mode, surface);
	const dark = settings.mode === "dark";

	// Text drawn in a theme color (links, tabs, "Warm-up 1") must be easy to
	// read on panels: when the color itself isn't (amber on white, a deep green
	// on dark), it's mixed towards the text color until it is.
	const towardsText = (color: string, on = surface) => {
		for (let amount = 0; amount <= 1; amount += 0.1) {
			const mixed = amount === 0 ? color : mix(color, base.text, amount);
			if (contrast(mixed, on) >= 4.5) return mixed;
		}
		return base.text;
	};

	const outline = extras?.chips === "outline";
	const chipBg = outline
		? mix(surface, secondary, dark ? 0.22 : 0.1)
		: dark
			? secondary
			: mix(surface, secondary, 0.12);

	return {
		...base,
		accent,
		"on-accent": readableOn(accent),
		"accent-text": towardsText(accent),
		"accent-soft": mix(surface, accent, dark ? 0.16 : 0.14),
		secondary,
		"on-secondary": readableOn(secondary),
		"secondary-text": towardsText(secondary),
		"secondary-soft": mix(surface, secondary, dark ? 0.28 : 0.12),
		"chip-bg": chipBg,
		"chip-text": outline
			? base.text
			: dark
				? readableOn(secondary)
				: towardsText(secondary, chipBg),
		"chip-border": outline ? secondary : "transparent",
		// Keyboard focus, and the outline of the box being typed in, is always the
		// secondary color (readable on the panels), so it's seen in every theme.
		focus: towardsText(secondary),
		...extras?.tokens,
		// The revised palette's lift wins over a file's own panel colors (preview).
		...(revised ? pick(base, Object.keys(BASE[settings.mode])) : {}),
	};
}

function pick(from: Record<string, string>, keys: string[]): Record<string, string> {
	return Object.fromEntries(keys.filter((k) => k in from).map((k) => [k, from[k]]));
}

export function sanitizeTheme(value: unknown): ThemeSettings {
	if (!value || typeof value !== "object") return DEFAULT_THEME;
	const v = value as Partial<ThemeSettings>;
	const mode: ThemeMode = v.mode === "light" ? "light" : "dark";
	const accent =
		typeof v.accent === "string" && isHexColor(v.accent)
			? normalizeHex(v.accent)
			: DEFAULT_THEME.accent;
	const secondary =
		typeof v.secondary === "string" && isHexColor(v.secondary)
			? normalizeHex(v.secondary)
			: DEFAULT_THEME.secondary;
	const preset = typeof v.preset === "string" ? v.preset : "custom";
	return { preset, mode, accent, secondary };
}
