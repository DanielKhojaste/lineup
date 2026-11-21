import { describe, expect, it } from "vitest";
import { readLibraryDocument } from "../storage/files";
import { createBoard } from "./board";
import { createPlan, createTopic } from "./plan";
import { contentsOf, encodeSharedPlan, sameSession } from "./planFile";
import { createSession } from "./session";

function library() {
	const rondo = createBoard("Rondo");
	const press = createBoard("Press");
	const s1 = createSession("Pressing 1");
	s1.blocks = [
		{ id: "b1", kind: "drill", boardId: rondo.id, minutes: 12, notes: "" },
		{ id: "b2", kind: "drill", boardId: press.id, minutes: 15, notes: "" },
	] as typeof s1.blocks;
	const s2 = createSession("Pressing 2");
	s2.blocks = [{ id: "b3", kind: "drill", boardId: rondo.id, minutes: 10, notes: "" }] as typeof s2.blocks;
	const plan = createPlan("Autumn block");
	plan.meta.folders = ["Plans"];
	plan.topics = [createTopic(["Pressing"]), createTopic()];
	plan.topics[0].sessionIds = [s1.id, s2.id];
	plan.topics[1].sessionIds = [s1.id, "gone"];
	const boards = [rondo, press];
	const sessions = [s1, s2];
	return {
		plan,
		getSession: (id: string) => sessions.find((s) => s.id === id),
		getBoard: (id: string) => boards.find((b) => b.id === id),
	};
}

describe("sharing a plan as one file", () => {
	it("carries every session it uses once, and their drills once", () => {
		const { plan, getSession, getBoard } = library();
		const { sessions, drills } = contentsOf(plan, getSession, getBoard);
		expect(sessions.map((s) => s.meta.title)).toEqual(["Pressing 1", "Pressing 2"]);
		expect(drills.map((d) => d.meta.title)).toEqual(["Rondo", "Press"]);
	});

	it("opens as a plan with its sessions and drills, not filed anywhere", () => {
		const { plan, getSession, getBoard } = library();
		const { sessions, drills } = contentsOf(plan, getSession, getBoard);
		sessions[0].meta.folders = ["Mine"];
		const doc = readLibraryDocument(encodeSharedPlan(plan, sessions, drills));
		expect(doc.kind).toBe("plan");
		if (doc.kind !== "plan") return;
		expect(doc.plan.meta.title).toBe("Autumn block");
		expect(doc.plan.topics[0].sessionIds).toEqual(plan.topics[0].sessionIds);
		expect(doc.sessions).toHaveLength(2);
		expect(doc.sessions[0].meta.folders).toEqual([]);
		expect(doc.drills).toHaveLength(2);
	});

	it("tells the same session from a changed one", () => {
		const { plan, getSession } = library();
		const s = getSession(plan.topics[0].sessionIds[0])!;
		const copy = structuredClone(s);
		copy.meta.updatedAt = "2030-01-01T00:00:00.000Z";
		copy.meta.folders = ["Elsewhere"];
		expect(sameSession(s, copy)).toBe(true);
		copy.blocks = [];
		expect(sameSession(s, copy)).toBe(false);
	});
});
