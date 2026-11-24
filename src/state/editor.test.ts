import { describe, expect, it } from "vitest";
import {
	createBoard,
	createCone,
	createGoal,
	createPlayer,
	nextShirtNumber,
	parseShirtNumber,
} from "../model/board";
import {
	createLine,
	createPen,
	createText,
	createZone,
	DEFAULT_TOOL_STYLES,
} from "../model/drawings";
import { Board, LineDrawing, PlayerNode, Point } from "../model/types";
import {
	canonicalBoard,
	createEditorState,
	EditorAction,
	EditorState,
	editorReducer,
	HISTORY_LIMIT,
} from "./editor";

function run(state: EditorState, ...actions: EditorAction[]): EditorState {
	return actions.reduce(editorReducer, state);
}

function boardWith(...nodes: Board["nodes"]): Board {
	return { ...createBoard("Test"), nodes, drawings: [] };
}

describe("placing nodes", () => {
	it("places a player, selects it and gives it the next shirt number", () => {
		let state = createEditorState(boardWith());
		state = run(state, { type: "place", tool: "home", x: 0.5, y: 0.5 });
		state = run(state, { type: "place", tool: "home", x: 0.6, y: 0.5 });

		const players = state.board.nodes as PlayerNode[];
		expect(players.map((p) => p.number)).toEqual([1, 2]);
		expect(state.selection).toEqual([players[1].id]);
		expect(state.past).toHaveLength(2);
	});

	it("leaves neutral players unnumbered", () => {
		const state = run(createEditorState(boardWith()), {
			type: "place",
			tool: "neutral",
			x: 0.5,
			y: 0.5,
		});
		expect((state.board.nodes[0] as PlayerNode).number).toBeUndefined();
	});

	it("gives a player a striped kit, and drops the stripes with the color", () => {
		let state = run(createEditorState(boardWith()), {
			type: "place",
			tool: "home",
			x: 0.5,
			y: 0.5,
		});
		const ids = state.selection;
		state = run(state, {
			type: "updateNodes",
			ids,
			patch: { color: "#004D98", stripes: "#A50044" },
		});
		expect(state.board.nodes[0]).toMatchObject({
			color: "#004D98",
			stripes: "#A50044",
		});
		state = run(state, {
			type: "updateNodes",
			ids,
			patch: { color: undefined },
		});
		const player = state.board.nodes[0] as PlayerNode;
		expect(player.color).toBeUndefined();
		expect(player.stripes).toBeUndefined();
	});

	it("turns goals by any angle and keeps it between 0 and 359", () => {
		const goal = createGoal(0.2, 0.5);
		let state = run(createEditorState(boardWith(goal)), {
			type: "rotateNodes",
			ids: [goal.id],
			by: -15,
		});
		expect(state.board.nodes[0]).toMatchObject({ rotation: 345 });
		state = run(state, {
			type: "updateNodes",
			ids: [goal.id],
			patch: { rotation: 402.4 },
		});
		expect(state.board.nodes[0]).toMatchObject({ rotation: 42 });
	});

	it("gives a player its own color and can switch back to the team color", () => {
		let state = run(createEditorState(boardWith()), {
			type: "place",
			tool: "home",
			x: 0.5,
			y: 0.5,
		});
		const ids = state.selection;
		state = run(state, {
			type: "updateNodes",
			ids,
			patch: { color: "#F5C518" },
		});
		expect(state.board.nodes[0]).toMatchObject({ color: "#F5C518" });
		state = run(state, {
			type: "updateNodes",
			ids,
			patch: { color: undefined },
		});
		expect((state.board.nodes[0] as PlayerNode).color).toBeUndefined();
	});

	it("clamps placement to the board", () => {
		const state = run(createEditorState(boardWith()), {
			type: "place",
			tool: "cone",
			x: 1.4,
			y: -0.2,
		});
		expect(state.board.nodes[0]).toMatchObject({ x: 1, y: 0 });
	});
});

describe("nextShirtNumber", () => {
	it("starts at 1 and fills gaps", () => {
		const nodes = [
			createPlayer(0, 0, "home", { number: 1 }),
			createPlayer(0, 0, "home", { number: 3 }),
		];
		expect(nextShirtNumber(nodes, "home")).toBe(2);
		expect(nextShirtNumber(nodes, "away")).toBe(1);
	});
});

