/**
 * Every file format Lineup has saved since v0.6.0 still opens: boards (plain
 * and compressed), shared sessions, plans, the calendar and the library index.
 * The files are the released versions' own (src/model/fixtures/savedFiles.ts).
 */
import { describe, expect, it } from "vitest";
import { readLibraryDocument } from "../storage/files";
import { cleanIndex } from "../storage/types";
import { parseCalendar } from "./calendar";
import { encodeBoardFile, decodeBoardFile, decodeDocumentText } from "./file";
import { SAVED_FILES } from "./fixtures/savedFiles";
import { decodePlanFile, encodePlanFile } from "./plan";

const bytesOf = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
const files = SAVED_FILES.map((f) => ({ ...f, bytes: bytesOf(f.base64) }));
const named = (version: string, name: string) => {
	const f = files.find((x) => x.version === version && x.name === name);
	if (!f) throw new Error(`no ${version}/${name}`);
	return f.bytes;
};

describe("files saved by earlier versions", () => {
	for (const f of files.filter((x) => /\.lineup$/.test(x.name))) {
		it(`opens the ${f.version} board ${f.name}, and saves it again unchanged`, () => {
			const doc = readLibraryDocument(f.bytes);
			expect(doc.kind).toBe("board");
			if (doc.kind !== "board") return;
			const board = doc.board;
			expect(board.meta.title.length).toBeGreaterThan(0);
			expect(board.nodes.length).toBeGreaterThan(0);
			expect(decodeBoardFile(encodeBoardFile(board))).toEqual(board);
		});
	}

	it("keeps a v0.6.0 play's steps and moves", () => {
		const doc = readLibraryDocument(named("v0.6.0", "third-man-run.lineup"));
		if (doc.kind !== "board") throw new Error("not a board");
		expect(doc.board.steps.length).toBeGreaterThan(1);
		const moves = doc.board.steps.flatMap((s) => Object.keys(s.moves));
		expect(moves.length).toBeGreaterThan(0);
		for (const id of moves) expect(doc.board.nodes.some((n) => n.id === id)).toBe(true);
	});

	for (const f of files.filter((x) => /\.lineup-session$/.test(x.name))) {
		it(`opens the ${f.version} session ${f.name} with all its drills`, () => {
			const doc = readLibraryDocument(f.bytes);
			expect(doc.kind).toBe("session");
			if (doc.kind !== "session") return;
			expect(doc.session.meta.title.length).toBeGreaterThan(0);
			const used = doc.session.blocks.filter((b) => b.kind === "drill").map((b) => b.boardId);
			expect(used.length).toBeGreaterThan(0);
			for (const id of used) expect(doc.drills.some((d) => d.id === id)).toBe(true);
		});
	}

	it("opens a v0.9.0 plan with its weeks, topics and sessions in order", () => {
		const plan = decodePlanFile(named("v0.9.0", "autumn-block.lineup-plan"));
		expect(plan.meta.title).toBe("Autumn block");
		expect(plan.team).toBe("U12 Girls");
		expect(plan.meta.folders).toEqual(["Plans to reuse"]);
		expect(plan.topics.map((w) => w.topics)).toEqual([["Pressing"], ["Transition", "Finishing"], []]);
		expect(plan.topics[0].sessionIds).toHaveLength(2);
		expect(plan.topics[0].notes).toBe("Start high, then mid-block.");
		expect(decodePlanFile(encodePlanFile(plan))).toEqual(plan);
	});

	it("opens a v0.9.0 calendar: practices, a match away, an event, done and canceled", () => {
		const calendar = parseCalendar(decodeDocumentText(named("v0.9.0", "calendar.json")));
		const e = calendar.entries;
		expect(e).toHaveLength(5);
		const byDate = (d: string) => e.find((x) => x.date === d)!;
		expect(byDate("2026-11-03")).toMatchObject({ kind: "session", time: "18:00", status: "done", team: "U12 Girls" });
		expect(byDate("2026-11-03").log).toMatch(/Pressing worked/);
		expect(byDate("2026-11-05")).toMatchObject({ location: "Field 2", color: "#2F80ED" });
		expect(byDate("2026-11-10").status).toBe("cancelled");
		expect(byDate("2026-11-07")).toMatchObject({ kind: "match", label: "Riverside", away: true });
		expect(byDate("2026-11-14")).toMatchObject({ kind: "event", label: "Team photo", location: "Clubhouse" });
	});

	it("opens a v0.9.0 library index with folders, topics and teams with their sports", () => {
		const index = cleanIndex(JSON.parse(decodeDocumentText(named("v0.9.0", "library.json"))));
		expect(index.folders).toEqual(["Drills", "Plans to reuse"]);
		expect(index.topics).toEqual(["Third-man runs"]);
		expect(index.teams).toEqual(["U12 Girls", "BU10 Black"]);
		expect(index.teamSports?.["BU10 Black"]).toEqual(["soccer", "basketball"]);
	});
});
