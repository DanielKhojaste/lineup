/** Small color helpers for picking readable text colors (WCAG 2 contrast). */

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function isHexColor(value: string): boolean {
	return HEX.test(value.trim());
}

export function normalizeHex(value: string): string {
	let hex = value.trim().replace("#", "");
	if (hex.length === 3) hex = [...hex].map((c) => c + c).join("");
	return `#${hex.toUpperCase()}`;
}

function channels(hex: string): [number, number, number] {
	const h = normalizeHex(hex).slice(1);
	return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [
		number,
		number,
		number,
	];
}

export function luminance(hex: string): number {
	const [r, g, b] = channels(hex).map((c) => {
		const v = c / 255;
		return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
	const la = luminance(a);
	const lb = luminance(b);
	return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Whichever of `light` and `dark` reads better on `background`. */
export function readableOn(
	background: string,
	light = "#FFFFFF",
	dark = "#121417",
): string {
	return contrast(background, light) >= contrast(background, dark)
		? light
		: dark;
}

/** Mix two colors; `amount` is the share of `b` (0–1). */
export function mix(a: string, b: string, amount: number): string {
	const ca = channels(a);
	const cb = channels(b);
	const out = ca.map((c, i) => Math.round(c + (cb[i] - c) * amount));
	return `#${out
		.map((c) => c.toString(16).padStart(2, "0"))
		.join("")
		.toUpperCase()}`;
}

/** sRGB hex → CIE Lab (D65), for telling how different two colors look. */
function lab(hex: string): [number, number, number] {
	const lin = channels(hex).map((c) => {
		const v = c / 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	const [r, g, b] = lin;
	const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047;
	const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
	const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
	const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
	return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** How different two colors look (CIE76 ΔE): under about 20, easy to mix up on a board. */
export function colorDifference(a: string, b: string): number {
	const [l1, a1, b1] = lab(a);
	const [l2, a2, b2] = lab(b);
	return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}