describe("undo and redo", () => {
	it("undoes and redoes changes", () => {
		const cone = createCone(0.5, 0.5);
		let state = createEditorState(boardWith(cone));
		state = run(state, { type: "moveItems", ids: [cone.id], dx: 0.1, dy: 0 });
		expect(state.board.nodes[0].x).toBeCloseTo(0.6);

		state = run(state, { type: "undo" });
		expect(state.board.nodes[0].x).toBeCloseTo(0.5);

		state = run(state, { type: "redo" });
		expect(state.board.nodes[0].x).toBeCloseTo(0.6);
	});

	it("clears the redo stack after a new change", () => {
		const cone = createCone(0.5, 0.5);
		const state = run(
			createEditorState(boardWith(cone)),
			{ type: "moveItems", ids: [cone.id], dx: 0.1, dy: 0 },
			{ type: "undo" },
			{ type: "moveItems", ids: [cone.id], dx: 0, dy: 0.1 },
		);
		expect(state.future).toHaveLength(0);
	});

	it("drops selection of nodes that no longer exist", () => {
		const state = run(
			createEditorState(boardWith()),
			{ type: "place", tool: "ball", x: 0.5, y: 0.5 },
			{ type: "undo" },
		);
		expect(state.board.nodes).toHaveLength(0);
		expect(state.selection).toEqual([]);
	});

	it("caps the history", () => {
		const cone = createCone(0.5, 0.5);
		let state = createEditorState(boardWith(cone));
		for (let i = 0; i < HISTORY_LIMIT + 20; i++) {
			const dx = i % 2 === 0 ? 0.01 : -0.01;
			state = run(state, { type: "moveItems", ids: [cone.id], dx, dy: 0 });
		}
		expect(state.past).toHaveLength(HISTORY_LIMIT);
	});

	it("does nothing with an empty history", () => {
		const state = createEditorState(boardWith());
		expect(run(state, { type: "undo" })).toBe(state);
		expect(run(state, { type: "redo" })).toBe(state);
	});
});

describe("gestures", () => {
	it("records a whole drag as one undo step", () => {
		const cone = createCone(0.5, 0.5);
		let state = run(
			createEditorState(boardWith(cone)),
			{ type: "beginGesture" },
			{ type: "dragItems", ids: [cone.id], dx: 0.05, dy: 0 },
			{ type: "dragItems", ids: [cone.id], dx: 0.1, dy: 0.05 },
			{ type: "endGesture" },
		);
		expect(state.board.nodes[0]).toMatchObject({ x: 0.6, y: 0.55 });
		expect(state.past).toHaveLength(1);

		state = run(state, { type: "undo" });
		expect(state.board.nodes[0]).toMatchObject({ x: 0.5, y: 0.5 });
	});

	it("keeps drag offsets relative to the start so the group stops at the edge", () => {
		const a = createCone(0.9, 0.5);
		const b = createCone(0.7, 0.5);
		const state = run(
			createEditorState(boardWith(a, b)),
			{ type: "beginGesture" },
			{ type: "dragItems", ids: [a.id, b.id], dx: 0.5, dy: 0 },
			{ type: "dragItems", ids: [a.id, b.id], dx: 0.05, dy: 0 },
		);
		expect(state.board.nodes[0].x).toBeCloseTo(0.95);
		expect(state.board.nodes[1].x).toBeCloseTo(0.75);
	});

	it("records nothing when the gesture changed nothing", () => {
		const state = run(
			createEditorState(boardWith()),
			{ type: "beginGesture" },
			{ type: "endGesture" },
		);
		expect(state.past).toHaveLength(0);
	});

	it("restores the board when a gesture is canceled", () => {
		const cone = createCone(0.5, 0.5);
		const state = run(
			createEditorState(boardWith(cone)),
			{ type: "beginGesture" },
			{ type: "dragItems", ids: [cone.id], dx: 0.2, dy: 0 },
			{ type: "cancelGesture" },
		);
		expect(state.board.nodes[0].x).toBe(0.5);
		expect(state.past).toHaveLength(0);
		expect(state.gestureBase).toBeNull();
	});

	it("turns typing into a single undo step", () => {
		let state = run(
			createEditorState(boardWith()),
			{ type: "beginGesture" },
			{ type: "updateMeta", patch: { title: "R" } },
			{ type: "updateMeta", patch: { title: "Ro" } },
			{ type: "updateMeta", patch: { title: "Rondo" } },
			{ type: "endGesture" },
		);
		expect(state.past).toHaveLength(1);
		state = run(state, { type: "undo" });
		expect(state.board.meta.title).toBe("Test");
	});
});

