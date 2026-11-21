/**
 * Sync with Lineup Cloud (lineup-cloud/docs/sync-design.md).
 *
 * The local library stays the source of truth on this computer: every save
 * goes to the files first, then into an outbox. A sync sends the outbox
 * (oldest first), then asks the server for everything changed since the last
 * sync and writes it here.
 *
 * Each item carries the server's version number. A change made on an older
 * version than the server's is a conflict:
 * - boards, sessions and plans: the server's copy wins here, and this
 *   computer's edit is kept next to it as "… (conflict copy)" (nothing lost);
 * - calendar items and the library index: this computer's change wins.
 *
 * Nothing here talks to the network or the files directly: the server and the
 * local library are passed in, so the rules can be tested on their own.
 */

export type ItemKind = "board" | "session" | "plan" | "calendar_item" | "library_index";

export interface ServerItem {
	id: string;
	kind: ItemKind;
	data: unknown;
	deleted: boolean;
	version: number;
	updated_at: string;
}

export type PushResult =
	| { status: "ok"; version: number }
	| { status: "conflict"; item: ServerItem }
	| { status: "no_subscription" };

export interface SyncServer {
	push(id: string, kind: ItemKind, data: unknown, deleted: boolean, baseVersion: number | null): Promise<PushResult>;
	pull(since: string | null): Promise<{ items: ServerItem[]; cursor: string }>;
}

/** What sync needs from the local library. */
export interface LocalLibrary {
	/** Everything there is now, for the first sync on this computer. */
	all(): { kind: ItemKind; id: string }[];
	/** An item as it is now, or undefined when it's gone. */
	get(kind: ItemKind, id: string): unknown | undefined;
	/** Writes an item from the server (null: deleted), without sending it back. */
	apply(kind: ItemKind, id: string, data: unknown | null): Promise<void>;
	/** Keeps this computer's edit as a new item next to the server's (boards, sessions, plans). */
	keepCopy(kind: ItemKind, data: unknown): Promise<{ id: string } | null>;
}

export interface KeyValue {
	get(key: string): string | null;
	set(key: string, value: string): void;
	remove(key: string): void;
}

export interface OutboxEntry {
	kind: ItemKind;
	id: string;
	deleted: boolean;
}

/** The fixed id of the library index (one per account). */
export const INDEX_ID = "00000000-0000-4000-8000-000000000001";

const KEYS = {
	outbox: "lineup.cloud.outbox",
	versions: "lineup.cloud.versions",
	cursor: "lineup.cloud.cursor",
	owner: "lineup.cloud.owner",
};

const LAST_WRITE_WINS: ItemKind[] = ["calendar_item", "library_index"];

/** JSON with keys in order, to tell whether two items are really different. */
export function stableJson(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
	if (value && typeof value === "object") {
		const o = value as Record<string, unknown>;
		return `{${Object.keys(o)
			.filter((k) => o[k] !== undefined)
			.sort()
			.map((k) => `${JSON.stringify(k)}:${stableJson(o[k])}`)
			.join(",")}}`;
	}
	return JSON.stringify(value ?? null);
}

export interface SyncResult {
	status: "synced" | "no_subscription";
	sent: number;
	received: number;
	copies: number;
}

