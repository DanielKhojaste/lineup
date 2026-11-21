/**
 * The library store, plus a note of every change for the next sync. Writes
 * still go to the files first; nothing is noted while sync is off.
 */
import { CalendarData, CalendarEntry } from "../model/calendar";
import { LibraryStore } from "../storage/types";
import { INDEX_ID, OutboxEntry, stableJson } from "./syncEngine";

export interface RecordingStore extends LibraryStore {
	/** The store underneath: writes from the server go here, unrecorded. */
	readonly inner: LibraryStore;
	/** Saves the calendar without noting changes (for items from the server). */
	saveCalendarQuietly(calendar: CalendarData): Promise<void>;
}

export function recordingStore(inner: LibraryStore, record: (change: OutboxEntry) => void): RecordingStore {
	// The calendar is one file: compare item by item to note only what changed.
	let known = new Map<string, string>();
	const remember = (entries: CalendarEntry[]) => {
		known = new Map(entries.map((e) => [e.id, stableJson(e)]));
	};

	return {
		inner,
		get location() {
			return inner.location;
		},
		loadAll: () => inner.loadAll(),
		loadIndex: () => inner.loadIndex(),
		async loadCalendar() {
			const calendar = await inner.loadCalendar();
			remember(calendar.entries);
			return calendar;
		},
		async save(board) {
			await inner.save(board);
			record({ kind: "board", id: board.id, deleted: false });
		},
		async remove(id) {
			await inner.remove(id);
			record({ kind: "board", id, deleted: true });
		},
		async saveSession(session) {
			await inner.saveSession(session);
			record({ kind: "session", id: session.id, deleted: false });
		},
		async removeSession(id) {
			await inner.removeSession(id);
			record({ kind: "session", id, deleted: true });
		},
		async savePlan(plan) {
			await inner.savePlan(plan);
			record({ kind: "plan", id: plan.id, deleted: false });
		},
		async removePlan(id) {
			await inner.removePlan(id);
			record({ kind: "plan", id, deleted: true });
		},
		async saveIndex(index) {
			await inner.saveIndex(index);
			record({ kind: "library_index", id: INDEX_ID, deleted: false });
		},
		async saveCalendar(calendar) {
			await inner.saveCalendar(calendar);
			const before = known;
			remember(calendar.entries);
			for (const e of calendar.entries) {
				if (before.get(e.id) !== known.get(e.id)) record({ kind: "calendar_item", id: e.id, deleted: false });
			}
			for (const id of before.keys()) {
				if (!known.has(id)) record({ kind: "calendar_item", id, deleted: true });
			}
		},
		async saveCalendarQuietly(calendar) {
			await inner.saveCalendar(calendar);
			remember(calendar.entries);
		},
	};
}