describe("editing nodes", () => {
	it("keeps a moved group inside the board", () => {
		const a = createCone(0.95, 0.5);
		const b = createCone(0.5, 0.5);
		const state = run(createEditorState(boardWith(a, b)), {
			type: "moveItems",
			ids: [a.id, b.id],
			dx: 0.2,
			dy: 0,
		});
		expect(state.board.nodes[0].x).toBeCloseTo(1);
		expect(state.board.nodes[1].x).toBeCloseTo(0.55);
	});

	it("only applies patch fields that fit the node kind", () => {
		const player = createPlayer(0.5, 0.5, "home", { number: 7 });
		const cone = createCone(0.2, 0.2);
		const state = run(createEditorState(boardWith(player, cone)), {
			type: "updateNodes",
			ids: [player.id, cone.id],
			patch: { team: "away", number: 9, color: "#000000" },
		});
		expect(state.board.nodes[0]).toMatchObject({ team: "away", number: 9 });
		expect(state.board.nodes[1]).toMatchObject({ color: "#000000" });
		expect(state.board.nodes[1]).not.toHaveProperty("team");
		expect(state.board.nodes[1]).not.toHaveProperty("number");
	});

	it("can clear a shirt number", () => {
		const player = createPlayer(0.5, 0.5, "home", { number: 7 });
		const state = run(createEditorState(boardWith(player)), {
			type: "updateNodes",
			ids: [player.id],
			patch: { number: undefined },
		});
		expect((state.board.nodes[0] as PlayerNode).number).toBeUndefined();
	});

	it("does not record an update that changes nothing", () => {
		const player = createPlayer(0.5, 0.5, "home", { number: 7 });
		const state = createEditorState(boardWith(player));
		expect(
			run(state, {
				type: "updateNodes",
				ids: [player.id],
				patch: { number: 7 },
			}),
		).toBe(state);
	});

	it("deletes nodes and their selection", () => {
		const a = createCone(0.1, 0.1);
		const b = createCone(0.2, 0.2);
		const state = run(
			createEditorState(boardWith(a, b)),
			{ type: "select", ids: [a.id, b.id] },
			{ type: "deleteItems", ids: [a.id] },
		);
		expect(state.board.nodes.map((n) => n.id)).toEqual([b.id]);
		expect(state.selection).toEqual([b.id]);
	});

	it("duplicates nodes with new ids, an offset and fresh shirt numbers", () => {
		const player = createPlayer(0.5, 0.5, "home", { number: 7, label: "RW" });
		const state = run(createEditorState(boardWith(player)), {
			type: "duplicateItems",
			ids: [player.id],
		});
		const copy = state.board.nodes[1] as PlayerNode;

		expect(copy.id).not.toBe(player.id);
		expect(copy).toMatchObject({ label: "RW", team: "home", number: 1 });
		expect(copy.x).toBeGreaterThan(player.x);
		expect(state.selection).toEqual([copy.id]);
	});

	it("brings nodes to the front and sends them to the back", () => {
		const a = createCone(0.1, 0.1);
		const b = createCone(0.2, 0.2);
		const c = createCone(0.3, 0.3);
		let state = run(createEditorState(boardWith(a, b, c)), {
			type: "reorderItems",
			ids: [a.id],
			to: "front",
		});
		expect(state.board.nodes.map((n) => n.id)).toEqual([b.id, c.id, a.id]);

		state = run(state, { type: "reorderItems", ids: [c.id], to: "back" });
		expect(state.board.nodes.map((n) => n.id)).toEqual([c.id, b.id, a.id]);
	});
});

describe("selection", () => {
	it("supports replace, add and toggle", () => {
		const a = createCone(0.1, 0.1);
		const b = createCone(0.2, 0.2);
		let state = run(createEditorState(boardWith(a, b)), {
			type: "select",
			ids: [a.id],
		});
		expect(state.selection).toEqual([a.id]);

		state = run(state, { type: "select", ids: [b.id], mode: "add" });
		expect(state.selection).toEqual([a.id, b.id]);

		state = run(state, { type: "select", ids: [a.id], mode: "toggle" });
		expect(state.selection).toEqual([b.id]);

		state = run(state, { type: "selectAll" }, { type: "clearSelection" });
		expect(state.selection).toEqual([]);
	});

	it("ignores ids that are not on the board", () => {
		const state = run(createEditorState(boardWith()), {
			type: "select",
			ids: ["missing"],
		});
		expect(state.selection).toEqual([]);
	});
});

