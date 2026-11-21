import { describe, expect, it } from "vitest";
import {
	BATCH,
	createSyncEngine,
	INDEX_ID,
	ItemKind,
	KeyValue,
	LocalLibrary,
	PushResult,
	ServerItem,
	SyncServer,
} from "./syncEngine";

/** The server's rules (lineup-cloud push_item and pull_changes), in memory. */
function fakeServer() {
	const rows = new Map<string, ServerItem>();
	let clock = 0;
	let subscribed = true;
	const server: SyncServer = {
		async push(id, kind, data, deleted, base): Promise<PushResult> {
			if (!subscribed) return { status: "no_subscription" };
			const row = rows.get(id);
			const at = new Date(Date.UTC(2026, 10, 20, 0, 0, ++clock)).toISOString();
			if (!row) {
				rows.set(id, { id, kind, data: deleted ? null : structuredClone(data), deleted, version: 1, updated_at: at });
				return { status: "ok", version: 1 };
			}
			if (base !== row.version) return { status: "conflict", item: structuredClone(row) };
			rows.set(id, { ...row, data: deleted ? null : structuredClone(data), deleted, version: row.version + 1, updated_at: at });
			return { status: "ok", version: row.version + 1 };
		},
		async pull(since) {
			const items = [...rows.values()]
				.filter((r) => !since || r.updated_at > since)
				.sort((a, b) => a.updated_at.localeCompare(b.updated_at));
			const last = items.at(-1)?.updated_at ?? since ?? "";
			return { items: structuredClone(items), cursor: last };
		},
	};
	return { server, rows, unsubscribe: () => (subscribed = false), subscribe: () => (subscribed = true) };
}

/** A computer: its library (by kind and id) and its own storage. */
function computer(server: SyncServer) {
	const items = new Map<string, { kind: ItemKind; data: { title?: string; [k: string]: unknown } }>();
	const store = new Map<string, string>();
	const kv: KeyValue = { get: (k) => store.get(k) ?? null, set: (k, v) => void store.set(k, v), remove: (k) => void store.delete(k) };
	let n = 0;
	const local: LocalLibrary = {
		all: () => [...items].map(([id, x]) => ({ kind: x.kind, id })),
		get: (_kind, id) => (items.has(id) ? structuredClone(items.get(id)!.data) : undefined),
		apply: async (kind, id, data) => {
			if (data === null) items.delete(id);
			else items.set(id, { kind, data: structuredClone(data) as { title?: string } });
		},
		keepCopy: async (kind, data) => {
			const id = `copy-${++n}`;
			const d = data as { title?: string };
			items.set(id, { kind, data: { ...d, title: `${d.title} (conflict copy)` } });
			return { id };
		},
	};
	const engine = createSyncEngine(server, local, kv);
	const save = (kind: ItemKind, id: string, data: { title?: string; [k: string]: unknown }) => {
		items.set(id, { kind, data });
		engine.record({ kind, id, deleted: false });
	};
	const remove = (kind: ItemKind, id: string) => {
		items.delete(id);
		engine.record({ kind, id, deleted: true });
	};
	return { items, engine, save, remove, title: (id: string) => items.get(id)?.data.title };
}

