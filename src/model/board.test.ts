import { describe, expect, it } from "vitest";
import { ALIKE_KITS, createBoard, createPlayer, lookalikeTeams, markerScale } from "./board";
import { colorDifference } from "../theme/color";
import { PlayerNode, TeamId } from "./types";

describe("player sizes", () => {
	it("draws XL as the old L and L as the old M; M and S a bit bigger than the old S", () => {
		const board = createBoard("Sizes");
		const player = createPlayer(0.5, 0.5, "home");
		const at = (playerScale: number, scale?: number) =>
			markerScale({ ...player, scale }, { ...board.display, playerScale });
		expect(at(1.6)).toBeCloseTo(1.3);
		expect(at(1.3)).toBeCloseTo(1);
		// M and S are a little bigger than the old S and below.
		expect(at(1)).toBeCloseTo(0.82);
		expect(at(0.75)).toBeCloseTo(0.66);
		// A player's own size still goes on top.
		expect(at(1.3, 1.3)).toBeCloseTo(1.3);
	});
});

describe("kits that look alike", () => {
	const withPlayers = (home: string, away: string, teams: TeamId[] = ["home", "away"]) => {
		const board = createBoard();
		board.teams.home.color = home;
		board.teams.away.color = away;
		board.nodes = teams.map((team, i) => ({ id: `p${i}`, kind: "player", x: 0.5, y: 0.5, team, number: i + 1 }) as PlayerNode);
		return board;
	};

	it("warns about red against a slightly darker red, not red against blue", () => {
		expect(colorDifference("#E53935", "#C62828")).toBeLessThan(ALIKE_KITS);
		expect(lookalikeTeams(withPlayers("#E53935", "#C62828"))).toEqual([["home", "away"]]);
		expect(lookalikeTeams(withPlayers("#E53935", "#1E88E5"))).toEqual([]);
	});

	it("only counts teams that have players on the board", () => {
		expect(lookalikeTeams(withPlayers("#E53935", "#E53935", ["home"]))).toEqual([]);
	});
});
