import { useSyncExternalStore } from "react";

/**
 * Designs to compare on the preview branch (preview/calendar). Each choice is
 * remembered, set on the page's root element as data-design-<key> (for the
 * ones done in CSS), and read with usePreviewChoice (for the rest). Once
 * Daniel picks, the winners move into the app and this goes.
 */
export const PREVIEW_CHOICES = {
	month: {
		label: "Calendar: the month",
		options: [
			["even", "B · Even grid: one line per item, \"+N more\" when a day is full"],
			["current", "Now: cards, then \"+N more\""],
		],
	},
	item: {
		label: "Calendar: an item",
		options: [
			["switch", "1 and 2 · A Sessions switch in the header"],
			["line", "3 · The session as one quiet line"],
			["current", "Now: PRACTICE label, title, session name"],
		],
	},
	look: {
		label: "Calendar: item colors",
		options: [
			["solid", "Solid color, white text (site design 2b)"],
			["bright", "A brighter tint, the color down the side"],
			["tinted", "Now: tinted"],
		],
	},
} as const;

export type PreviewKey = keyof typeof PREVIEW_CHOICES;
type Choice<K extends PreviewKey> = (typeof PREVIEW_CHOICES)[K]["options"][number][0];

const storageKey = (key: PreviewKey) => `lineup.preview.${key}`;
const listeners = new Set<() => void>();

export function getPreviewChoice<K extends PreviewKey>(key: K): Choice<K> {
	const options = PREVIEW_CHOICES[key].options.map(([id]) => id) as string[];
	try {
		const saved = localStorage.getItem(storageKey(key));
		if (saved && options.includes(saved)) return saved as Choice<K>;
	} catch {
		// Not remembered; the first design.
	}
	return options[0] as Choice<K>;
}

export function setPreviewChoice(key: PreviewKey, value: string) {
	try {
		localStorage.setItem(storageKey(key), value);
	} catch {
		// Only for now.
	}
	applyPreviewChoices();
	listeners.forEach((l) => l());
}

/** Put every choice on the root element, for the designs done in CSS. */
export function applyPreviewChoices() {
	for (const key of Object.keys(PREVIEW_CHOICES) as PreviewKey[])
		document.documentElement.setAttribute(`data-design-${key}`, getPreviewChoice(key));
}

export function usePreviewChoice<K extends PreviewKey>(key: K): Choice<K> {
	return useSyncExternalStore(
		(listener) => {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		() => getPreviewChoice(key),
	);
}
