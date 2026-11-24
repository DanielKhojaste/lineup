import { describe, expect, it } from "vitest";
import { createBoard, createPlayer } from "./board";
import { decodeDocumentText } from "./file";
import { createSession, Session } from "./session";
import {
	drillsOf,
	encodeSharedSession,
	parseSharedSession,
	namesake,
	sameBoardContent,
	sameDrill,
} from "./sessionFile";

function sessionWith(...boardIds: string[]): Session {
	const session = createSession("Thirds");
	session.blocks = boardIds.map((boardId, i) => ({
		id: `b${i}`,
		kind: "drill",
		boardId,
		stage: "",
		minutes: 10,
		notes: "",
	}));
	return session;
}

describe("shared session files", () => {
	it("carries the session's drills, once each", () => {
		const rondo = createBoard("Rondo");
		rondo.meta.folders = ["Warm-ups", "Rondos"];
		const run = createBoard("Third-man run");
		const boards = new Map([rondo, run].map((b) => [b.id, b]));
		const session = sessionWith(rondo.id, run.id, rondo.id, "gone");
		const drills = drillsOf(session, (id) => boards.get(id));
		expect(drills.map((d) => d.meta.title)).toEqual(["Rondo", "Third-man run"]);

		const shared = parseSharedSession(
			decodeDocumentText(encodeSharedSession(session, drills)),
		);
		expect(shared.session.id).toBe(session.id);
		expect(shared.drills.map((d) => d.id)).toEqual([rondo.id, run.id]);
		// Folders from the sender's library don't come along.
		expect(shared.drills[0].meta.folders).toEqual([]);
	});

	it("reads a session file without drills", () => {
		const session = sessionWith("a");
		expect(parseSharedSession(JSON.stringify(session)).drills).toEqual([]);
	});

	it("tells the same drill from an edited one", () => {
		const drill = createBoard("Rondo");
		const filed = { ...drill, meta: { ...drill.meta, folder: "X", updatedAt: "2030-01-01" } };
		expect(sameDrill(drill, filed)).toBe(true);
		const edited = { ...drill, meta: { ...drill.meta, title: "Rondo 5v2" } };
		expect(sameDrill(drill, edited)).toBe(false);
	});
});

describe("importing a board that's already in the library", () => {
	const mine = createBoard("Rondo 4 v 2", { sport: "soccer", variant: "full" });

	it("finds a board with the same name (any case) and sport", () => {
		const incoming = { ...mine, id: "other", meta: { ...mine.meta, title: " rondo 4 V 2 " } };
		expect(namesake([mine], incoming)).toBe(mine);
	});

	it("doesn't match another sport or another name", () => {
		const futsal = createBoard("Rondo 4 v 2", { sport: "futsal", variant: "full" });
		const other = createBoard("Rondo 5 v 2", { sport: "soccer", variant: "full" });
		expect(namesake([mine], futsal)).toBeUndefined();
		expect(namesake([mine], other)).toBeUndefined();
	});

	it("tells the very same board (any id) from a changed one", () => {
		expect(sameBoardContent(mine, { ...mine, id: "copy" })).toBe(true);
		const moved = { ...mine, id: "copy", nodes: [createPlayer(0.5, 0.5, "home")] };
		expect(sameBoardContent(mine, moved)).toBe(false);
	});
});
