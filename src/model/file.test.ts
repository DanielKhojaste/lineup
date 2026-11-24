import { describe, expect, it } from "vitest";
import { createBoard, createCone, createPlayer } from "./board";
import { createLine, createText, DEFAULT_TOOL_STYLES } from "./drawings";
import {
	BoardFileError,
	decodeBoardFile,
	encodeBoardFile,
	fileNameFor,
	parseBoard,
	serializeBoard,
} from "./file";

describe("board files", () => {
	it("round-trips a board", () => {
		const board = {
			...createBoard("Rondo"),
			nodes: [
				createPlayer(0.5, 0.5, "home", { number: 8, label: "CM" }),
				createCone(0.2, 0.2),
			],
			drawings: [
				createLine("pass", [0.1, 0.1], [0.3, 0.3], DEFAULT_TOOL_STYLES.line),
				createText(0.5, 0.2, "Scan!", DEFAULT_TOOL_STYLES.text),
			],
		};
		board.notes.coachingPoints = ["Open body shape"];
		expect(parseBoard(serializeBoard(board))).toEqual(
			JSON.parse(serializeBoard(board)),
		);
	});

	it("keeps a player's own color and drops old keeper colors", () => {
		const board = {
			...createBoard(),
			teams: {
				...createBoard().teams,
				home: { name: "Reds", color: "#ED1B24", keeperColor: "#22C55E" },
			},
			nodes: [{ ...createPlayer(0.5, 0.5, "home"), color: "#F5C518" }],
		};
		const parsed = parseBoard(JSON.stringify(board));
		expect(parsed.teams.home).toEqual({ name: "Reds", color: "#ED1B24" });
		expect(parsed.nodes[0]).toMatchObject({ color: "#F5C518" });
	});

	it("keeps striped kits for teams and players", () => {
		const board = createBoard();
		board.teams.home = { name: "Barça", color: "#004D98", stripes: "#A50044" };
		board.nodes = [
			{
				...createPlayer(0.5, 0.5, "away"),
				color: "#FFFFFF",
				stripes: "#15181B",
			},
			// Stripes without a color of the player's own mean nothing, so they go.
			{ ...createPlayer(0.4, 0.5, "home"), stripes: "#FF0000" },
		];
		const parsed = parseBoard(JSON.stringify(board));
		expect(parsed.teams.home).toEqual(board.teams.home);
		expect(parsed.nodes[0]).toMatchObject({
			color: "#FFFFFF",
			stripes: "#15181B",
		});
		expect((parsed.nodes[1] as { stripes?: string }).stripes).toBeUndefined();
	});

	it("keeps animation steps and drops moves for missing markers", () => {
		const player = createPlayer(0.2, 0.5, "home");
		const board = {
			...createBoard(),
			nodes: [player],
			steps: [
				{
					id: "s1",
					duration: 2,
					moves: {
						[player.id]: {
							x: 0.6,
							y: 0.4,
							via: [[0.4, 0.2] as [number, number]],
						},
						ghost: { x: 0.1, y: 0.1 },
					},
				},
			],
		};
		const parsed = parseBoard(JSON.stringify(board));
		expect(parsed.steps).toEqual([
			{
				id: "s1",
				duration: 2,
				moves: { [player.id]: { x: 0.6, y: 0.4, via: [[0.4, 0.2]] } },
			},
		]);
	});

	it("opens version 1 boards with no steps", () => {
		const { steps: _none, ...old } = { ...createBoard(), schemaVersion: 1 };
		expect(parseBoard(JSON.stringify(old)).steps).toEqual([]);
	});

	it("keeps marker sizes within limits, and defaults old boards to normal", () => {
		const board = createBoard();
		board.display = { showLabels: true, playerScale: 1.3, equipmentScale: 9 };
		expect(parseBoard(JSON.stringify(board)).display).toEqual({
			showLabels: true,
			playerScale: 1.3,
			equipmentScale: 2,
		});
		const { display: _none, ...old } = createBoard();
		expect(parseBoard(JSON.stringify(old)).display).toMatchObject({
			playerScale: 1,
			equipmentScale: 1,
		});
	});

	it("keeps each marker's own size within limits, and shirt number 00", () => {
		const board = createBoard("Sizes");
		const raw = JSON.parse(serializeBoard(board));
		raw.nodes = [
			{ ...createPlayer(0.5, 0.5, "home"), number: "00", scale: 1.3 },
			{ ...createPlayer(0.4, 0.5, "home"), number: 0, scale: 9 },
			{ ...createPlayer(0.3, 0.5, "home"), number: "000", scale: 1 },
			{ ...createPlayer(0.2, 0.5, "home"), number: 2.5 },
			{ kind: "goal", x: 0.5, y: 0.1, size: "full", rotation: 0, scale: 1.6 },
		];
		const nodes = parseBoard(JSON.stringify(raw)).nodes as unknown as Array<
			Record<string, unknown>
		>;
		expect(nodes.map((n) => n.number)).toEqual(["00", 0, undefined, undefined, undefined]);
		expect(nodes.map((n) => n.scale)).toEqual([1.3, 2, undefined, undefined, undefined]);
	});

	it("saves files that don't read as text, and opens them again", () => {
		const board = {
			...createBoard("Cool Board"),
			nodes: [createPlayer(0.5, 0.5, "home", { number: 9, name: "Alexia" })],
		};
		const bytes = encodeBoardFile(board);
		expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe("LNUP");
		const asText = new TextDecoder().decode(bytes);
		expect(asText).not.toContain("Cool Board");
		expect(asText).not.toContain("Alexia");
		expect(bytes.length).toBeLessThan(serializeBoard(board).length);
		expect(decodeBoardFile(bytes)).toEqual(JSON.parse(serializeBoard(board)));
	});

	it("still opens plain JSON files from before v0.7.0", () => {
		const board = createBoard("Old board");
		const bytes = new TextEncoder().encode(serializeBoard(board));
		expect(decodeBoardFile(bytes).meta.title).toBe("Old board");
	});

	it("explains damaged files and files from a newer version", () => {
		const bytes = encodeBoardFile(createBoard());
		const damaged = bytes.slice(0, 20);
		expect(() => decodeBoardFile(damaged)).toThrow(/damaged/);
		const newer = bytes.slice();
		newer[4] = 99;
		expect(() => decodeBoardFile(newer)).toThrow(/newer version/);
	});

	it("rejects files that aren't boards", () => {
		expect(() => parseBoard("not json")).toThrow(BoardFileError);
		expect(() => parseBoard('{"hello": 1}')).toThrow(BoardFileError);
	});

	it("refuses boards from a newer version", () => {
		const board = { ...createBoard(), schemaVersion: 99 };
		expect(() => parseBoard(JSON.stringify(board))).toThrow(/newer version/);
	});

	it("fills in missing fields and drops broken items", () => {
		const board = parseBoard(
			JSON.stringify({
				schemaVersion: 1,
				nodes: [
					{ kind: "player", x: 0.5, y: 2, team: "martians" },
					{ kind: "dragon", x: 0.1, y: 0.1 },
					{ kind: "cone", x: "left" },
				],
				drawings: [
					{ kind: "line", from: [0, 0] },
					{ kind: "pen", points: [[0.1, 0.1], "x"] },
				],
			}),
		);
		expect(board.meta.title).toBe("Untitled board");
		expect(board.teams.home.color).toBeDefined();
		expect(board.nodes).toHaveLength(1);
		expect(board.nodes[0]).toMatchObject({
			kind: "player",
			team: "home",
			y: 1,
			keeper: false,
		});
		expect(board.nodes[0].id).toBeTruthy();
		expect(board.drawings).toHaveLength(1);
		expect(board.drawings[0]).toMatchObject({
			kind: "pen",
			points: [[0.1, 0.1]],
		});
	});
});