describe("sync", () => {
	it("the first sync on a computer sends everything already there", async () => {
		const { server, rows } = fakeServer();
		const a = computer(server);
		a.items.set("b1", { kind: "board", data: { title: "Rondo" } });
		a.items.set(INDEX_ID, { kind: "library_index", data: { folders: ["Drills"] } });
		a.engine.startFor("user-1");
		const r = await a.engine.sync();
		expect(r).toMatchObject({ status: "synced", sent: 2 });
		expect(rows.get("b1")?.version).toBe(1);
	});

	it("a board made on one computer shows up on the other, and so do changes and deletes", async () => {
		const { server } = fakeServer();
		const a = computer(server);
		const b = computer(server);
		a.engine.startFor("u");
		b.engine.startFor("u");
		a.save("board", "b1", { title: "Rondo" });
		await a.engine.sync();
		expect((await b.engine.sync()).received).toBe(1);
		expect(b.title("b1")).toBe("Rondo");

		b.save("board", "b1", { title: "Rondo 4v2" });
		await b.engine.sync();
		await a.engine.sync();
		expect(a.title("b1")).toBe("Rondo 4v2");

		a.remove("board", "b1");
		await a.engine.sync();
		await b.engine.sync();
		expect(b.items.has("b1")).toBe(false);
	});

	it("both computers edit the same board: the first one sent wins, the other edit is kept as a copy", async () => {
		const { server } = fakeServer();
		const a = computer(server);
		const b = computer(server);
		a.engine.startFor("u");
		b.engine.startFor("u");
		a.save("session", "s1", { title: "Pressing" });
		await a.engine.sync();
		await b.engine.sync();

		a.save("session", "s1", { title: "Pressing (laptop)" });
		b.save("session", "s1", { title: "Pressing (desktop)" });
		await a.engine.sync();
		const r = await b.engine.sync();
		expect(r.copies).toBe(1);
		expect(b.title("s1")).toBe("Pressing (laptop)");
		const copy = [...b.items.values()].find((x) => x.data.title?.endsWith("(conflict copy)"));
		expect(copy?.data.title).toBe("Pressing (desktop) (conflict copy)");

		// The copy reaches the first computer too: nothing lost anywhere.
		await a.engine.sync();
		expect([...a.items.values()].some((x) => x.data.title === "Pressing (desktop) (conflict copy)")).toBe(true);
	});

	it("the same edit on both computers is not a conflict", async () => {
		const { server } = fakeServer();
		const a = computer(server);
		const b = computer(server);
		a.items.set("b1", { kind: "board", data: { title: "Example" } });
		b.items.set("b1", { kind: "board", data: { title: "Example" } });
		a.engine.startFor("u");
		b.engine.startFor("u");
		await a.engine.sync();
		const r = await b.engine.sync();
		expect(r.copies).toBe(0);
		expect(b.items.size).toBe(1);
	});

	it("calendar items and the library index: the last change sent wins", async () => {
		const { server, rows } = fakeServer();
		const a = computer(server);
		const b = computer(server);
		a.engine.startFor("u");
		b.engine.startFor("u");
		a.save("calendar_item", "e1", { title: "Practice", time: "18:00" });
		await a.engine.sync();
		await b.engine.sync();
		a.save("calendar_item", "e1", { title: "Practice", time: "18:30" });
		b.save("calendar_item", "e1", { title: "Practice", time: "19:00" });
		await a.engine.sync();
		const r = await b.engine.sync();
		expect(r.copies).toBe(0);
		expect((rows.get("e1")?.data as { time: string }).time).toBe("19:00");
		await a.engine.sync();
		expect(a.items.get("e1")?.data.time).toBe("19:00");
	});

	it("an edit here brings back something deleted elsewhere; a delete here gives way to an edit elsewhere", async () => {
		const { server } = fakeServer();
		const a = computer(server);
		const b = computer(server);
		a.engine.startFor("u");
		b.engine.startFor("u");
		a.save("plan", "p1", { title: "Autumn" });
		a.save("plan", "p2", { title: "Spring" });
		await a.engine.sync();
		await b.engine.sync();

		a.remove("plan", "p1");
		b.save("plan", "p1", { title: "Autumn v2" });
		await a.engine.sync();
		await b.engine.sync();
		await a.engine.sync();
		expect(a.title("p1")).toBe("Autumn v2");

		a.save("plan", "p2", { title: "Spring v2" });
		b.remove("plan", "p2");
		await a.engine.sync();
		await b.engine.sync();
		expect(b.title("p2")).toBe("Spring v2");
	});

	it("without a subscription nothing is sent, and it waits to try again", async () => {
		const { server, rows, unsubscribe, subscribe } = fakeServer();
		const a = computer(server);
		a.engine.startFor("u");
		unsubscribe();
		a.save("board", "b1", { title: "Rondo" });
		expect((await a.engine.sync()).status).toBe("no_subscription");
		expect(a.engine.pending()).toBe(1);
		expect(rows.size).toBe(0);
		subscribe();
		expect((await a.engine.sync()).status).toBe("synced");
		expect(rows.size).toBe(1);
	});

	it("signing in as someone else starts over; the same person again doesn't", async () => {
		const { server } = fakeServer();
		const a = computer(server);
		a.items.set("b1", { kind: "board", data: { title: "Rondo" } });
		a.engine.startFor("u1");
		await a.engine.sync();
		a.engine.startFor("u1");
		expect(a.engine.pending()).toBe(0);
		a.engine.startFor("u2");
		expect(a.engine.pending()).toBe(1);
	});

	it("only one sync runs at a time", async () => {
		const { server } = fakeServer();
		const a = computer(server);
		a.engine.startFor("u");
		a.save("board", "b1", { title: "Rondo" });
		const [x, y] = await Promise.all([a.engine.sync(), a.engine.sync()]);
		expect(x).toBe(y);
	});

	it("sends a big library in a few requests, with the same rules", async () => {
		const { server, rows } = fakeServer();
		let requests = 0;
		const batched: SyncServer = {
			...server,
			async pushMany(items) {
				requests++;
				const out: PushResult[] = [];
				for (const i of items) out.push(await server.push(i.id, i.kind, i.data, i.deleted, i.baseVersion));
				return out;
			},
		};
		const a = computer(batched);
		for (let i = 0; i < 120; i++) a.items.set(`b${i}`, { kind: "board", data: { title: `Board ${i}` } });
		a.engine.startFor("u");
		const r = await a.engine.sync();
		expect(r.sent).toBe(120);
		expect(requests).toBe(Math.ceil(120 / BATCH));
		expect(rows.size).toBe(120);
	});
});