describe("board documents", () => {
	it("are plain JSON", () => {
		const state = run(
			createEditorState(boardWith()),
			{ type: "place", tool: "home", x: 0.5, y: 0.5 },
			{ type: "place", tool: "cone", x: 0.2, y: 0.2 },
			{ type: "updateNotes", patch: { coachingPoints: ["Scan early"] } },
		);
		expect(JSON.parse(JSON.stringify(state.board))).toEqual(state.board);
	});
});

describe("changing team", () => {
	it("renumbers players whose number is taken in the new team", () => {
		const home7 = createPlayer(0.5, 0.5, "home", { number: 7 });
		const away7 = createPlayer(0.6, 0.5, "away", { number: 7 });
		const away8 = createPlayer(0.7, 0.5, "away", { number: 8 });
		const state = run(createEditorState(boardWith(home7, away7, away8)), {
			type: "updateNodes",
			ids: [home7.id],
			patch: { team: "away" },
		});
		const moved = state.board.nodes[0] as PlayerNode;
		expect(moved.team).toBe("away");
		expect(moved.number).toBe(1);
		expect((state.board.nodes[1] as PlayerNode).number).toBe(7);
	});

	it("keeps the number when it is free in the new team", () => {
		const home7 = createPlayer(0.5, 0.5, "home", { number: 7 });
		const state = run(createEditorState(boardWith(home7)), {
			type: "updateNodes",
			ids: [home7.id],
			patch: { team: "away" },
		});
		expect((state.board.nodes[0] as PlayerNode).number).toBe(7);
	});
});

