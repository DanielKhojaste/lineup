import { describe, expect, it } from "vitest";
import { createBoard } from "../model/board";
import { PlayerNode } from "../model/types";
import { boardAtTime } from "./video";

describe("a play as video frames", () => {
	const board = createBoard("Run");
	board.nodes = [{ id: "p", kind: "player", x: 0.2, y: 0.5, team: "home", number: 9 } as PlayerNode];
	board.steps = [{ id: "s1", duration: 2, moves: { p: { x: 0.6, y: 0.5 } } }];

	it("starts at the starting position and ends where the last step leaves it", () => {
		expect(boardAtTime(board, 0).nodes[0].x).toBeCloseTo(0.2);
		expect(boardAtTime(board, 5).nodes[0].x).toBeCloseTo(0.6);
	});

	it("is on the way in between", () => {
		const x = boardAtTime(board, 1).nodes[0].x;
		expect(x).toBeGreaterThan(0.25);
		expect(x).toBeLessThan(0.55);
	});
});
