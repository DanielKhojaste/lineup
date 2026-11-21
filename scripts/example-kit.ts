// Helpers for the scripts that make the example files in examples/.
import { createBoard } from "../src/model/board";
import { createLine, DEFAULT_TOOL_STYLES } from "../src/model/drawings";
import { BOARD_HEIGHT, BOARD_WIDTH } from "../src/model/pitch";
import {
	BASEBALL_INFIELD,
	FieldVariant,
	fieldLayout,
	Sport,
	SPORT_INFO,
} from "../src/model/sports";
import { Board, BoardNode, Point, Step } from "../src/model/types";

export const CREATED = "2026-11-15T10:00:00.000Z";

/**
 * A spot on a field, in meters from the left end line and the top sideline (a
 * baseball field: from its top-left corner, home plate at 70, 122). A half field
 * shows the left end at the top, so "along" runs down the board there.
 */
export function spot(
	sport: Sport,
	along: number,
	across: number,
	variant: FieldVariant = "full",
): [number, number] {
	const l = fieldLayout({ sport, variant });
	const { ends, sides } = SPORT_INFO[sport].margin;
	const [mx, my] =
		variant === "full"
			? [along + ends, across + sides]
			: sport === "baseball"
			  ? // The infield up close: home plate at the bottom middle.
			    [
						along - (70 - BASEBALL_INFIELD.across / 2),
						across - (122 + 4 - BASEBALL_INFIELD.down),
			    ]
			  : [across + sides, along + ends];
	return [
		Math.round(((l.x + mx * l.scale) / BOARD_WIDTH) * 1000) / 1000,
		Math.round(((l.y + my * l.scale) / BOARD_HEIGHT) * 1000) / 1000,
	];
}

export function board(
	sport: Sport,
	title: string,
	setup: (b: Board) => void,
	variant: FieldVariant = "full",
): Board {
	const b = createBoard(title, { sport, variant });
	b.meta.createdAt = b.meta.updatedAt = CREATED;
	setup(b);
	return b;
}

export const arrow = (
	tool: "run" | "pass" | "dribble",
	from: Point,
	to: Point,
) => createLine(tool, from, to, DEFAULT_TOOL_STYLES.line);

/** One animation step: each marker moves to a spot, through `via` spots if given. */
export function step(
	n: number,
	duration: number,
	moves: [BoardNode, Point, Point[]?][],
): Step {
	return {
		id: `step-${n}`,
		duration,
		moves: Object.fromEntries(
			moves.map(([node, [x, y], via]) => [
				node.id,
				via ? { x, y, via } : { x, y },
			]),
		),
	};
}