describe("drawings", () => {
	const styles = DEFAULT_TOOL_STYLES;

	it("adds a drawing and selects it", () => {
		const arrow = createLine("pass", [0.2, 0.2], [0.4, 0.3], styles.line);
		const state = run(createEditorState(boardWith()), {
			type: "addDrawing",
			drawing: arrow,
		});
		expect(state.board.drawings).toEqual([arrow]);
		expect(state.selection).toEqual([arrow.id]);
		expect(arrow).toMatchObject({ stroke: "dashed", heads: "end" });
	});

	it("moves markers and drawings together and keeps the group on the board", () => {
		const cone = createCone(0.5, 0.5);
		const arrow = createLine("run", [0.6, 0.5], [0.9, 0.5], styles.line);
		const state = run(
			createEditorState({ ...boardWith(cone), drawings: [arrow] }),
			{ type: "moveItems", ids: [cone.id, arrow.id], dx: 0.3, dy: 0 },
		);
		const moved = state.board.drawings[0] as LineDrawing;
		expect(moved.to[0]).toBeCloseTo(1);
		expect(moved.from[0]).toBeCloseTo(0.7);
		expect(state.board.nodes[0].x).toBeCloseTo(0.6);
	});

	it("moves a curve's bend point with the line", () => {
		const arrow = {
			...createLine("run", [0.2, 0.2], [0.4, 0.2], styles.line),
			control: [0.3, 0.1] as Point,
		};
		const state = run(
			createEditorState({ ...boardWith(), drawings: [arrow] }),
			{
				type: "moveItems",
				ids: [arrow.id],
				dx: 0.1,
				dy: 0.1,
			},
		);
		const moved = state.board.drawings[0] as LineDrawing;
		expect(moved.control![0]).toBeCloseTo(0.4);
		expect(moved.control![1]).toBeCloseTo(0.2);
	});

	it("applies style changes only where they fit", () => {
		const arrow = createLine("run", [0.2, 0.2], [0.4, 0.3], styles.line);
		const zone = createZone(0.1, 0.1, 0.2, 0.2, styles.zone);
		const state = run(
			createEditorState({ ...boardWith(), drawings: [arrow, zone] }),
			{
				type: "updateDrawings",
				ids: [arrow.id, zone.id],
				patch: { color: "#FF5C5C", stroke: "wavy", dashed: false },
			},
		);
		expect(state.board.drawings[0]).toMatchObject({
			color: "#FF5C5C",
			stroke: "wavy",
		});
		expect(state.board.drawings[1]).toMatchObject({
			color: "#FF5C5C",
			dashed: false,
		});
		expect(state.board.drawings[1]).not.toHaveProperty("stroke");
	});

	it("straightens a curved line", () => {
		const arrow = {
			...createLine("run", [0.2, 0.2], [0.4, 0.2], styles.line),
			control: [0.3, 0.1] as Point,
		};
		const state = run(
			createEditorState({ ...boardWith(), drawings: [arrow] }),
			{
				type: "updateDrawings",
				ids: [arrow.id],
				patch: { straighten: true },
			},
		);
		expect(state.board.drawings[0]).not.toHaveProperty("control");
	});

	it("updates a drawing's geometry but never its id or kind", () => {
		const text = createText(0.5, 0.5, "", styles.text);
		const state = run(createEditorState({ ...boardWith(), drawings: [text] }), {
			type: "updateDrawing",
			id: text.id,
			changes: { text: "Press!", id: "other", kind: "line" } as never,
		});
		expect(state.board.drawings[0]).toMatchObject({
			id: text.id,
			kind: "text",
			text: "Press!",
		});
	});

	it("selects, duplicates, reorders and deletes drawings", () => {
		const a = createLine("run", [0.2, 0.2], [0.4, 0.3], styles.line);
		const b = createPen(
			[
				[0.1, 0.1],
				[0.2, 0.2],
			],
			styles.pen,
		);
		let state = run(createEditorState({ ...boardWith(), drawings: [a, b] }), {
			type: "selectAll",
		});
		expect(state.selection).toEqual([a.id, b.id]);

		state = run(state, { type: "duplicateItems", ids: [a.id] });
		expect(state.board.drawings).toHaveLength(3);
		const copy = state.board.drawings[2] as LineDrawing;
		expect(copy.id).not.toBe(a.id);
		expect(copy.from[0]).toBeCloseTo(0.22);

		state = run(state, { type: "reorderItems", ids: [a.id], to: "front" });
		expect(state.board.drawings.map((d) => d.id)).toEqual([
			b.id,
			copy.id,
			a.id,
		]);

		state = run(state, { type: "deleteItems", ids: [a.id, b.id] });
		expect(state.board.drawings.map((d) => d.id)).toEqual([copy.id]);
	});

	it("undoes a drawing made in one gesture as one step", () => {
		const arrow = createLine("run", [0.2, 0.2], [0.2, 0.2], styles.line);
		let state = run(
			createEditorState(boardWith()),
			{ type: "beginGesture" },
			{ type: "addDrawing", drawing: arrow },
			{ type: "updateDrawing", id: arrow.id, changes: { to: [0.3, 0.3] } },
			{ type: "updateDrawing", id: arrow.id, changes: { to: [0.4, 0.3] } },
			{ type: "endGesture" },
		);
		expect(state.past).toHaveLength(1);
		state = run(state, { type: "undo" });
		expect(state.board.drawings).toHaveLength(0);
	});

	it("keeps tool styles out of the undo history", () => {
		const state = run(createEditorState(boardWith()), {
			type: "setToolStyle",
			key: "line",
			patch: { color: "#FF5C5C" },
		});
		expect(state.toolStyles.line.color).toBe("#FF5C5C");
		expect(state.past).toHaveLength(0);
	});
});

describe("equipment", () => {
	it("places goals facing into the pitch", () => {
		const state = run(
			createEditorState(boardWith()),
			{ type: "place", tool: "goal", x: 0.03, y: 0.5 },
			{ type: "place", tool: "goal", x: 0.97, y: 0.5 },
		);
		expect(
			state.board.nodes.map((n) => (n as { rotation: number }).rotation),
		).toEqual([0, 180]);
	});

	it("rotates goals and mannequins but not players", () => {
		const state = run(
			createEditorState(boardWith()),
			{ type: "place", tool: "goal", x: 0.2, y: 0.5 },
			{ type: "place", tool: "home", x: 0.3, y: 0.5 },
			{ type: "selectAll" },
		);
		const ids = state.selection;
		const rotated = run(state, { type: "rotateNodes", ids, by: -90 });
		expect(rotated.board.nodes[0]).toMatchObject({ rotation: 270 });
		expect(rotated.board.nodes[1]).not.toHaveProperty("rotation");
	});

	it("switches a goal between full size and mini", () => {
		const state = run(createEditorState(boardWith()), {
			type: "place",
			tool: "goal",
			x: 0.2,
			y: 0.5,
		});
		const next = run(state, {
			type: "updateNodes",
			ids: state.selection,
			patch: { size: "mini" },
		});
		expect(next.board.nodes[0]).toMatchObject({ size: "mini" });
	});
});

