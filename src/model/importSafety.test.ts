import { gzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { createBoard, createPlayer } from "./board";
import { decodeDocumentText, encodeDocument, MAX_DOCUMENT_BYTES, MAX_FILE_BYTES, parseBoard } from "./file";
import { createPlan, parsePlan } from "./plan";
import { createSession, parseSession } from "./session";
import { libraryFileName } from "../storage/dedupe";
import { themeFromFile } from "../theme/themes";

/**
 * Files from other people are untrusted: whatever is in them, they can only
 * add a board, a session, a plan or a theme, never reach anything else.
 */
describe("importing files from someone else", () => {
	it("gives a board, session or plan a new id when its id could point to another file", () => {
		for (const id of ["../../evil", "..\\..\\evil", "a/b", "C:\\x", "x".repeat(200), ""]) {
			const board = parseBoard(JSON.stringify({ ...createBoard(), id }));
			expect(board.id).not.toBe(id);
			expect(board.id).toMatch(/^[A-Za-z0-9_-]+$/);
			const session = parseSession(JSON.stringify({ ...createSession(), id }));
			expect(session.id).toMatch(/^[A-Za-z0-9_-]+$/);
			const plan = parsePlan(JSON.stringify({ ...createPlan(), id }));
			expect(plan.id).toMatch(/^[A-Za-z0-9_-]+$/);
		}
	});

	it("keeps ordinary ids as they are", () => {
		const board = createBoard();
		expect(parseBoard(JSON.stringify(board)).id).toBe(board.id);
		expect(parseBoard(JSON.stringify({ ...board, id: "b1" })).id).toBe("b1");
	});

	it("never makes a file name that leaves the library folder", () => {
		const name = libraryFileName("Rondo", "lineup", "2026-01-01T00:00:00Z", "../../../x", new Set(["rondo.lineup", "rondo (2026-01-01 00-00).lineup"]));
		expect(name).not.toMatch(/[\\/]/);
	});

	it("only lets plain colors through, so a file can't make the app load anything", () => {
		const board = createBoard();
		const player = { ...createPlayer(0.5, 0.5, "home"), color: "url(https://example.com/x.png)", stripes: "#fff" };
		const parsed = parseBoard(
			JSON.stringify({
				...board,
				nodes: [player],
				teams: { ...board.teams, home: { name: "Home", color: "red;background:url(x)", stripes: "expression(alert(1))" } },
			}),
		);
		const p = parsed.nodes[0] as { color?: string; stripes?: string };
		expect(p.color).toBeUndefined();
		expect(p.stripes).toBeUndefined();
		expect(parsed.teams.home.color).toMatch(/^#[0-9a-f]{3,8}$/i);
		expect(parsed.teams.home.stripes).toBeUndefined();
	});

	it("keeps text as plain text (the interface shows it, it never runs it)", () => {
		const title = '<img src=x onerror="alert(1)">';
		expect(parseBoard(JSON.stringify({ ...createBoard(), meta: { ...createBoard().meta, title } })).meta.title).toBe(title);
	});

	it("refuses a file that's far too big, or unpacks to far too much (a zip bomb)", () => {
		expect(() => decodeDocumentText(new Uint8Array(MAX_FILE_BYTES + 1))).toThrow(/too big/);
		// A few hundred KB of gzip that would unpack past the limit.
		const bomb = gzipSync(new Uint8Array(MAX_DOCUMENT_BYTES + 1024 * 1024), { level: 9 });
		expect(bomb.length).toBeLessThan(MAX_FILE_BYTES);
		const file = new Uint8Array(5 + bomb.length);
		file.set([0x4c, 0x4e, 0x55, 0x50, 1]);
		file.set(bomb, 5);
		expect(() => decodeDocumentText(file)).toThrow(/too big/);
	});

	it("still opens a normal file", () => {
		const board = createBoard();
		expect(parseBoard(decodeDocumentText(encodeDocument(board))).id).toBe(board.id);
	});

	it("only takes plain colors and names from a theme file", () => {
		const theme = themeFromFile(
			{
				name: "Sneaky",
				accent: "#13D6B9",
				secondary: "#2B8CFF",
				pair: "../other",
				tokens: { bg: "url(https://example.com/x.png)", "x;color:red": "#000000", surface: "#101418" },
			} as never,
			"t",
		);
		expect(theme?.tokens).toEqual({ surface: "#101418" });
		expect(theme?.pair).toBeUndefined();
	});
});
