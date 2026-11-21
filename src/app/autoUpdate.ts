/**
 * Updates for the desktop app: on launch, ask GitHub's latest release whether
 * there's a newer, signed version (src-tauri/tauri.conf.json › plugins ›
 * updater). Nothing is downloaded until the coach says so.
 *
 * Development builds and the browser never check.
 */
import { useSyncExternalStore } from "react";
import { isTauri } from "../storage";

export type UpdateState =
	| { status: "idle" }
	| { status: "available"; version: string; notes: string }
	| { status: "downloading"; version: string; percent: number | null }
	| { status: "failed"; version: string; message: string };

type Pending = { downloadAndInstall: (onEvent: (e: DownloadEvent) => void) => Promise<void> };
type DownloadEvent =
	| { event: "Started"; data: { contentLength?: number } }
	| { event: "Progress"; data: { chunkLength: number } }
	| { event: "Finished" };

let state: UpdateState = { status: "idle" };
let pending: Pending | null = null;
let dismissed = false;
const listeners = new Set<() => void>();

function set(next: UpdateState) {
	state = next;
	for (const l of listeners) l();
}

export function useUpdate(): UpdateState {
	return useSyncExternalStore(
		(l) => {
			listeners.add(l);
			return () => listeners.delete(l);
		},
		() => (dismissed ? { status: "idle" } : state),
	);
}

/** Looks for an update once; a failed check (offline, no release yet) is silent. */
export async function checkForUpdate(): Promise<void> {
	if (!isTauri() || import.meta.env.DEV) return;
	try {
		const { check } = await import("@tauri-apps/plugin-updater");
		const update = await check();
		if (!update) return;
		pending = update as unknown as Pending;
		set({ status: "available", version: update.version, notes: update.body ?? "" });
	} catch (error) {
		console.info("Update check skipped:", error);
	}
}

/** Downloads, installs and restarts. */
export async function installUpdate(): Promise<void> {
	if (!pending || state.status === "idle") return;
	const version = state.version;
	let total = 0;
	let done = 0;
	set({ status: "downloading", version, percent: null });
	try {
		await pending.downloadAndInstall((e) => {
			if (e.event === "Started") total = e.data.contentLength ?? 0;
			if (e.event === "Progress") {
				done += e.data.chunkLength;
				set({ status: "downloading", version, percent: total ? Math.min(100, Math.round((done / total) * 100)) : null });
			}
		});
		const { relaunch } = await import("@tauri-apps/plugin-process");
		await relaunch();
	} catch (error) {
		set({ status: "failed", version, message: String((error as Error)?.message ?? error) });
	}
}

/** "Later": hide it until the next launch. */
export function dismissUpdate() {
	dismissed = true;
	for (const l of listeners) l();
}

/** For tests. */
export function setUpdateStateForTests(next: UpdateState, install?: Pending) {
	dismissed = false;
	pending = install ?? null;
	set(next);
}
