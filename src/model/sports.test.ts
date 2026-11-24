import { describe, expect, it } from "vitest";
import { createEditorState, editorReducer } from "../state/editor";
import { createBoard } from "./board";
import { parseBoard, serializeBoard } from "./file";
import { BOARD_HEIGHT, BOARD_WIDTH } from "./pitch";
import { fieldBounds, fieldLayout, goalSize, isSideways, SPORTS } from "./sports";

describe("sports", () => {
	it("draws a full soccer pitch exactly as before (10 units per meter)", () => {
		const layout = fieldLayout({ sport: "soccer", variant: "full" });
		expect(layout.scale).toBeCloseTo(10);
		expect(layout.x).toBeCloseTo(0);
		expect(layout.y).toBeCloseTo(0);
		expect(goalSize({ sport: "soccer", variant: "full" })?.width).toBeCloseTo(
			73.2,
		);
	});

	it("fits every sport's field, full and half, inside the board", () => {
		for (const sport of SPORTS) {
			for (const variant of ["full", "half"] as const) {
				const l = fieldLayout({ sport, variant });
				expect(l.x).toBeGreaterThanOrEqual(-0.001);
				expect(l.y).toBeGreaterThanOrEqual(-0.001);
				expect(l.x * 2 + l.across * l.scale).toBeCloseTo(BOARD_WIDTH);
				expect(l.y * 2 + l.down * l.scale).toBeCloseTo(BOARD_HEIGHT);
			}
		}
	});

	it("has no goals for basketball and volleyball", () => {
		expect(goalSize({ sport: "basketball", variant: "full" })).toBeNull();
		expect(goalSize({ sport: "volleyball", variant: "half" })).toBeNull();
	});

	it("starts new boards with a chosen sport, and saves it", () => {
		const board = createBoard("Press", {
			sport: "basketball",
			variant: "half",
		});
		expect(parseBoard(serializeBoard(board)).pitch).toEqual({
			sport: "basketball",
			variant: "half",
		});
	});

	it("opens older and unknown boards as a full soccer pitch", () => {
		const { pitch: _none, ...old } = createBoard();
		expect(parseBoard(JSON.stringify(old)).pitch).toEqual({
			sport: "soccer",
			variant: "full",
		});
		const future = {
			...createBoard(),
			pitch: { sport: "curling", variant: "third" },
		};
		expect(parseBoard(JSON.stringify(future)).pitch).toEqual({
			sport: "soccer",
			variant: "full",
		});
	});

	it("changes a board's sport as one undoable step", () => {
		let state = createEditorState(createBoard());
		state = editorReducer(state, {
			type: "updatePitch",
			patch: { sport: "volleyball" },
		});
		expect(state.board.pitch).toEqual({ sport: "volleyball", variant: "full" });
		state = editorReducer(state, {
			type: "updatePitch",
			patch: { sport: "volleyball" },
		});
		expect(state.past).toHaveLength(1);
		state = editorReducer(state, { type: "undo" });
		expect(state.board.pitch.sport).toBe("soccer");
	});

	it("turns goals placed on a half field to face down the field", () => {
		let state = createEditorState(
			createBoard("Half", { sport: "handball", variant: "half" }),
		);
		state = editorReducer(state, {
			type: "place",
			tool: "goal",
			x: 0.5,
			y: 0.08,
		});
		expect(state.board.nodes[0]).toMatchObject({ kind: "goal", rotation: 90 });
	});
	it("keeps markers on the field's part of the board", () => {
		const pitch = { sport: "volleyball", variant: "full" } as const;
		const b = fieldBounds(pitch);
		expect(b.minY).toBeGreaterThan(0);
		let state = createEditorState(createBoard("Rotation", pitch));
		state = editorReducer(state, { type: "place", tool: "home", x: 0, y: 0 });
		expect(state.board.nodes[0]).toMatchObject({ x: b.minX, y: b.minY });
		state = editorReducer(state, {
			type: "moveItems",
			ids: [state.board.nodes[0].id],
			dx: 0,
			dy: -0.5,
		});
		expect(state.board.nodes[0].y).toBeCloseTo(b.minY);
	});

	it("brings markers onto a smaller field when the sport changes", () => {
		let state = createEditorState(createBoard());
		state = editorReducer(state, {
			type: "place",
			tool: "home",
			x: 0.5,
			y: 0.02,
		});
		state = editorReducer(state, {
			type: "updatePitch",
			patch: { sport: "volleyball" },
		});
		const b = fieldBounds({ sport: "volleyball", variant: "full" });
		expect(state.board.nodes[0].y).toBeCloseTo(b.minY);
	});
});

describe("half fields on their side", () => {
	it("lie across the board: half the length wide, the full width tall", () => {
		const up = fieldLayout({ sport: "soccer", variant: "half" });
		const side = fieldLayout({ sport: "soccer", variant: "half", sideways: true });
		expect(side.sideways).toBe(true);
		expect(side.across).toBeCloseTo(up.down);
		expect(side.down).toBeCloseTo(up.across);
	});

	it("only for half fields, and never baseball's infield", () => {
		expect(isSideways({ sport: "soccer", variant: "full", sideways: true })).toBe(false);
		expect(isSideways({ sport: "baseball", variant: "half", sideways: true })).toBe(false);
		expect(isSideways({ sport: "rugby", variant: "half", sideways: true })).toBe(true);
	});
});