describe("empty gestures", () => {
	it("records nothing when a gesture adds and removes the same drawing", () => {
		const text = createText(0.5, 0.5, "", DEFAULT_TOOL_STYLES.text);
		const state = run(
			createEditorState(boardWith()),
			{ type: "beginGesture" },
			{ type: "addDrawing", drawing: text },
			{ type: "deleteItems", ids: [text.id] },
			{ type: "endGesture" },
		);
		expect(state.past).toHaveLength(0);
	});
});

describe("copy and paste", () => {
	it("pastes copies next to the originals, keeping free shirt numbers", () => {
		const nine = createPlayer(0.4, 0.5, "home", { number: 9 });
		const cone = createCone(0.5, 0.5);
		// Pasting onto another board where #9 is free keeps the number.
		let state = run(createEditorState(boardWith()), {
			type: "pasteItems",
			nodes: [nine, cone],
			drawings: [],
		});
		const [player, copy] = state.board.nodes;
		expect(player).toMatchObject({ kind: "player", number: 9 });
		expect(player.id).not.toBe(nine.id);
		expect(copy.x).toBeCloseTo(0.52);
		expect(state.selection).toEqual([player.id, copy.id]);

		// Pasting it again on the same board needs a new number.
		state = run(state, { type: "pasteItems", nodes: [nine], drawings: [] });
		expect((state.board.nodes[2] as PlayerNode).number).toBe(1);
	});

	it("pastes centered on a point and keeps the copies on the field", () => {
		const a = createCone(0.3, 0.5);
		const b = createCone(0.5, 0.5);
		let state = run(createEditorState(boardWith()), {
			type: "pasteItems",
			nodes: [a, b],
			drawings: [],
			at: [0.6, 0.4],
		});
		expect(state.board.nodes.map((n) => n.x)).toEqual([
			expect.closeTo(0.5),
			expect.closeTo(0.7),
		]);
		expect(state.board.nodes[0].y).toBeCloseTo(0.4);

		// Near the edge, the group is moved back onto the field as a whole.
		state = run(createEditorState(boardWith()), {
			type: "pasteItems",
			nodes: [a, b],
			drawings: [],
			at: [1, 0.5],
		});
		const xs = state.board.nodes.map((n) => n.x);
		expect(Math.max(...xs)).toBeLessThanOrEqual(1);
		expect(xs[1] - xs[0]).toBeCloseTo(0.2);
	});

	it("clears the board in one undoable step", () => {
		const line = createLine("run", [0.1, 0.1], [0.3, 0.3], DEFAULT_TOOL_STYLES.line);
		let state = createEditorState({
			...boardWith(createCone(0.5, 0.5)),
			drawings: [line],
		});
		state = run(state, { type: "addStep" }, { type: "clearBoard" });
		expect(state.board.nodes).toEqual([]);
		expect(state.board.drawings).toEqual([]);
		expect(state.board.steps).toEqual([]);
		expect(state.step).toBe(0);
		state = run(state, { type: "undo" });
		expect(state.board.nodes).toHaveLength(1);
		expect(state.board.drawings).toHaveLength(1);
		expect(state.board.steps).toHaveLength(1);
	});
});

