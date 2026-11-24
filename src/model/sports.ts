import { BOARD_HEIGHT, BOARD_WIDTH } from "./pitch";
import { PitchSettings } from "./types";

export const SPORTS = [
	"soccer",
	"futsal",
	"basketball",
	"volleyball",
	"handball",
	"icehockey",
	"hockey",
	"baseball",
	"americanfootball",
	"rugby",
] as const;

export type Sport = (typeof SPORTS)[number];
export type FieldVariant = "full" | "half";

export interface SportInfo {
	name: string;
	/** What the playing area is called: pitch, court or field. */
	surface: string;
	/** Playing area, in meters: length is goal to goal (or end line to end line). */
	length: number;
	width: number;
	/**
	 * Space drawn around the lines, in meters (run-off or free zone): behind the
	 * end lines, and outside the sidelines.
	 */
	margin: { ends: number; sides: number };
	// Soccer keeps 3 m all round: its field then fills the whole board exactly, as
	// it did before other sports existed, so older boards line up unchanged.
	/** A full-size goal in meters, or null for sports without goals (or with hoops). */
	goal: { width: number; depth: number } | null;
	/** Typical number of players a side, for hints. */
	players: number;
}

/** A yard in meters (American football is laid out in yards). */
export const YARD = 0.9144;

export const SPORT_INFO: Record<Sport, SportInfo> = {
	soccer: {
		name: "Soccer",
		surface: "pitch",
		length: 105,
		width: 68,
		margin: { ends: 3, sides: 3 },
		goal: { width: 7.32, depth: 2 },
		players: 11,
	},
	futsal: {
		name: "Futsal",
		surface: "court",
		length: 40,
		width: 20,
		margin: { ends: 1.5, sides: 1.5 },
		goal: { width: 3, depth: 1 },
		players: 5,
	},
	basketball: {
		name: "Basketball",
		surface: "court",
		length: 28,
		width: 15,
		margin: { ends: 1.5, sides: 1.5 },
		goal: null,
		players: 5,
	},
	volleyball: {
		name: "Volleyball",
		surface: "court",
		length: 18,
		width: 9,
		margin: { ends: 3, sides: 1.5 },
		goal: null,
		players: 6,
	},
	handball: {
		name: "Handball",
		surface: "court",
		length: 40,
		width: 20,
		margin: { ends: 1.5, sides: 1.5 },
		goal: { width: 3, depth: 1 },
		players: 7,
	},
	// NHL rink: 200 × 85 ft. Goals are 6 ft wide and 44 in deep.
	icehockey: {
		name: "Ice hockey",
		surface: "rink",
		length: 60.96,
		width: 25.91,
		// No room around the rink: coaches don't draw outside the boards. Just
		// enough for the boards' line to show.
		margin: { ends: 0.3, sides: 0.3 },
		goal: { width: 1.83, depth: 1.12 },
		players: 6,
	},
	hockey: {
		name: "Field hockey",
		surface: "field",
		length: 91.4,
		width: 55,
		margin: { ends: 3, sides: 3 },
		goal: { width: 3.66, depth: 1.2 },
		players: 11,
	},
	// A fan, not a rectangle: home plate at the bottom, the foul lines opening
	// up at 45° to the poles (99 m, 325 ft) and the fence 122 m (400 ft) away in
	// center field. "Length" is across, pole to pole; "width" is home to the fence.
	// A half field is the infield up close (see BASEBALL_INFIELD).
	baseball: {
		name: "Baseball",
		surface: "field",
		length: 140,
		width: 126,
		margin: { ends: 2, sides: 2 },
		goal: null,
		players: 9,
	},
	// End line to end line (both end zones), 53⅓ yd across; goalposts drawn
	// behind each end line.
	americanfootball: {
		name: "American football",
		surface: "field",
		length: 120 * YARD,
		width: (160 / 3) * YARD,
		margin: { ends: 4, sides: 5 },
		goal: null,
		players: 11,
	},
	// Rugby union (and sevens, on the same pitch): dead-ball line to dead-ball
	// line, with 10 m in-goal areas behind each try line and 100 m between them.
	rugby: {
		name: "Rugby",
		surface: "pitch",
		length: 120,
		width: 70,
		margin: { ends: 3, sides: 4 },
		goal: null,
		players: 15,
	},
};

/** A baseball "half field": the infield, home plate at the bottom, in meters across and down. */
export const BASEBALL_INFIELD = { across: 60, down: 52 };

