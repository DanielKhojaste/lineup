import {
	createContext,
	ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { createBoard, newId } from "../model/board";
import { parseBoard } from "../model/file";
import { CalendarEntry, Season, sortEntries } from "../model/calendar";
import { createPlan, Plan } from "../model/plan";
import { createSession, Session } from "../model/session";
import { Sport } from "../model/sports";
import { Board, PitchSettings } from "../model/types";
import { getStore } from "../storage";
import { getPreferences } from "./preferences";
import { LibraryIndex, LibraryStore } from "../storage/types";
import { logger } from "../utils/log";
import { useAccount } from "../cloud/account";
import { recordChange, startSync, stopSync } from "../cloud/sync";
import { INDEX_ID, ItemKind, LocalLibrary } from "../cloud/syncEngine";
import { recordingStore, RecordingStore } from "../cloud/syncStore";
import { parseCalendar } from "../model/calendar";
import { parsePlan } from "../model/plan";
import { parseSession } from "../model/session";
import { cleanIndex } from "../storage/types";

const log = logger("library");

export type LibraryStatus = "loading" | "ready" | "error";

interface LibraryContextValue {
	status: LibraryStatus;
	error: string | null;
	/** Files that couldn't be read when the library loaded. */
	problems: string[];
	location: string;
	boards: Board[];
	folders: string[];
	getBoard: (id: string) => Board | undefined;
	createBoard: (folder?: string, pitch?: PitchSettings) => Promise<Board>;
	saveBoard: (board: Board) => Promise<void>;
	duplicateBoard: (id: string) => Promise<Board | undefined>;
	deleteBoard: (id: string) => Promise<void>;
	/** Put a board in these folders (none, one or several). */
	setBoardFolders: (id: string, folders: string[]) => Promise<void>;
	addBoards: (boards: Board[]) => Promise<Board[]>;
	sessions: Session[];
	/** Session topics the coach made up (kept in library.json). */
	topics: string[];
	addTopics: (topics: string[]) => Promise<void>;
	/** The coach's teams (kept in library.json), offered wherever a team is asked for. */
	teams: string[];
	/** Remember teams (new names are added; ones already saved are left alone). */
	addTeams: (teams: string[]) => Promise<void>;
	removeTeam: (team: string) => Promise<void>;
	/** Folders' colors, by name (none: the theme's). */
	folderColors: Record<string, string>;
	setFolderColor: (folder: string, color: string) => Promise<void>;
	/** The sports each team plays. */
	teamSports: Record<string, Sport[]>;
	/** Remember that this team plays this sport. */
	addTeamSport: (team: string, sport: Sport) => Promise<void>;
	getSession: (id: string) => Session | undefined;
	createSession: (folder: string, sport: Sport) => Promise<Session>;
	saveSession: (session: Session) => Promise<void>;
	duplicateSession: (id: string) => Promise<Session | undefined>;
	deleteSession: (id: string) => Promise<void>;
	/** Put a session in these folders (none, one or several). */
	setSessionFolders: (id: string, folders: string[]) => Promise<void>;
	/**
	 * Add imported sessions. `boardIds` maps a drill's id in the file to the id
	 * it got in this library (for drills imported with it that needed a new id).
	 */
	addSessions: (
		sessions: Session[],
		boardIds?: Map<string, string>,
	) => Promise<Session[]>;
	plans: Plan[];
	getPlan: (id: string) => Plan | undefined;
	createPlan: (folder?: string) => Promise<Plan>;
	savePlan: (plan: Plan) => Promise<void>;
	duplicatePlan: (id: string) => Promise<Plan | undefined>;
	deletePlan: (id: string) => Promise<void>;
	/** Put a plan in these folders (none, one or several). */
	setPlanFolders: (id: string, folders: string[]) => Promise<void>;
	/** Plans from shared files; sessionIds: sessions that got a new id here. */
	addPlans: (plans: Plan[], sessionIds?: Map<string, string>) => Promise<Plan[]>;
	/** Sessions on dates, in date order. */
	calendar: CalendarEntry[];
	/** Seasons and their phases, drawn as the timeline above the calendar. */
	seasons: Season[];
	saveSeasons: (seasons: Season[]) => Promise<void>;
	addEntries: (entries: CalendarEntry[]) => Promise<void>;
	updateEntry: (id: string, patch: Partial<CalendarEntry>) => Promise<void>;
	removeEntries: (ids: string[]) => Promise<void>;
	createFolder: (name: string) => Promise<void>;
	renameFolder: (from: string, to: string) => Promise<void>;
	deleteFolder: (name: string) => Promise<void>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

/** The single board kept by v0.3–v0.4 before files existed. Moved into the library once. */
const LEGACY_DRAFT_KEY = "lineup.draft";

function takeLegacyDraft(): Board | null {
	try {
		const raw = localStorage.getItem(LEGACY_DRAFT_KEY);
		if (!raw) return null;
		localStorage.removeItem(LEGACY_DRAFT_KEY);
		const board = parseBoard(raw);
		return board.nodes.length || board.drawings.length ? board : null;
	} catch {
		return null;
	}
}

const byUpdated = (
	a: { meta: { updatedAt: string } },
	b: { meta: { updatedAt: string } },
) =>
	b.meta.updatedAt.localeCompare(a.meta.updatedAt);

export function LibraryProvider({ children }: { children: ReactNode }) {
	const [status, setStatus] = useState<LibraryStatus>("loading");
	const [error, setError] = useState<string | null>(null);
	const [problems, setProblems] = useState<string[]>([]);
	const [location, setLocation] = useState("");
	const [boards, setBoards] = useState<Board[]>([]);
	const [sessions, setSessions] = useState<Session[]>([]);
	const sessionsRef = useRef<Session[]>([]);
	sessionsRef.current = sessions;
	const [plans, setPlans] = useState<Plan[]>([]);
	const plansRef = useRef<Plan[]>([]);
	plansRef.current = plans;
	const [calendar, setCalendar] = useState<CalendarEntry[]>([]);
	const calendarRef = useRef<CalendarEntry[]>([]);
	const [seasons, setSeasons] = useState<Season[]>([]);
	const seasonsRef = useRef<Season[]>([]);
	const [folders, setFolders] = useState<string[]>([]);
	const storeRef = useRef<RecordingStore | null>(null);
	const boardsRef = useRef<Board[]>([]);
	boardsRef.current = boards;

	useEffect(() => {
		let canceled = false;
		(async () => {
			try {
				const store = recordingStore(await getStore(), recordChange);
				storeRef.current = store;
				const [{ boards: loaded, sessions, plans, problems }, index, cal] =
					await Promise.all([
						store.loadAll(),
						store.loadIndex(),
						store.loadCalendar(),
					]);
				const draft = takeLegacyDraft();
				if (draft && !loaded.some((b) => b.id === draft.id)) {
					await store.save(draft);
					loaded.push(draft);
				}
				if (canceled) return;
				setLocation(store.location);
				setBoards(loaded.sort(byUpdated));
				setSessions(sessions.sort(byUpdated));
				setPlans(plans.sort(byUpdated));
				calendarRef.current = sortEntries(cal.entries);
				setCalendar(calendarRef.current);
				seasonsRef.current = cal.seasons ?? [];
				setSeasons(seasonsRef.current);
				setFolders(index.folders);
				indexRef.current = index;
				setTopics(index.topics);
				// Before teams were saved: start the list from the teams already used.
				if (!index.teams) {
					const used = [
						...sessions.map((x) => x.header.team),
						...plans.map((x) => x.team),
						...cal.entries.map((x) => x.team),
					]
						.map((t) => t.trim())
						.filter(Boolean);
					const seen = new Map<string, string>();
					for (const t of used) if (!seen.has(t.toLowerCase())) seen.set(t.toLowerCase(), t);
					indexRef.current = { ...index, teams: [...seen.values()].sort((a, b) => a.localeCompare(b)) };
					await store.saveIndex(indexRef.current);
				}
				setTeams(indexRef.current.teams ?? []);
				setTeamSports(indexRef.current.teamSports ?? {});
				setFolderColors(indexRef.current.folderColors ?? {});
				setProblems(problems);
				setStatus("ready");
				log.info(`Loaded ${loaded.length} boards and ${sessions.length} sessions from ${store.location}`);
				for (const problem of problems) log.warn("Couldn't read:", problem);
			} catch (e) {
				if (canceled) return;
				log.error("The library didn't load", e);
				setError((e as Error).message || String(e));
				setStatus("error");
			}
		})();
		return () => {
			canceled = true;
		};
	}, []);

	const store = () => {
		if (!storeRef.current) throw new Error("The library isn't ready yet.");
		return storeRef.current;
	};

	const [topics, setTopics] = useState<string[]>([]);
	const indexRef = useRef<LibraryIndex>({ version: 1, folders: [], topics: [] });

	const writeIndex = useCallback(async (next: string[]) => {
		setFolders(next);
		indexRef.current = { ...indexRef.current, folders: next };
		await store().saveIndex(indexRef.current);
	}, []);

	/** Remember topics the coach made up, so they're suggested in every session. */
	const [teams, setTeams] = useState<string[]>([]);
	const addTeams = useCallback(async (added: string[]) => {
		const current = indexRef.current.teams ?? [];
		const known = new Set(current.map((t) => t.toLowerCase()));
		const fresh = [...new Set(added.map((t) => t.trim()).filter((t) => t && !known.has(t.toLowerCase())))];
		if (!fresh.length) return;
		indexRef.current = { ...indexRef.current, teams: [...current, ...fresh] };
		setTeams(indexRef.current.teams!);
		await store().saveIndex(indexRef.current);
	}, []);
	const [folderColors, setFolderColors] = useState<Record<string, string>>({});
	/** A folder's color ("" takes it off); renaming moves it, deleting drops it. */
	const writeFolderColors = useCallback(async (next: Record<string, string>) => {
		indexRef.current = { ...indexRef.current, folderColors: next };
		setFolderColors(next);
		await store().saveIndex(indexRef.current);
	}, []);
	const [teamSports, setTeamSports] = useState<Record<string, Sport[]>>({});
	const addTeamSport = useCallback(async (team: string, sport: Sport) => {
		const all = indexRef.current.teamSports ?? {};
		const now = all[team] ?? [];
		if (now.includes(sport)) return;
		indexRef.current = { ...indexRef.current, teamSports: { ...all, [team]: [...now, sport] } };
		setTeamSports(indexRef.current.teamSports!);
		await store().saveIndex(indexRef.current);
	}, []);
	const removeTeam = useCallback(async (team: string) => {
		indexRef.current = {
			...indexRef.current,
			teams: (indexRef.current.teams ?? []).filter((t) => t !== team),
		};
		setTeams(indexRef.current.teams!);
		await store().saveIndex(indexRef.current);
	}, []);

	const addTopics = useCallback(async (added: string[]) => {
		const known = new Set(indexRef.current.topics.map((t) => t.toLowerCase()));
		const fresh = added
			.map((t) => t.trim())
			.filter((t) => t && !known.has(t.toLowerCase()));
		if (!fresh.length) return;
		indexRef.current = {
			...indexRef.current,
			topics: [...indexRef.current.topics, ...fresh],
		};
		setTopics(indexRef.current.topics);
		await store().saveIndex(indexRef.current);
	}, []);

	const saveBoard = useCallback(async (board: Board) => {
		const stamped = {
			...board,
			meta: { ...board.meta, updatedAt: new Date().toISOString() },
		};
		setBoards((prev) => [stamped, ...prev.filter((b) => b.id !== board.id)]);
		await store().save(stamped);
	}, []);

	const saveSession = useCallback(async (session: Session) => {
		const stamped = {
			...session,
			meta: { ...session.meta, updatedAt: new Date().toISOString() },
		};
		setSessions((prev) => [
			stamped,
			...prev.filter((s) => s.id !== session.id),
		]);
		await store().saveSession(stamped);
	}, []);

	const savePlan = useCallback(async (plan: Plan) => {
		const stamped = {
			...plan,
			meta: { ...plan.meta, updatedAt: new Date().toISOString() },
		};
		setPlans((prev) => [stamped, ...prev.filter((p) => p.id !== plan.id)]);
		await store().savePlan(stamped);
	}, []);

	/** Replace the calendar's entries and write the calendar file. */
	const writeCalendar = useCallback(async (entries: CalendarEntry[]) => {
		calendarRef.current = sortEntries(entries);
		setCalendar(calendarRef.current);
		await store().saveCalendar({ version: 1, entries: calendarRef.current, seasons: seasonsRef.current });
	}, []);

	// ---------------------------------------------------------------- Sync ----
	// The library as Lineup Cloud sees it: items by kind and id. Items from the
	// server are checked like files from disk, then written without being sent back.
	const applyIndex = (index: LibraryIndex) => {
		indexRef.current = index;
		setFolders(index.folders);
		setTopics(index.topics);
		setTeams(index.teams ?? []);
		setTeamSports(index.teamSports ?? {});
		setFolderColors(index.folderColors ?? {});
	};
	const bridge = useRef<LocalLibrary>({
		all: () => [
			...boardsRef.current.map((x) => ({ kind: "board" as ItemKind, id: x.id })),
			...sessionsRef.current.map((x) => ({ kind: "session" as ItemKind, id: x.id })),
			...plansRef.current.map((x) => ({ kind: "plan" as ItemKind, id: x.id })),
			...calendarRef.current.map((x) => ({ kind: "calendar_item" as ItemKind, id: x.id })),
			{ kind: "library_index" as ItemKind, id: INDEX_ID },
		],
		get: (kind, id) => {
			if (kind === "board") return boardsRef.current.find((x) => x.id === id);
			if (kind === "session") return sessionsRef.current.find((x) => x.id === id);
			if (kind === "plan") return plansRef.current.find((x) => x.id === id);
			if (kind === "calendar_item") return calendarRef.current.find((x) => x.id === id);
			return indexRef.current;
		},
		apply: async (kind, id, data) => {
			const raw = store().inner;
			const text = JSON.stringify(data);
			try {
				if (kind === "board") {
					if (data === null) {
						setBoards((prev) => prev.filter((x) => x.id !== id));
						await raw.remove(id);
					} else {
						const board = { ...parseBoard(text), id };
						setBoards((prev) => [board, ...prev.filter((x) => x.id !== id)].sort(byUpdated));
						await raw.save(board);
					}
				} else if (kind === "session") {
					if (data === null) {
						setSessions((prev) => prev.filter((x) => x.id !== id));
						await raw.removeSession(id);
					} else {
						const session = { ...parseSession(text), id };
						setSessions((prev) => [session, ...prev.filter((x) => x.id !== id)].sort(byUpdated));
						await raw.saveSession(session);
					}
				} else if (kind === "plan") {
					if (data === null) {
						setPlans((prev) => prev.filter((x) => x.id !== id));
						await raw.removePlan(id);
					} else {
						const plan = { ...parsePlan(text), id };
						setPlans((prev) => [plan, ...prev.filter((x) => x.id !== id)].sort(byUpdated));
						await raw.savePlan(plan);
					}
				} else if (kind === "calendar_item") {
					const others = calendarRef.current.filter((x) => x.id !== id);
					const entry =
						data === null ? undefined : parseCalendar(JSON.stringify({ version: 1, entries: [data] })).entries[0];
					calendarRef.current = sortEntries(entry ? [...others, { ...entry, id }] : others);
					setCalendar(calendarRef.current);
					await store().saveCalendarQuietly({ version: 1, entries: calendarRef.current, seasons: seasonsRef.current });
				} else if (kind === "library_index" && data !== null) {
					const index = cleanIndex(data);
					applyIndex(index);
					await raw.saveIndex(index);
				}
			} catch (e) {
				log.warn(`Sync: skipped a ${kind} from the cloud that didn't open`, e);
			}
		},
		keepCopy: async (kind, data) => {
			const raw = store().inner;
			const now = new Date().toISOString();
			const id = newId();
			const copyOf = <T extends { meta: { title: string; createdAt: string; updatedAt: string } }>(x: T): T => ({
				...x,
				id,
				meta: { ...x.meta, title: `${x.meta.title || "Untitled"} (conflict copy)`, createdAt: now, updatedAt: now },
			});
			try {
				const text = JSON.stringify(data);
				if (kind === "board") {
					const board = copyOf(parseBoard(text));
					setBoards((prev) => [board, ...prev]);
					await raw.save(board);
				} else if (kind === "session") {
					const session = copyOf(parseSession(text));
					setSessions((prev) => [session, ...prev]);
					await raw.saveSession(session);
				} else if (kind === "plan") {
					const plan = copyOf(parsePlan(text));
					setPlans((prev) => [plan, ...prev]);
					await raw.savePlan(plan);
				} else return null;
				return { id };
			} catch (e) {
				log.warn("Sync: couldn't keep a conflict copy", e);
				return null;
			}
		},
	});

	const account = useAccount();
	const syncedAs = useRef<string | null>(null);
	useEffect(() => {
		if (status !== "ready") return;
		if (account.status === "signedIn" && account.userId && account.subscription !== undefined) {
			startSync(account.userId, bridge.current, { auto: account.subscription !== null });
			syncedAs.current = account.userId;
		} else if (account.status === "signedOut" && syncedAs.current) {
			// Signed out: this computer stops syncing and forgets the account (files stay).
			stopSync(true);
			syncedAs.current = null;
		}
	}, [status, account.status, account.userId, account.subscription]);

	const value = useMemo<LibraryContextValue>(
		() => ({
			status,
			error,
			problems,
			location,
			boards,
			folders,
			getBoard: (id) => boardsRef.current.find((b) => b.id === id),
			saveBoard,

			createBoard: async (folder = "", pitch) => {
				// New boards use the default sport from Settings unless one is picked.
				const preferences = getPreferences();
				const board = createBoard(
					"Untitled board",
					pitch ?? preferences.defaultPitch,
				);
				board.meta.folders = folder ? [folder] : [];
				// New boards start with the sizes the coach used last.
				board.display.playerScale = preferences.playerScale;
				board.display.equipmentScale = preferences.equipmentScale;
				await saveBoard(board);
				return board;
			},

			duplicateBoard: async (id) => {
				const original = boardsRef.current.find((b) => b.id === id);
				if (!original) return undefined;
				const now = new Date().toISOString();
				const copy: Board = {
					...structuredClone(original),
					id: newId(),
					meta: {
						...original.meta,
						// A copy is the coach's own, even of an imported drill or session.
						imported: undefined,
						title: `${original.meta.title} (copy)`,
						createdAt: now,
						updatedAt: now,
					},
				};
				await saveBoard(copy);
				return copy;
			},

			deleteBoard: async (id) => {
				setBoards((prev) => prev.filter((b) => b.id !== id));
				await store().remove(id);
			},

			setBoardFolders: async (id, folders) => {
				const board = boardsRef.current.find((b) => b.id === id);
				if (board)
					await saveBoard({ ...board, meta: { ...board.meta, folders: unique(folders) } });
			},

			/** Add imported boards. Boards whose id is already in the library get a new id. */
			addBoards: async (incoming) => {
				const ids = new Set(boardsRef.current.map((b) => b.id));
				const added: Board[] = [];
				for (const board of incoming) {
					const copy = ids.has(board.id) ? { ...board, id: newId() } : board;
					ids.add(copy.id);
					await saveBoard(copy);
					added.push(copy);
				}
				const newFolders = [
					...new Set(
						added
							.flatMap((b) => b.meta.folders)
							.filter((f) => !indexRef.current.folders.includes(f)),
					),
				];
				if (newFolders.length)
					await writeIndex([...indexRef.current.folders, ...newFolders]);
				return added;
			},

			sessions,
			topics,
			addTopics,
			teams,
			addTeams,
			removeTeam,
			teamSports,
			addTeamSport,
			folderColors,
			setFolderColor: async (folder, color) => {
				const next = { ...(indexRef.current.folderColors ?? {}) };
				if (color) next[folder] = color;
				else delete next[folder];
				await writeFolderColors(next);
			},
			getSession: (id) => sessionsRef.current.find((s) => s.id === id),
			saveSession,

			createSession: async (folder, sport) => {
				const session = createSession();
				session.header.sport = sport;
				session.meta.folders = folder ? [folder] : [];
				// Only in memory for now: it's written to disk once something is in it.
				sessionsRef.current = [session, ...sessionsRef.current];
				setSessions((prev) => [session, ...prev]);
				return session;
			},

			duplicateSession: async (id) => {
				const original = sessionsRef.current.find((s) => s.id === id);
				if (!original) return undefined;
				const now = new Date().toISOString();
				const copy: Session = {
					...structuredClone(original),
					id: newId(),
					meta: {
						...original.meta,
						// A copy is the coach's own, even of an imported drill or session.
						imported: undefined,
						title: `${original.meta.title} (copy)`,
						createdAt: now,
						updatedAt: now,
					},
				};
				await saveSession(copy);
				return copy;
			},

			/** Delete a session; it also leaves any plans and the dates it was planned on (sessions already run stay in the log). */
			deleteSession: async (id) => {
				setSessions((prev) => prev.filter((s) => s.id !== id));
				await store().removeSession(id);
				for (const plan of plansRef.current) {
					if (!plan.topics.some((t) => t.sessionIds.includes(id))) continue;
					await savePlan({
						...plan,
						topics: plan.topics.map((t) => ({
							...t,
							sessionIds: t.sessionIds.filter((s) => s !== id),
						})),
					});
				}
				// A plain practice of this session goes (unless it ran); games, events and
				// named practices stay, without the session.
				if (calendarRef.current.some((e) => e.sessionId === id))
					await writeCalendar(
						calendarRef.current.flatMap((e) => {
							if (e.sessionId !== id || e.status === "done") return [e];
							if (e.kind === "session" && !e.label.trim()) return [];
							return [{ ...e, sessionId: "" }];
						}),
					);
			},

			addSessions: async (incoming, boardIds) => {
				const ids = new Set(sessionsRef.current.map((s) => s.id));
				const added: Session[] = [];
				for (const session of incoming) {
					const copy: Session = {
						...session,
						id: ids.has(session.id) ? newId() : session.id,
						blocks: session.blocks.map((block) =>
							block.kind === "drill" && boardIds?.has(block.boardId)
								? { ...block, boardId: boardIds.get(block.boardId)! }
								: block,
						),
					};
					ids.add(copy.id);
					await saveSession(copy);
					added.push(copy);
				}
				const newFolders = [
					...new Set(
						added
							.flatMap((s) => s.meta.folders)
							.filter((f) => !indexRef.current.folders.includes(f)),
					),
				];
				if (newFolders.length)
					await writeIndex([...indexRef.current.folders, ...newFolders]);
				return added;
			},

			addPlans: async (incoming, sessionIds) => {
				const ids = new Set(plansRef.current.map((p) => p.id));
				const added: Plan[] = [];
				for (const plan of incoming) {
					const copy: Plan = {
						...plan,
						id: ids.has(plan.id) ? newId() : plan.id,
						topics: plan.topics.map((week) => ({
							...week,
							sessionIds: week.sessionIds.map((id) => sessionIds?.get(id) ?? id),
						})),
					};
					ids.add(copy.id);
					await savePlan(copy);
					added.push(copy);
				}
				const newFolders = [
					...new Set(added.flatMap((p) => p.meta.folders).filter((f) => !indexRef.current.folders.includes(f))),
				];
				if (newFolders.length) await writeIndex([...indexRef.current.folders, ...newFolders]);
				return added;
			},

			setSessionFolders: async (id, folders) => {
				const session = sessionsRef.current.find((s) => s.id === id);
				if (session)
					await saveSession({ ...session, meta: { ...session.meta, folders: unique(folders) } });
			},

			plans,
			getPlan: (id) => plansRef.current.find((p) => p.id === id),
			savePlan,

			createPlan: async (folder = "") => {
				const plan = createPlan();
				plan.meta.folders = folder ? [folder] : [];
				await savePlan(plan);
				return plan;
			},

			duplicatePlan: async (id) => {
				const original = plansRef.current.find((p) => p.id === id);
				if (!original) return undefined;
				const now = new Date().toISOString();
				const copy: Plan = {
					...structuredClone(original),
					id: newId(),
					meta: {
						...original.meta,
						title: `${original.meta.title} (copy)`,
						createdAt: now,
						updatedAt: now,
					},
				};
				await savePlan(copy);
				return copy;
			},

			deletePlan: async (id) => {
				setPlans((prev) => prev.filter((p) => p.id !== id));
				await store().removePlan(id);
			},

			setPlanFolders: async (id, folders) => {
				const plan = plansRef.current.find((p) => p.id === id);
				if (plan) await savePlan({ ...plan, meta: { ...plan.meta, folders: unique(folders) } });
			},

			calendar,
			seasons,
			saveSeasons: async (next) => {
				seasonsRef.current = next;
				setSeasons(next);
				await store().saveCalendar({ version: 1, entries: calendarRef.current, seasons: next });
			},
			addEntries: (entries) =>
				writeCalendar([...calendarRef.current, ...entries]),
			updateEntry: (id, patch) =>
				writeCalendar(
					calendarRef.current.map((e) =>
						e.id === id ? { ...e, ...patch, id: e.id } : e,
					),
				),
			removeEntries: (ids) => {
				const gone = new Set(ids);
				return writeCalendar(calendarRef.current.filter((e) => !gone.has(e.id)));
			},

			createFolder: async (name) => {
				const clean = name.trim();
				if (!clean || folders.includes(clean)) return;
				await writeIndex([...folders, clean]);
			},

			renameFolder: async (from, to) => {
				const clean = to.trim();
				if (!clean || from === clean) return;
				const colors = indexRef.current.folderColors ?? {};
				if (colors[from] && !colors[clean]) {
					const { [from]: color, ...rest } = colors;
					indexRef.current = { ...indexRef.current, folderColors: { ...rest, [clean]: color } };
					setFolderColors(indexRef.current.folderColors!);
				}
				await writeIndex(
					folders
						.map((f) => (f === from ? clean : f))
						.filter((f, i, all) => all.indexOf(f) === i),
				);
				const renamed = (list: string[]) => unique(list.map((f) => (f === from ? clean : f)));
				for (const board of boardsRef.current.filter((b) => b.meta.folders.includes(from)))
					await saveBoard({ ...board, meta: { ...board.meta, folders: renamed(board.meta.folders) } });
				for (const session of sessionsRef.current.filter((s) => s.meta.folders.includes(from)))
					await saveSession({
						...session,
						meta: { ...session.meta, folders: renamed(session.meta.folders) },
					});
				for (const plan of plansRef.current.filter((p) => p.meta.folders.includes(from)))
					await savePlan({ ...plan, meta: { ...plan.meta, folders: renamed(plan.meta.folders) } });
			},

			/** Remove a folder; its boards and sessions stay in the library (and in their other folders). */
			deleteFolder: async (name) => {
				await writeIndex(folders.filter((f) => f !== name));
				if (indexRef.current.folderColors?.[name]) {
					const { [name]: _, ...rest } = indexRef.current.folderColors;
					await writeFolderColors(rest);
				}
				const without = (list: string[]) => list.filter((f) => f !== name);
				for (const board of boardsRef.current.filter((b) => b.meta.folders.includes(name)))
					await saveBoard({ ...board, meta: { ...board.meta, folders: without(board.meta.folders) } });
				for (const session of sessionsRef.current.filter((s) => s.meta.folders.includes(name)))
					await saveSession({
						...session,
						meta: { ...session.meta, folders: without(session.meta.folders) },
					});
				for (const plan of plansRef.current.filter((p) => p.meta.folders.includes(name)))
					await savePlan({ ...plan, meta: { ...plan.meta, folders: without(plan.meta.folders) } });
			},
		}),
		[
			status,
			error,
			problems,
			location,
			boards,
			sessions,
			topics,
			addTopics,
			teams,
			addTeams,
			removeTeam,
			teamSports,
			addTeamSport,
			folderColors,
			writeFolderColors,
			plans,
			calendar,
			seasons,
			folders,
			saveBoard,
			saveSession,
			savePlan,
			writeCalendar,
			writeIndex,
		],
	);

	return (
		<LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
	);
}

export function useLibrary(): LibraryContextValue {
	const context = useContext(LibraryContext);
	if (!context)
		throw new Error("useLibrary must be used inside <LibraryProvider>");
	return context;
}

/** Folders in use: those in the index plus any a board or session mentions (e.g. after an import). */
export function allFolders(
	folders: string[],
	docs: { meta: { folders: string[] } }[],
): string[] {
	const extra = docs.flatMap((b) => b.meta.folders).filter((f) => !folders.includes(f));
	return [...folders, ...new Set(extra)];
}

/** Folder names without blanks or repeats. */
function unique(folders: string[]): string[] {
	return [...new Set(folders.map((f) => f.trim()).filter(Boolean))];
}