describe("changing the sport or field", () => {
	it("keeps the markers, or starts a blank board in one undo step", () => {
		const board = {
			...boardWith(createPlayer(0.5, 0.5, "home"), createCone(0.2, 0.2)),
			drawings: [createText(0.5, 0.2, "Go", DEFAULT_TOOL_STYLES.text)],
		};
		const kept = run(createEditorState(board), {
			type: "updatePitch",
			patch: { sport: "basketball", variant: "half" },
		});
		expect(kept.board.pitch).toEqual({ sport: "basketball", variant: "half" });
		expect(kept.board.nodes).toHaveLength(2);

		const blank = run(
			createEditorState(board),
			{ type: "select", ids: [board.nodes[0].id] },
			{ type: "updatePitch", patch: { sport: "volleyball" }, blank: true },
		);
		expect(blank.board.pitch.sport).toBe("volleyball");
		expect(blank.board.nodes).toEqual([]);
		expect(blank.board.drawings).toEqual([]);
		expect(blank.selection).toEqual([]);

		const undone = run(blank, { type: "undo" });
		expect(undone.board.pitch.sport).toBe("soccer");
		expect(undone.board.nodes).toHaveLength(2);
		expect(undone.board.drawings).toHaveLength(1);
	});

	it("clears the board on the same field when asked, and does nothing when there's nothing to do", () => {
		const board = boardWith(createPlayer(0.5, 0.5, "home"));
		const cleared = run(createEditorState(board), {
			type: "updatePitch",
			patch: {},
			blank: true,
		});
		expect(cleared.board.nodes).toEqual([]);
		expect(cleared.past).toHaveLength(1);

		const empty = createEditorState(boardWith());
		expect(run(empty, { type: "updatePitch", patch: {}, blank: true })).toBe(empty);
		expect(run(empty, { type: "updatePitch", patch: { variant: "full" } })).toBe(empty);
	});
});

describe("a marker's own size", () => {
	it("is stored on players and equipment, left out at normal, and never on goals", () => {
		const player = createPlayer(0.5, 0.5, "home");
		const goal = createGoal(0.5, 0.1);
		let state = run(createEditorState(boardWith(player, goal)), {
			type: "updateNodes",
			ids: [player.id, goal.id],
			patch: { scale: 1.6 },
		});
		expect(state.board.nodes[0].scale).toBe(1.6);
		expect(state.board.nodes[1].scale).toBeUndefined();
		state = run(state, {
			type: "updateNodes",
			ids: [player.id],
			patch: { scale: 1 },
		});
		expect("scale" in state.board.nodes[0] && state.board.nodes[0].scale).toBeFalsy();
	});
});

describe("shirt numbers", () => {
	it("allows 0 and 00 but not 000, and drops other leading zeros", () => {
		expect(parseShirtNumber("0")).toBe(0);
		expect(parseShirtNumber("00")).toBe("00");
		expect(parseShirtNumber("000")).toBe("00");
		expect(parseShirtNumber("07")).toBe(7);
		expect(parseShirtNumber("23a")).toBe(23);
		expect(parseShirtNumber("")).toBeUndefined();
	});
});

describe("(preview) progressions drawn as boards", () => {
	const start = () => {
		const board = createBoard("Rondo", { sport: "soccer", variant: "full" });
		board.nodes.push(createPlayer(0.3, 0.3, "home"));
		return createEditorState(board);
	};

	it("a new progression copies the tab on screen and opens it", () => {
		const s = editorReducer(start(), { type: "addProgression", title: "Progression 1", from: "tab" });
		expect(s.tab).toBe(0);
		expect(s.board.nodes).toHaveLength(1);
		expect(canonicalBoard(s).progressions).toHaveLength(1);
	});

	it("saves the drill's own content on top, whatever tab is open", () => {
		let s = editorReducer(start(), { type: "addProgression", title: "P1", from: "tab" });
		const id = s.board.nodes[0].id;
		s = editorReducer(s, { type: "updateNodes", ids: [id], patch: { x: 0.6 } });
		const saved = canonicalBoard(s);
		expect(saved.nodes[0].x).toBeCloseTo(0.3);
		expect(saved.progressions?.[0].nodes[0].x).toBeCloseTo(0.6);
		s = editorReducer(s, { type: "openTab", index: -1 });
		expect(s.board.nodes[0].x).toBeCloseTo(0.3);
		expect(s.board.progressions?.[0].nodes[0].x).toBeCloseTo(0.6);
	});

	it("design B: drawing a line names the progression after it, and renaming the line renames it", () => {
		let s = editorReducer(start(), { type: "addLine", text: "Two touches" });
		s = editorReducer(s, { type: "addProgression", title: "Two touches", from: "drill" });
		s = editorReducer(s, { type: "openTab", index: -1 });
		s = editorReducer(s, { type: "editLine", line: 0, text: "Two touches max" });
		expect(s.board.progressions?.[0].title).toBe("Two touches max");
		s = editorReducer(s, { type: "removeLine", line: 0 });
		expect(s.board.progressions).toHaveLength(0);
		expect(s.board.notes.variations).toHaveLength(0);
	});
});