export const DEFAULT_PITCH: PitchSettings = {
	sport: "soccer",
	variant: "full",
};

/** What the ball is called in a sport: a puck in ice hockey. */
export function ballName(sport: Sport): string {
	return sport === "icehockey" ? "Puck" : "Ball";
}

export function isSport(value: unknown): value is Sport {
	return (
		typeof value === "string" && (SPORTS as readonly string[]).includes(value)
	);
}

/**
 * Where the field sits on the board. Every board has the same drawing space
 * (BOARD_WIDTH × BOARD_HEIGHT units); a field is scaled to fit it and centered,
 * so marker sizes and saved positions mean the same thing for every sport.
 * A half field is turned so its goal (or hoop, or net) is at the top.
 */
export interface FieldLayout {
	/** Board units per meter. */
	scale: number;
	/** Board position of the corner of the drawn area (lines plus margin). */
	x: number;
	y: number;
	/** Size of the drawn area in meters, as it appears (after turning a half field). */
	across: number;
	down: number;
	half: boolean;
	/** A half field on its side (goal on the right), not turned. */
	sideways: boolean;
}

/** Whether a field is a half field shown on its side. */
export function isSideways(pitch: PitchSettings): boolean {
	return pitch.variant === "half" && !!pitch.sideways && pitch.sport !== "baseball";
}

export function fieldLayout(pitch: PitchSettings): FieldLayout {
	const info = SPORT_INFO[pitch.sport];
	const half = pitch.variant === "half";
	const { ends, sides } = info.margin;
	// A half field shows one end to a little past halfway (one end margin's worth).
	const infield = half && pitch.sport === "baseball";
	const sideways = isSideways(pitch);
	const turned = half && !sideways;
	const across = infield
		? BASEBALL_INFIELD.across
		: turned
			? info.width + sides * 2
			: sideways
				? info.length / 2 + ends * 2
				: info.length + ends * 2;
	const down = infield
		? BASEBALL_INFIELD.down
		: turned
			? info.length / 2 + ends * 2
			: info.width + sides * 2;
	const scale = Math.min(BOARD_WIDTH / across, BOARD_HEIGHT / down);
	return {
		scale,
		x: (BOARD_WIDTH - across * scale) / 2,
		y: (BOARD_HEIGHT - down * scale) / 2,
		across,
		down,
		half,
		sideways,
	};
}

/**
 * The part of the board a field takes up, in board units: the editor and
 * pictures of the board show just this, so there are no empty bands around it.
 */
export function fieldView(pitch: PitchSettings) {
	const l = fieldLayout(pitch);
	return {
		x: l.x,
		y: l.y,
		width: l.across * l.scale,
		height: l.down * l.scale,
	};
}

export interface Bounds {
	minX: number;
	maxX: number;
	minY: number;
	maxY: number;
}

/** Where markers and drawings can go on a board: its field, normalized (0–1). */
export function fieldBounds(pitch: PitchSettings): Bounds {
	const v = fieldView(pitch);
	return {
		minX: v.x / BOARD_WIDTH,
		maxX: (v.x + v.width) / BOARD_WIDTH,
		minY: v.y / BOARD_HEIGHT,
		maxY: (v.y + v.height) / BOARD_HEIGHT,
	};
}

export function clampToBounds(x: number, y: number, b: Bounds) {
	return {
		x: Math.min(b.maxX, Math.max(b.minX, x)),
		y: Math.min(b.maxY, Math.max(b.minY, y)),
	};
}

/** The size of a full goal in board units for this sport, if it has goals. */
export function goalSize(pitch: PitchSettings) {
	const goal = SPORT_INFO[pitch.sport].goal;
	if (!goal) return null;
	const { scale } = fieldLayout(pitch);
	return { width: goal.width * scale, depth: goal.depth * scale };
}

/** What a field is called: "Full field", "Half court"; a baseball half field is its "Infield". */
export function variantName(sport: Sport, variant: FieldVariant): string {
	if (sport === "baseball") return variant === "full" ? "Full field" : "Infield";
	return `${variant === "full" ? "Full" : "Half"} ${SPORT_INFO[sport].surface}`;
}

export function pitchLabel(pitch: PitchSettings): string {
	const info = SPORT_INFO[pitch.sport];
	if (pitch.sport === "baseball") return pitch.variant === "half" ? "Baseball, infield" : "Baseball";
	return pitch.variant === "half"
		? `${info.name}, half ${info.surface}${isSideways(pitch) ? " on its side" : ""}`
		: info.name;
}
