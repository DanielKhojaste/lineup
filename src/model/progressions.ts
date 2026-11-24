// (Preview) A drill's progressions drawn as boards of their own. They share the
// drill's field, teams, display and notes; each has its own markers, drawings
// and steps. Two designs use them: A shows them as tabs above the field, B
// grows them from the lines of the drill's "Variations" list.
import { newId } from "./board";
import { Board, BoardNode, Drawing, Progression, Step } from "./types";

/** What a tab draws: the drill's own content, or a progression's. */
export interface TabContent {
	nodes: BoardNode[];
	drawings: Drawing[];
	steps: Step[];
}

export function contentOf(x: TabContent): TabContent {
	return { nodes: x.nodes, drawings: x.drawings, steps: x.steps };
}

export function progressionsOf(board: Board): Progression[] {
	return board.progressions ?? [];
}

/** A progression as a board, for pictures and exports. */
export function progressionBoard(board: Board, p: Progression): Board {
	return { ...board, ...contentOf(p), meta: { ...board.meta, title: `${board.meta.title}: ${p.title}` } };
}

/** A new progression starting as a copy of some content. */
export function newProgression(title: string, from: TabContent): Progression {
	return { id: newId(), title, note: "", duration: "", ...structuredClone(contentOf(from)) };
}

/** The next "Progression N" name not already taken. */
export function nextProgressionTitle(board: Board): string {
	const taken = new Set(progressionsOf(board).map((p) => p.title));
	let n = progressionsOf(board).length + 1;
	while (taken.has(`Progression ${n}`)) n++;
	return `Progression ${n}`;
}

/**
 * Design B's list: the drill's Variations lines, each drawn or not (a line is
 * drawn when a progression has its text as title), then progressions with no
 * line (made in design A, or a line that was changed elsewhere).
 */
export function linesOf(board: Board): { text: string; line: number; progression: number }[] {
	const progressions = progressionsOf(board);
	const lines = board.notes.variations.map((text, line) => ({
		text,
		line,
		progression: progressions.findIndex((p) => p.title === text),
	}));
	const drawn = new Set(lines.map((l) => l.progression));
	progressions.forEach((p, i) => {
		if (!drawn.has(i)) lines.push({ text: p.title, line: -1, progression: i });
	});
	return lines;
}