export function createSyncEngine(server: SyncServer, local: LocalLibrary, kv: KeyValue) {
	const read = <T>(key: string, fallback: T): T => {
		try {
			const raw = kv.get(key);
			return raw ? (JSON.parse(raw) as T) : fallback;
		} catch {
			return fallback;
		}
	};
	let outbox: OutboxEntry[] = read(KEYS.outbox, []);
	let versions: Record<string, number> = read(KEYS.versions, {});
	const saveOutbox = () => kv.set(KEYS.outbox, JSON.stringify(outbox));
	const saveVersions = () => kv.set(KEYS.versions, JSON.stringify(versions));
	let running: Promise<SyncResult> | null = null;

	/** Remembers a local change to send (the latest change to an item replaces earlier ones). */
	function record(change: OutboxEntry) {
		outbox = [...outbox.filter((e) => e.id !== change.id), change];
		saveOutbox();
	}

	/** For a new account on this computer: start over and send everything. */
	function startFor(owner: string) {
		if (kv.get(KEYS.owner) === owner) return;
		forget();
		kv.set(KEYS.owner, owner);
		outbox = local.all().map((x) => ({ ...x, deleted: false }));
		saveOutbox();
	}

	/** Signing out: this computer no longer syncs (local files stay). */
	function forget() {
		outbox = [];
		versions = {};
		for (const key of Object.values(KEYS)) kv.remove(key);
	}

	async function sendOne(entry: OutboxEntry): Promise<"sent" | "copied" | "no_subscription"> {
		const data = entry.deleted ? null : local.get(entry.kind, entry.id);
		const deleted = entry.deleted || data === undefined;
		const base = versions[entry.id] ?? null;
		const result = await server.push(entry.id, entry.kind, deleted ? null : data, deleted, base);
		if (result.status === "no_subscription") return "no_subscription";
		if (result.status === "ok") {
			versions[entry.id] = result.version;
			return "sent";
		}
		// Changed elsewhere since this computer last saw it.
		const theirs = result.item;
		const same = !theirs.deleted && !deleted && stableJson(theirs.data) === stableJson(data);
		if (same || (theirs.deleted && deleted)) {
			versions[entry.id] = theirs.version;
			return "sent";
		}
		if (LAST_WRITE_WINS.includes(entry.kind) || theirs.deleted) {
			// This computer's change wins (or brings back what was deleted elsewhere).
			const again = await server.push(entry.id, entry.kind, deleted ? null : data, deleted, theirs.version);
			if (again.status === "ok") versions[entry.id] = again.version;
			if (again.status === "no_subscription") return "no_subscription";
			return "sent";
		}
		// A board, session or plan: theirs wins here; an edit made here is kept as a copy.
		await local.apply(entry.kind, entry.id, theirs.data);
		versions[entry.id] = theirs.version;
		if (deleted) return "sent";
		const copy = await local.keepCopy(entry.kind, data);
		if (copy) {
			const sent = await server.push(copy.id, entry.kind, local.get(entry.kind, copy.id), false, null);
			if (sent.status === "ok") versions[copy.id] = sent.version;
		}
		return "copied";
	}

	async function run(): Promise<SyncResult> {
		let sent = 0;
		let copies = 0;
		// 1. Send this computer's changes, oldest first.
		while (outbox.length > 0) {
			const entry = outbox[0];
			const outcome = await sendOne(entry);
			if (outcome === "no_subscription") {
				saveVersions();
				return { status: "no_subscription", sent, received: 0, copies };
			}
			if (outcome === "copied") copies++;
			sent++;
			outbox = outbox.filter((e) => e !== entry);
			saveOutbox();
			saveVersions();
		}
		// 2. Bring in what changed elsewhere.
		const since = kv.get(KEYS.cursor);
		const { items, cursor } = await server.pull(since);
		let received = 0;
		for (const item of items) {
			if ((versions[item.id] ?? 0) >= item.version) continue;
			// Changed here meanwhile: the next sync sends it and sorts out the conflict.
			if (outbox.some((e) => e.id === item.id)) continue;
			await local.apply(item.kind, item.id, item.deleted ? null : item.data);
			versions[item.id] = item.version;
			received++;
		}
		saveVersions();
		kv.set(KEYS.cursor, cursor);
		return { status: "synced", sent, received, copies };
	}

	return {
		record,
		startFor,
		forget,
		pending: () => outbox.length,
		/** One sync at a time; a second call waits for the one running. */
		sync(): Promise<SyncResult> {
			running ??= run().finally(() => {
				running = null;
			});
			return running;
		},
	};
}

export type SyncEngine = ReturnType<typeof createSyncEngine>;
