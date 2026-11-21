/**
 * Runs sync for the signed-in account: right after signing in, a few seconds
 * after each change, every few minutes, and when the window comes back into
 * focus. The status is shown in Settings › Account.
 */
import { useSyncExternalStore } from "react";
import { cloudClient } from "./account";
import { createSyncEngine, KeyValue, LocalLibrary, OutboxEntry, PushResult, SyncEngine, SyncServer } from "./syncEngine";

export interface SyncStatus {
	state: "off" | "syncing" | "synced" | "offline" | "no_subscription" | "error";
	/** When the last sync finished. */
	at?: number;
	/** Items kept as "(conflict copy)" in the last sync. */
	copies?: number;
}

const AFTER_CHANGE_MS = 5000;
const EVERY_MS = 5 * 60 * 1000;
const FOCUS_GAP_MS = 60 * 1000;

let status: SyncStatus = { state: "off" };
const listeners = new Set<() => void>();
function setStatus(next: SyncStatus) {
	status = next;
	for (const l of listeners) l();
}

export function useSyncStatus(): SyncStatus {
	return useSyncExternalStore(
		(l) => {
			listeners.add(l);
			return () => listeners.delete(l);
		},
		() => status,
	);
}

const storage: KeyValue = {
	get: (k) => {
		try {
			return localStorage.getItem(k);
		} catch {
			return null;
		}
	},
	set: (k, v) => {
		try {
			localStorage.setItem(k, v);
		} catch {
			/* full or blocked: the outbox is rebuilt on the next first sync */
		}
	},
	remove: (k) => {
		try {
			localStorage.removeItem(k);
		} catch {
			/* ignore */
		}
	},
};

let noBatch = false;

/** Lineup Cloud's push_item, push_items and pull_changes. */
const supabaseServer: SyncServer = {
	async push(id, kind, data, deleted, baseVersion) {
		const client = await cloudClient();
		const { data: result, error } = await client.rpc("push_item", {
			p_id: id,
			p_kind: kind,
			p_data: data,
			p_deleted: deleted,
			p_base_version: baseVersion,
		});
		if (error) throw error;
		return result as PushResult;
	},
	async pushMany(items) {
		const client = await cloudClient();
		if (!noBatch) {
			const { data, error } = await client.rpc("push_items", {
				p_items: items.map((i) => ({ id: i.id, kind: i.kind, data: i.data, deleted: i.deleted, base_version: i.baseVersion })),
			});
			if (!error) return data as PushResult[];
			// A database without push_items yet (its migration not run): one at a time.
			if ((error as { code?: string }).code !== "PGRST202") throw error;
			noBatch = true;
		}
		const results: PushResult[] = [];
		for (const i of items) results.push(await supabaseServer.push(i.id, i.kind, i.data, i.deleted, i.baseVersion));
		return results;
	},
	async pull(since) {
		const client = await cloudClient();
		const { data, error } = await client.rpc("pull_changes", { p_since: since });
		if (error) throw error;
		return data as { items: never[]; cursor: string };
	},
};

let engine: SyncEngine | null = null;
let timer: number | undefined;
let every: number | undefined;
let lastRun = 0;

function soon(ms = AFTER_CHANGE_MS) {
	window.clearTimeout(timer);
	timer = window.setTimeout(() => void syncNow(), ms);
}

function onFocus() {
	if (Date.now() - lastRun > FOCUS_GAP_MS) soon(500);
}

/** A local change: noted for the next sync, which starts a few seconds later. */
export function recordChange(change: OutboxEntry) {
	if (!engine) return;
	engine.record(change);
	// Without a subscription, it waits for "Sync now" or the next check.
	if (status.state !== "no_subscription") soon();
}

/** Starts syncing this computer's library with the account. */
export function startSync(owner: string, local: LocalLibrary, options: { auto: boolean }) {
	if (!engine) {
		engine = createSyncEngine(supabaseServer, local, storage);
		window.addEventListener("focus", onFocus);
		window.addEventListener("online", onFocus);
		every = window.setInterval(() => void syncNow(), EVERY_MS);
	}
	engine.startFor(owner);
	setStatus({ state: "synced", at: status.at });
	if (options.auto) soon(300);
	else setStatus({ state: "no_subscription" });
}

/** Stops syncing; forget: also drop what this computer knew of the account (signing out). */
export function stopSync(forget: boolean) {
	if (engine && forget) engine.forget();
	engine = null;
	window.clearTimeout(timer);
	window.clearInterval(every);
	window.removeEventListener("focus", onFocus);
	window.removeEventListener("online", onFocus);
	setStatus({ state: "off" });
}

export async function syncNow(): Promise<void> {
	const running = engine;
	if (!running) return;
	lastRun = Date.now();
	setStatus({ ...status, state: "syncing" });
	try {
		const result = await running.sync();
		if (engine !== running) return;
		setStatus(
			result.status === "no_subscription"
				? { state: "no_subscription" }
				: { state: "synced", at: Date.now(), copies: result.copies },
		);
	} catch (error) {
		if (engine !== running) return;
		const e = error as { name?: string; message?: string };
		const offline = typeof navigator !== "undefined" && !navigator.onLine;
		setStatus({
			state: offline || e.name === "TypeError" || e.name === "AuthRetryableFetchError" ? "offline" : "error",
			at: status.at,
		});
		console.warn("Sync didn't finish:", error);
	}
}