describe("file names", () => {
	it("strips characters Windows doesn't allow", () => {
		expect(fileNameFor('Rondo: 4v2 "switch"?', "lineup")).toBe(
			"Rondo 4v2 switch.lineup",
		);
		// Slashes become dashes, so "U9/U10" stays readable.
		expect(fileNameFor("U9/U10 Session 1", "pdf")).toBe("U9-U10 Session 1.pdf");
		expect(fileNameFor("   ", "png")).toBe("Untitled board.png");
	});
});

describe("board types", () => {
	it("keeps a board's type, and gives older boards one", async () => {
		const { createBoard } = await import("./board");
		const { parseBoard, serializeBoard } = await import("./file");
		const board = createBoard("Corner");
		board.meta.type = "setpiece";
		expect(parseBoard(serializeBoard(board)).meta.type).toBe("setpiece");

		// Before v0.8.0: no type. Animated boards become plays, the rest drills.
		const old = JSON.parse(serializeBoard(createBoard("Old")));
		delete old.meta.type;
		expect(parseBoard(JSON.stringify(old)).meta.type).toBe("drill");
		old.steps = [{ id: "s", duration: 1, moves: {} }];
		expect(parseBoard(JSON.stringify(old)).meta.type).toBe("play");
		old.meta.type = "nonsense";
		expect(parseBoard(JSON.stringify(old)).meta.type).toBe("play");
	});
});

describe("folders", () => {
	it("keeps a board in several folders", () => {
		const board = createBoard("Rondo");
		board.meta.folders = ["Warm-ups", "Rondos"];
		expect(parseBoard(serializeBoard(board)).meta.folders).toEqual(["Warm-ups", "Rondos"]);
	});

	it("reads the one folder of files from before v0.8.1", () => {
		const old = JSON.parse(serializeBoard(createBoard("Rondo")));
		delete old.meta.folders;
		old.meta.folder = "Warm-ups";
		expect(parseBoard(JSON.stringify(old)).meta.folders).toEqual(["Warm-ups"]);
		old.meta.folder = "";
		expect(parseBoard(JSON.stringify(old)).meta.folders).toEqual([]);
	});

	it("drops blanks and repeats", () => {
		const raw = JSON.parse(serializeBoard(createBoard("Rondo")));
		raw.meta.folders = ["Drills", " ", "Drills", 4, " Rondos "];
		expect(parseBoard(JSON.stringify(raw)).meta.folders).toEqual(["Drills", "Rondos"]);
	});
});

describe("field options in files", () => {
	it("keeps a sideways half field and yard numbers", () => {
		const board = createBoard("Slant", { sport: "americanfootball", variant: "half", sideways: true });
		board.display.yardNumbers = true;
		const back = parseBoard(serializeBoard(board));
		expect(back.pitch.sideways).toBe(true);
		expect(back.display.yardNumbers).toBe(true);
	});

	it("leaves them out when they're off, so older files read the same", () => {
		const back = parseBoard(serializeBoard(createBoard("Plain", { sport: "soccer", variant: "full", sideways: true })));
		expect(back.pitch.sideways).toBeUndefined();
		expect(back.display.yardNumbers).toBeUndefined();
	});
});
