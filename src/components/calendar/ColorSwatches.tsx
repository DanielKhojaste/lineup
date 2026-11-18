import { useEffect, useRef, useState } from "react";
import { CALENDAR_COLORS } from "../../model/calendar";
import { Icon } from "../Icon";

/**
 * A row of colours to pick from, with "Default" first (the kind's colour, or
 * the theme's). `value` is "" for Default.
 */
export default function ColorSwatches({
	value,
	onChange,
	defaultColor,
	label,
	defaultLabel = "Default",
}: {
	value: string;
	onChange: (color: string) => void;
	/** What Default looks like ("" is the theme's colour). */
	defaultColor: string;
	label: string;
	defaultLabel?: string;
}) {
	// While the colour picker is open its colour shows here, but it's only
	// handed on (and saved) once the picker closes: not on every move.
	const [picking, setPicking] = useState<string | null>(null);
	const input = useRef<HTMLInputElement>(null);
	useEffect(() => {
		const el = input.current;
		if (!el) return;
		// The browser's own "change" fires once, when the picker closes (React's onChange fires on every move).
		const commit = () => {
			setPicking(null);
			onChange(el.value.toUpperCase());
		};
		el.addEventListener("change", commit);
		return () => el.removeEventListener("change", commit);
	}, [onChange]);
	const shownValue = picking ?? value;
	const custom = !!shownValue && !CALENDAR_COLORS.some((c) => c.toLowerCase() === shownValue.toLowerCase());
	const swatch = (color: string, name: string) => {
		const on = value.toLowerCase() === color.toLowerCase();
		return (
			<button
				key={color || "default"}
				type="button"
				role="radio"
				aria-checked={on}
				aria-label={name}
				className={`swatch-pick${on ? " is-active" : ""}${color ? "" : " swatch-pick--default"}`}
				style={{ ["--swatch" as string]: color || defaultColor || "var(--accent)" }}
				onClick={() => onChange(color)}
			>
				{on && <Icon name="check" size={12} />}
			</button>
		);
	};
	return (
		<span className="swatch-row" role="radiogroup" aria-label={label}>
			{swatch("", defaultLabel)}
			{CALENDAR_COLORS.map((c) => swatch(c, c))}
			{/* Any other colour: the swatch shows it once picked. */}
			<label
				className={`swatch-pick swatch-pick--custom${custom ? " is-active" : ""}`}
				style={custom ? { ["--swatch" as string]: shownValue } : undefined}
				aria-label="Custom colour"
			>
				{custom ? <Icon name="check" size={12} /> : <Icon name="plus" size={12} />}
				<input
					type="color"
					className="visually-hidden"
					ref={input}
					value={custom ? shownValue : "#ffffff"}
					onChange={(e) => setPicking(e.target.value.toUpperCase())}
				/>
			</label>
		</span>
	);
}
