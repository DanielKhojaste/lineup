import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { isThemeFile } from "../components/shell/ThemeDrop";
import { SportIcon } from "../components/SportIcon";
import { useNavigate } from "react-router-dom";
import BoardPreview from "../components/board/BoardPreview";
import { Icon } from "../components/Icon";
import SettingsDialog from "../components/shell/SettingsDialog";
import { ConfirmDialog, Modal, PromptDialog } from "../components/ui/Dialog";
import { ContextMenuEntry, isTextField, useContextMenu } from "../components/ui/ContextMenu";
import { boardToPng } from "../export/png";
import { SURFACES } from "../components/board/Pitch";
import NewBoardDialog from "../components/library/NewBoardDialog";
import CardMenuButton from "../components/library/CardMenuButton";
import SessionCard from "../components/library/SessionCard";
import { CardCheck, CardSelection } from "../components/library/CardSelection";
import SportPickerDialog from "../components/library/SportPickerDialog";
import ImportDuplicatesDialog, { Duplicate, DuplicateChoice } from "../components/library/ImportDuplicatesDialog";
import { getPreferences } from "../state/preferences";
import { TEXT_LIMITS, truncate } from "../utils/text";
import { BOARD_TYPE_LABELS } from "../model/board";
import { Session, sessionTitle } from "../model/session";
import { drillsOf, namesake, sameBoardContent, sameDrill } from "../model/sessionFile";
import { contentsOf, sameSession } from "../model/planFile";
import { isSport, pitchLabel, Sport, SPORT_INFO, SPORTS } from "../model/sports";
import { activeSport, SportChips } from "../components/ui/PickerFilters";
import ColorSwatches from "../components/calendar/ColorSwatches";
import { Board, PitchSettings } from "../model/types";
import { allFolders, useLibrary } from "../state/LibraryContext";
import {
	exportBoardFile,
	exportManyToFolder,
	exportPng,
	exportSessionDocument,
	pickLibraryFiles,
	exportPlanDocument,
	droppedLibraryFiles,
} from "../storage/files";
import { useSessionExport } from "../export/useSessionExport";
import { relativeTime } from "../utils/time";
import { logger } from "../utils/log";
import { eventTitle, longDay, nextSession, shortDay, toISODate } from "../model/calendar";
import { Plan } from "../model/plan";
import PlanCard from "../components/library/PlanCard";

const log = logger("library");

/** Which boards the main area shows: everything, the boards outside folders, or one folder. */
type View =
	| { kind: "everything" }
	| { kind: "all" }
	| { kind: "sessions" }
	| { kind: "plans" }
	| { kind: "unfiled" }
	| { kind: "created" }
	| { kind: "imported" }
	| { kind: "folder"; name: string }
	| { kind: "sport"; sport: Sport };

/**
 * Whether a board or session belongs in a sidebar view. "Created" is what the
 * coach made, "Imported" what came from files; "Not in a folder" leaves
 * imported things out so they don't clutter it.
 */
function docInView(
	meta: { folders: string[]; imported?: boolean },
	sport: Sport,
	view: View,
): boolean {
	switch (view.kind) {
		case "everything":
		case "all":
		case "sessions":
		case "plans":
			return true;
		case "unfiled":
			return !meta.folders.length && !meta.imported;
		case "created":
			return !meta.imported;
		case "imported":
			return !!meta.imported;
		case "sport":
			return sport === view.sport;
		case "folder":
			return meta.folders.includes(view.name);
	}
}

/** How long a message that isn't about a problem stays up. */
const NOTICE_SECONDS = 7;

const boardInView = (b: Board, view: View) =>
	view.kind !== "sessions" && view.kind !== "plans" && docInView(b.meta, b.pitch.sport, view);
const sessionInView = (s: Session, view: View) =>
	view.kind !== "plans" &&
	docInView(s.meta, s.header.sport, view);
type Sort = "updated" | "title";

function matches(board: Board, query: string): boolean {
	if (!query) return true;
	const q = query.toLowerCase();
	const { meta, notes } = board;
	return [
		meta.title,
		...meta.folders,
		...meta.tags,
		notes.category,
		notes.ageGroup,
		notes.description,
		...notes.coachingPoints,
	]
		.join(" ")
		.toLowerCase()
		.includes(q);
}

function sessionMatches(session: Session, query: string): boolean {
	if (!query) return true;
	const { meta, header } = session;
	return [
		meta.title,
		...meta.folders,
		...meta.tags,
		header.team,
		header.description,
		...header.topics,
	]
		.join(" ")
		.toLowerCase()
		.includes(query.toLowerCase());
}

function BoardCard({
	board,
	onOpen,
	menu,
	selection,
}: {
	board: Board;
	onOpen: () => void;
	/** The card's menu: the same from right-clicking and from its ⋯ button. */
	menu: () => ContextMenuEntry[];
	selection: CardSelection;
}) {
	const details = [
		BOARD_TYPE_LABELS[board.meta.type].one,
		pitchLabel(board.pitch),
		folderLabel(board.meta.folders),
		board.notes.duration,
		board.steps.length > 0 &&
			`${board.steps.length + 1} steps`,
		`Edited ${relativeTime(board.meta.updatedAt)}`,
	].filter(Boolean);
	const { openMenu } = useContextMenu();
	return (
		<article
			data-card={`b:${board.id}`}
			className={`board-card${selection.selected ? " is-selected" : ""}`}
			onContextMenu={(e) => openMenu(e, menu())}
		>
			<button
				type="button"
				className="board-card__open"
				onClick={(e) => (selection.handles(e) ? selection.toggle() : onOpen())}
				aria-pressed={selection.selecting ? selection.selected : undefined}
				title={board.meta.title}
			>
				{selection.selecting && <CardCheck checked={selection.selected} />}
				<BoardPreview board={board} className="board-card__preview" decorative />
				<span className="board-card__title">{board.meta.title}</span>
				<span className="board-card__meta">{details.join(" · ")}</span>
			</button>
			<CardMenuButton title={board.meta.title} menu={menu} />
		</article>
	);
}

/** One folder's name, or the first and how many more ("Drills +1"). */
export function folderLabel(folders: string[]): string {
	return folders.length > 1 ? `${folders[0]} +${folders.length - 1}` : (folders[0] ?? "");
}

const VIEW_KEY = "lineup.libraryView";

/** The view (All, Boards, Sessions, a folder…) and sort picked last time Lineup was open. */
function savedView(): { view: View; sort: Sort } {
	try {
		const raw = JSON.parse(localStorage.getItem(VIEW_KEY) ?? "{}");
		const v = raw?.view;
		const simple = ["all", "sessions", "plans", "unfiled", "created", "imported"];
		const view: View =
			v && simple.includes(v.kind)
				? { kind: v.kind }
				: v?.kind === "folder" && typeof v.name === "string"
					? { kind: "folder", name: v.name }
					: v?.kind === "sport" && isSport(v.sport)
						? { kind: "sport", sport: v.sport }
						: // "All" (boards and sessions together) was taken out for now: Boards instead.
							{ kind: "all" };
		return { view, sort: raw?.sort === "title" ? "title" : "updated" };
	} catch {
		return { view: { kind: "all" }, sort: "updated" };
	}
}

/**
 * What the library was showing (view, filters, search, sort), so coming back
 * from a board or session shows the same thing. The view and sort are also
 * kept for next time Lineup opens.
 */
const remembered: {
	view: View;
	type: "all" | "boards" | "sessions";
	sport: Sport | "all";
	query: string;
	sort: Sort;
} = { ...savedView(), type: "all", sport: "all", query: "" };

export default function Library() {
	const library = useLibrary();
	const navigate = useNavigate();
	const { openMenu } = useContextMenu();
	const sessionExport = useSessionExport();
	const [view, setViewState] = useState<View>(remembered.view);
	// Filter chips in folders and sports: everything, just boards or just sessions.
	const [type, setType] = useState<"all" | "boards" | "sessions">(remembered.type);
	// Boards, Sessions and Plans have a sport filter (kept when moving between them).
	const [sport, setSport] = useState<Sport | "all">(remembered.sport);
	const sportFiltered = view.kind === "all" || view.kind === "sessions" || view.kind === "plans";
	// The sport of everything on this page, for the sport chips.
	const pageSports: Sport[] =
		view.kind === "all"
			? library.boards.map((b) => b.pitch.sport)
			: view.kind === "sessions"
				? library.sessions.map((x) => x.header.sport)
				: view.kind === "plans"
					? library.plans.flatMap((p) => (p.sport ? [p.sport] : []))
					: [];

	// A sport this page has nothing of has no chip, so it can't stay picked: show everything.
	const shownSport = activeSport(sport, pageSports);
	const sportOk = (s: Sport | "") => !sportFiltered || shownSport === "all" || s === shownSport;
	/** Each view starts with every type showing. */
	const setView = (next: View) => {
		setViewState(next);
		setType("all");
		stopSelecting();
	};
	const [query, setQuery] = useState(remembered.query);
	const [sort, setSort] = useState<Sort>(remembered.sort);
	useEffect(() => {
		Object.assign(remembered, { view, type, sport, query, sort });
	}, [view, type, sport, query, sort]);
	useEffect(() => {
		try {
			localStorage.setItem(VIEW_KEY, JSON.stringify({ view, sort }));
		} catch {
			// Without storage it's only remembered while the app is open.
		}
	}, [view, sort]);
	const [newBoardOpen, setNewBoardOpen] = useState(false);
	const [notice, setNotice] = useState<{
		text: string;
		tone: "info" | "error";
	} | null>(null);
	// Good news ("Imported 2 boards.") closes by itself after a few seconds;
	// a message about a problem stays until it's closed.
	useEffect(() => {
		if (!notice || notice.tone === "error") return;
		const timer = window.setTimeout(() => setNotice(null), NOTICE_SECONDS * 1000);
		return () => window.clearTimeout(timer);
	}, [notice]);
	const [settingsOpen, setSettingsOpen] = useState(false);
	const [newFolderOpen, setNewFolderOpen] = useState(false);
	// What to do with a folder once it's made ("New folder…" in a Folders menu puts things in it).
	const afterNewFolder = useRef<((name: string) => Promise<void>) | null>(null);
	const newFolderThen = (then: (name: string) => Promise<void>) => {
		afterNewFolder.current = then;
		setNewFolderOpen(true);
	};
	const [renaming, setRenaming] = useState<string | null>(null);
	// The folder whose color is being picked.
	const [deletingFolder, setDeletingFolder] = useState<string | null>(null);
	const [deletingBoard, setDeletingBoard] = useState<Board | null>(null);
	const [renamingDoc, setRenamingDoc] = useState<{
		kind: "board" | "session";
		id: string;
		title: string;
	} | null>(null);
	const [deletingSession, setDeletingSession] = useState<Session | null>(null);

	// Selecting several boards and sessions at once ("b:<id>" and "s:<id>").
	const [selecting, setSelecting] = useState(false);
	const [selected, setSelected] = useState<Set<string>>(new Set());
	const [deletingSelected, setDeletingSelected] = useState(false);
	const stopSelecting = () => {
		setSelecting(false);
		setSelected(new Set());
	};
	const selectionFor = (key: string): CardSelection => ({
		selecting,
		selected: selected.has(key),
		toggle: () => {
			setSelecting(true);
			setSelected((prev) => {
				const next = new Set(prev);
				if (next.has(key)) next.delete(key);
				else next.add(key);
				return next;
			});
		},
		handles: (e) => selecting || e.ctrlKey || e.metaKey,
	});

	// Delete (or Backspace): delete what's selected, or the card that has focus.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "Delete" && e.key !== "Backspace") return;
			if (isTextField(e.target) || document.querySelector("dialog[open]")) return;
			if (selecting) {
				if (!selected.size) return;
				e.preventDefault();
				setDeletingSelected(true);
				return;
			}
			const key = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("[data-card]")?.dataset.card;
			if (!key) return;
			const id = key.slice(2);
			e.preventDefault();
			if (key.startsWith("b:")) {
				const board = library.getBoard(id);
				if (board) setDeletingBoard(board);
			} else if (key.startsWith("s:")) {
				const session = library.getSession(id);
				if (session) setDeletingSession(session);
			} else if (key.startsWith("p:")) {
				const plan = library.getPlan(id);
				if (plan) setDeletingPlan(plan);
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	});

	// Esc leaves select mode.
	useEffect(() => {
		if (!selecting) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !document.querySelector("dialog[open]")) stopSelecting();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [selecting]);


	const folders = allFolders(library.folders, [
		...library.boards,
		...library.sessions,
	]);
	const currentFolder = view.kind === "folder" ? view.name : "";

	const shown = useMemo(() => {
		if (view.kind === "sessions" || view.kind === "plans" || type === "sessions") return [];
		const inView = library.boards.filter((b) => boardInView(b, view));
		const found = inView.filter((b) => sportOk(b.pitch.sport) && matches(b, query.trim()));
		return sort === "title"
			? [...found].sort((a, b) => a.meta.title.localeCompare(b.meta.title))
			: [...found].sort((a, b) =>
					b.meta.updatedAt.localeCompare(a.meta.updatedAt),
			  );
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [library.boards, view, query, sort, type, shownSport]);

	// Sessions show in their own view, and next to boards in folders and sports.
	const shownSessions = useMemo(() => {
		if (view.kind === "all") return [];
		// "Boards" picked in the chips shows just boards.
		if (view.kind !== "sessions" && type === "boards") return [];
		const inView = library.sessions.filter((s) => sessionInView(s, view));
		const found = inView.filter((s) => sportOk(s.header.sport) && sessionMatches(s, query.trim()));
		return sort === "title"
			? [...found].sort((a, b) => sessionTitle(a).localeCompare(sessionTitle(b)))
			: [...found].sort((a, b) =>
					b.meta.updatedAt.localeCompare(a.meta.updatedAt),
			  );
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [library.sessions, view, query, sort, type, shownSport]);

	// Plans have their own view.
	const shownPlans = useMemo(() => {
		if (view.kind !== "plans") return [];
		const q = query.trim().toLowerCase();
		const found = library.plans.filter(
			(p) =>
				sportOk(p.sport) &&
				[p.meta.title, p.team, ...p.meta.folders, ...p.topics.flatMap((t) => t.topics)]
					.join(" ")
					.toLowerCase()
					.includes(q),
		);
		return sort === "title"
			? [...found].sort((a, b) => a.meta.title.localeCompare(b.meta.title))
			: [...found].sort((a, b) => b.meta.updatedAt.localeCompare(a.meta.updatedAt));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [library.plans, view, query, sort, shownSport]);

	// Boards and sessions together in one grid, in the order picked in Sort
	// (not sessions first and boards after).
	const mixed = useMemo(() => {
		const items = [
			...shownSessions.map((session) => ({
				kind: "session" as const,
				session,
				title: sessionTitle(session),
				updatedAt: session.meta.updatedAt,
			})),
			...shown.map((board) => ({
				kind: "board" as const,
				board,
				title: board.meta.title,
				updatedAt: board.meta.updatedAt,
			})),
		];
		return sort === "title"
			? items.sort((a, b) => a.title.localeCompare(b.title))
			: items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
	}, [shown, shownSessions, sort]);

	// How many sessions this view has, for the Sessions chip (folders, sports and "Not in a folder").
	const sessionsInView =
		view.kind === "all" || view.kind === "sessions"
			? 0
			: library.sessions.filter((s) => sessionInView(s, view)).length;

	// How many boards this view has, for the Boards chip.
	const boardsInView = library.boards.filter((b) => boardInView(b, view)).length;
	// The sidebar lists the sports the library has boards or sessions for.
	const sportsInLibrary = SPORTS.filter(
		(s) =>
			library.boards.some((b) => b.pitch.sport === s) ||
			library.sessions.some((x) => x.header.sport === s),
	);

	const run = async (task: () => Promise<unknown>, failure: string) => {
		try {
			await task();
		} catch (error) {
			log.error(failure, error);
			setNotice({
				text: `${failure}: ${(error as Error).message || error}`,
				tone: "error",
			});
		}
	};

	const openBoard = (id: string) => navigate(`/board/${id}`);
	const newPlan = () =>
		run(async () => {
			const plan = await library.createPlan(currentFolder);
			navigate(`/plan/${plan.id}`);
		}, "Couldn't create the plan");
	const [deletingPlan, setDeletingPlan] = useState<Plan | null>(null);
	/** A plan card's menu, from right-clicking it or its ⋯ button. */
	const planMenu = (plan: Plan): ContextMenuEntry[] => [
		{ label: "Open", onSelect: () => navigate(`/plan/${plan.id}`) },
		{
			label: "Duplicate",
			onSelect: () => run(() => library.duplicatePlan(plan.id), "Couldn't duplicate the plan"),
		},
		folderSubmenu(plan.meta.folders, (f) => library.setPlanFolders(plan.id, f)),
		"separator",
		{
			label: "Export",
			submenu: [
				{
					label: "Plan file (.lineup-plan)",
					onSelect: () =>
						run(() => {
							const { sessions: inside, drills } = contentsOf(plan, library.getSession, library.getBoard);
							return exportPlanDocument(plan, inside, drills);
						}, "Export failed"),
				},
			],
		},
		"separator",
		{ label: "Delete…", danger: true, onSelect: () => setDeletingPlan(plan) },
	];
	const openSession = (id: string) => navigate(`/session/${id}`);

	const [askingSport, setAskingSport] = useState(false);
	const createSessionFor = (sport: Sport) =>
		run(async () => {
			const session = await library.createSession(currentFolder, sport);
			openSession(session.id);
		}, "Couldn't create the session");

	/**
	 * A new session starts on the sport being shown, or the default sport;
	 * without either, it asks which sport it's for first.
	 */
	const newSession = () => {
		const prefs = getPreferences();
		if (view.kind === "sport") createSessionFor(view.sport);
		else if (prefs.hasDefaultSport) createSessionFor(prefs.defaultPitch.sport);
		else setAskingSport(true);
	};

	/** The delete confirmation, saying which sessions use the board. */
	const deleteBoardMessage = (board: Board | null) => {
		if (!board) return "";
		const usedIn = library.sessions.filter((s) =>
			s.blocks.some((b) => b.kind === "drill" && b.boardId === board.id),
		);
		const title = truncate(board.meta.title, 60);
		const sessions =
			usedIn.length === 0
				? ""
				: usedIn.length === 1
				  ? ` It's used in the session “${truncate(sessionTitle(usedIn[0]), 40)}”, which will show it as a missing drill.`
				  : ` It's used in ${usedIn.length} sessions (${usedIn
							.slice(0, 3)
							.map((s) => `“${truncate(sessionTitle(s), 30)}”`)
							.join(", ")}${usedIn.length > 3 ? "…" : ""}), which will show it as a missing drill.`;
		return `Delete “${title}”?${sessions} This can't be undone. Export it first if you might want it back.`;
	};

	/** A folder's menu, from right-clicking it in the sidebar or its ⋯ button. */
	const folderMenu = (name: string): ContextMenuEntry[] => [
		{ label: "Open", onSelect: () => setView({ kind: "folder", name }) },
		{
			label: "New board here…",
			onSelect: () => {
				setView({ kind: "folder", name });
				setNewBoardOpen(true);
			},
		},
		"separator",
		{ label: "Rename and color…", onSelect: () => setRenaming(name) },
		{ label: "Delete folder…", danger: true, onSelect: () => setDeletingFolder(name) },
	];

	/**
	 * "Folders ›" for a board or session: it can be in several, so each folder
	 * is ticked on or off. "New folder…" makes one and puts it in.
	 */
	const folderSubmenu = (
		current: string[],
		set: (folders: string[]) => Promise<void>,
	): ContextMenuEntry => {
		// The menu stays open while folders are ticked, so it keeps its own list
		// (each tick saves the whole list, including the ticks before it).
		let ticked = [...current];
		return {
		label: "Folders",
		submenu: [
			...folders.map((f) => ({
				label: truncate(f, 40),
				checked: current.includes(f),
				keepOpen: true,
				onSelect: () => {
					ticked = ticked.includes(f) ? ticked.filter((x) => x !== f) : [...ticked, f];
					const next = ticked;
					run(() => set(next), "Couldn't change its folders");
				},
			})),
			...(folders.length ? ["separator" as const] : []),
			{
				label: "New folder…",
				onSelect: () => newFolderThen((name) => set([...ticked, name])),
			},
			...(current.length
				? [
						{
							label: "Remove from all folders",
							onSelect: () => run(() => set([]), "Couldn't change its folders"),
						},
					]
				: []),
		],
		};
	};

	/** A board card's menu, from right-clicking it or its ⋯ button. */
	const boardMenu = (board: Board): ContextMenuEntry[] => [
		{ label: "Open", onSelect: () => openBoard(board.id) },
		{ label: "Rename…", onSelect: () => setRenamingDoc({ kind: "board", id: board.id, title: board.meta.title }) },
		{
			label: "Duplicate",
			onSelect: () =>
				run(() => library.duplicateBoard(board.id), "Couldn't duplicate the board"),
		},
		folderSubmenu(board.meta.folders, (f) => library.setBoardFolders(board.id, f)),
		"separator",
		{
			label: "Export",
			submenu: [
				{
					label: "Lineup file (.lineup)",
					onSelect: () => run(() => exportBoardFile(board), "Export failed"),
				},
				{
					label: "Image (PNG)",
					onSelect: () =>
						run(async () => exportPng(board, await boardToPng(board)), "Export failed"),
				},
			],
		},
		"separator",
		{ label: "Delete…", danger: true, onSelect: () => setDeletingBoard(board) },
	];

	/** A session card's menu, from right-clicking it or its ⋯ button. */
	const sessionMenu = (session: Session) => (): ContextMenuEntry[] => [
		{ label: "Open", onSelect: () => openSession(session.id) },
		{
			label: "Preview",
			disabled: session.blocks.length === 0,
			onSelect: () => navigate(`/session/${session.id}/preview`, { state: { back: "/" } }),
		},
		{
			label: "Rename…",
			onSelect: () =>
				setRenamingDoc({ kind: "session", id: session.id, title: session.meta.title }),
		},
		{
			label: "Duplicate",
			onSelect: () =>
				run(() => library.duplicateSession(session.id), "Couldn't duplicate the session"),
		},
		folderSubmenu(session.meta.folders, (f) => library.setSessionFolders(session.id, f)),
		"separator",
		{
			label: "Export",
			submenu: [
				...(["summary", "details"] as const).map((layout) => ({
					label: layout === "summary" ? "Session summary" : "Session details",
					submenu: [
						{ label: "PDF document", onSelect: () => sessionExport.exportAs(session, "pdf", { layout }) },
						{
							label: "PDF document, ink saver",
							onSelect: () => sessionExport.exportAs(session, "pdf", { layout, ink: true }),
						},
						{ label: "Image (PNG)", onSelect: () => sessionExport.exportAs(session, "png", { layout }) },
					],
				})),
				"separator",
				{
					label: "Session file (.lineup-session)",
					onSelect: () =>
						run(
							() => exportSessionDocument(session, drillsOf(session, library.getBoard)),
							"Couldn't export the session",
						),
				},
			],
		},
		"separator",
		{ label: "Delete…", danger: true, onSelect: () => setDeletingSession(session) },
	];

	// What's selected, as boards and sessions that still exist.
	const selectedBoards = library.boards.filter((b) => selected.has(`b:${b.id}`));
	const selectedSessions = library.sessions.filter((x) => selected.has(`s:${x.id}`));
	const selectedCount = selectedBoards.length + selectedSessions.length;
	const visibleKeys = [
		...shownSessions.map((x) => `s:${x.id}`),
		...shown.map((b) => `b:${b.id}`),
	];
	const allSelected = visibleKeys.length > 0 && visibleKeys.every((k) => selected.has(k));
	const describeCount = (boards: number, sessions: number) =>
		[
			boards && `${boards} ${boards === 1 ? "board" : "boards"}`,
			sessions && `${sessions} ${sessions === 1 ? "session" : "sessions"}`,
		]
			.filter(Boolean)
			.join(" and ");

	/** Change the folders of everything selected, then say what happened. */
	const refolderSelected = (change: (folders: string[]) => string[], done: string) =>
		run(async () => {
			for (const b of selectedBoards) await library.setBoardFolders(b.id, change(b.meta.folders));
			for (const x of selectedSessions)
				await library.setSessionFolders(x.id, change(x.meta.folders));
			setNotice({
				text: `${done.replace("{n}", describeCount(selectedBoards.length, selectedSessions.length))}`,
				tone: "info",
			});
			stopSelecting();
		}, "Couldn't change their folders");
	const addSelectedTo = (folder: string) =>
		refolderSelected((f) => [...f, folder], `Added {n} to “${truncate(folder, 30)}”.`);

	const exportSelected = () =>
		run(async () => {
			const written = await exportManyToFolder(
				selectedBoards,
				selectedSessions.map((session) => ({
					session,
					drills: drillsOf(session, library.getBoard),
				})),
			);
			if (written)
				setNotice({
					text: `Exported ${written} ${written === 1 ? "file" : "files"}.`,
					tone: "info",
				});
		}, "Export failed");

	const deleteSelectedMessage = () => {
		const ids = new Set(selectedBoards.map((b) => b.id));
		const leaving = new Set(selectedSessions.map((x) => x.id));
		const usedIn = library.sessions.filter(
			(x) => !leaving.has(x.id) && x.blocks.some((bl) => bl.kind === "drill" && ids.has(bl.boardId)),
		);
		const sessions = usedIn.length
			? ` Some of these boards are used in ${usedIn.length === 1 ? "a session" : `${usedIn.length} sessions`} you're keeping, which will show them as missing boards.`
			: "";
		return `Delete ${describeCount(selectedBoards.length, selectedSessions.length)}?${sessions} This can't be undone. Export them first if you might want them back.`;
	};

	/** "Add to folder" for what's selected: they keep the folders they're in already. */
	const folderMenuForSelected = (): ContextMenuEntry[] => [
		...folders.map((f) => ({ label: truncate(f, 40), onSelect: () => addSelectedTo(f) })),
		...(folders.length ? ["separator" as const] : []),
		{ label: "New folder…", onSelect: () => newFolderThen(async (name) => addSelectedTo(name)) },
		...(view.kind === "folder"
			? [
					"separator" as const,
					{
						label: `Remove from “${truncate(view.name, 30)}”`,
						onSelect: () =>
							refolderSelected(
								(f) => f.filter((x) => x !== view.name),
								`Removed {n} from “${truncate(view.name, 30)}”.`,
							),
					},
				]
			: []),
		{
			label: "Remove from all folders",
			onSelect: () => refolderSelected(() => [], "Removed {n} from all folders."),
		},
	];

	/** A new board for the sport and field picked in the New board dialog. */
	const newBoard = (pitch: PitchSettings) =>
		run(async () => {
			const board = await library.createBoard(currentFolder, pitch);
			openBoard(board.id);
		}, "Couldn't create the board");

	// Files dragged over the library from the computer (counted, as entering a child also fires).
	const [dropping, setDropping] = useState(false);
	const dragDepth = useRef(0);

	// Boards being imported that clash with ones here, waiting for the coach's pick.
	const [duplicates, setDuplicates] = useState<{
		items: Duplicate[];
		resolve: (choices: DuplicateChoice[] | null) => void;
	} | null>(null);
	const askAboutDuplicates = (items: Duplicate[]) =>
		new Promise<DuplicateChoice[] | null>((resolve) => setDuplicates({ items, resolve }));

	// The sidebar's sports list can be folded away (remembered).
	const [sportsFolded, setSportsFoldedState] = useState(() => {
		try {
			return localStorage.getItem("lineup.sportsFolded") === "1";
		} catch {
			return false;
		}
	});
	const setSportsFolded = (folded: boolean) => {
		setSportsFoldedState(folded);
		try {
			localStorage.setItem("lineup.sportsFolded", folded ? "1" : "0");
		} catch {
			// Not kept; it still folds for now.
		}
	};

	/** The Import window: a box to drop files on, or Browse. */
	const [importing, setImporting] = useState(false);
	const importFiles = () => setImporting(true);
	/** Import from picked or dropped files. */
	const importFrom = (read: () => Promise<Awaited<ReturnType<typeof pickLibraryFiles>>>) =>
		run(async () => {
			const { boards, sessions, plans, problems } = await read();
			if (!boards.length && !sessions.length && !plans.length && !problems.length) return;
			// Everything imported is marked, so it shows under "Imported" and not
			// in "Not in a folder". Boards and sessions picked here land in the
			// folder being viewed; the drills inside a session stay out of folders.
			const imported = <T extends { meta: { folders: string[]; imported?: boolean } }>(
				doc: T,
				folders = doc.meta.folders.length
					? doc.meta.folders
					: currentFolder
						? [currentFolder]
						: [],
			): T => ({ ...doc, meta: { ...doc.meta, folders, imported: true } });

			// The boards picked, then the drills inside sessions and plans that aren't here yet.
			const incoming: Board[] = boards.map((b) => imported(b));
			const boardIds = new Map<string, string>();
			let alreadyHad = 0;
			for (const { drills } of [...sessions, ...plans])
				for (const drill of drills) {
					if (incoming.some((b) => b.id === drill.id) || boardIds.has(drill.id)) continue;
					// The same drill is already here (the coach's own, or imported before): use it.
					const existing = library.getBoard(drill.id);
					if (existing && sameDrill(existing, drill)) {
						boardIds.set(drill.id, drill.id);
						alreadyHad++;
						continue;
					}
					incoming.push(imported(drill, []));
				}
			// A board with the same name and sport as one already here: the very same
			// board is skipped; a different one is the coach's call.
			const toAdd: Board[] = [];
			const duplicates: Duplicate[] = [];
			for (const board of incoming) {
				const existing = namesake(library.boards, board);
				if (!existing) toAdd.push(board);
				else if (sameBoardContent(existing, board)) {
					boardIds.set(board.id, existing.id);
					alreadyHad++;
				} else duplicates.push({ existing, incoming: board });
			}
			let keptMine = 0;
			let replaced = 0;
			if (duplicates.length) {
				const choices = await askAboutDuplicates(duplicates);
				if (!choices) return;
				for (const [i, { existing, incoming: board }] of duplicates.entries()) {
					if (choices[i] === "both") {
						toAdd.push(board);
						continue;
					}
					if (choices[i] === "theirs") {
						// In place of the library's: same id (sessions using it follow), same folders.
						await library.saveBoard({
							...board,
							id: existing.id,
							meta: {
								...board.meta,
								folders: existing.meta.folders,
								createdAt: existing.meta.createdAt,
								imported: existing.meta.imported,
							},
						});
						replaced++;
					} else keptMine++;
					boardIds.set(board.id, existing.id);
				}
			}
			const addedBoards = await library.addBoards(toAdd);
			// A drill that needed a new id keeps its place in the sessions imported with it.
			toAdd.forEach((b, i) => boardIds.set(b.id, addedBoards[i].id));
			const addedSessions = await library.addSessions(
				sessions.map((s) => imported(s.session)),
				boardIds,
			);
			// A plan's sessions: one already here (the same session) is used, not added again.
			const sessionIds = new Map<string, string>();
			const planSessions: Session[] = [];
			for (const { sessions: inside } of plans)
				for (const s of inside) {
					if (sessionIds.has(s.id) || planSessions.some((x) => x.id === s.id)) continue;
					const existing = library.getSession(s.id);
					if (existing && sameSession(existing, s)) {
						sessionIds.set(s.id, s.id);
						continue;
					}
					planSessions.push(s);
				}
			const addedPlanSessions = await library.addSessions(
				planSessions.map((s) => imported(s, [])),
				boardIds,
			);
			planSessions.forEach((s, i) => sessionIds.set(s.id, addedPlanSessions[i].id));
			const addedPlans = await library.addPlans(
				plans.map(({ plan }) => ({
					...plan,
					meta: {
						...plan.meta,
						folders: plan.meta.folders.length ? plan.meta.folders : currentFolder ? [currentFolder] : [],
					},
				})),
				sessionIds,
			);

			const known = new Set([
				...library.boards.map((b) => b.id),
				...addedBoards.map((b) => b.id),
			]);
			const missing = addedSessions
				.map((s) => ({
					title: sessionTitle(s),
					count: s.blocks.filter(
						(b) => b.kind === "drill" && !known.has(b.boardId),
					).length,
				}))
				.filter((m) => m.count > 0);

			const plural = (n: number, word: string) =>
				`${n} ${word}${n === 1 ? "" : "s"}`;
			const done = [
				addedBoards.length && plural(addedBoards.length, "board"),
				addedSessions.length + addedPlanSessions.length &&
					plural(addedSessions.length + addedPlanSessions.length, "session"),
				addedPlans.length && plural(addedPlans.length, "plan"),
			].filter(Boolean);
			const parts = [];
			if (done.length) parts.push(`Imported ${done.length > 1 ? `${done.slice(0, -1).join(", ")} and ${done.at(-1)}` : done[0]}.`);
			if (keptMine)
				parts.push(
					keptMine === 1
						? "Kept your version of 1 board."
						: `Kept your version of ${keptMine} boards.`,
				);
			if (replaced)
				parts.push(
					replaced === 1
						? "Replaced 1 board with the imported one."
						: `Replaced ${replaced} boards with the imported ones.`,
				);
			if (alreadyHad)
				parts.push(
					alreadyHad === 1
						? "1 drill was already in your library, so it wasn't added again."
						: `${alreadyHad} boards were already in your library, so they weren't added again.`,
				);
			for (const m of missing)
				parts.push(
					`“${m.title}” uses ${plural(m.count, "drill")} that ${
						m.count === 1 ? "isn't" : "aren't"
					} in your library: import ${m.count === 1 ? "its board" : "their boards"} too and ${
						m.count === 1 ? "it links" : "they link"
					} up.`,
				);
			if (problems.length) parts.push(`Couldn't open: ${problems.join("; ")}`);
			setNotice({
				text: parts.join(" "),
				tone: problems.length || missing.length ? "error" : "info",
			});
		}, "Import failed");

	const counts = (name: string) =>
		library.boards.filter((b) => b.meta.folders.includes(name)).length +
		library.sessions.filter((s) => s.meta.folders.includes(name)).length;
	const countIn = (v: View) =>
		library.boards.filter((b) => boardInView(b, v)).length +
		library.sessions.filter((s) => sessionInView(s, v)).length;
	const heading =
		view.kind === "all"
			? "Boards"
			: view.kind === "everything"
			  ? "All"
			  : view.kind === "sessions"
			  ? "Sessions"
			  : view.kind === "plans"
			  ? "Plans"
			  : view.kind === "unfiled"
			  ? "Not in a folder"
			  : view.kind === "created"
			  ? "Created"
			  : view.kind === "imported"
			  ? "Imported"
			  : view.kind === "sport"
			    ? SPORT_INFO[view.sport].name
			    : view.name;

	const navItem = (
		label: string,
		count: number | string,
		active: boolean,
		onClick: () => void,
		icon: "grid" | "folder" | "inbox" | "session" | "pen" | "download" | "stack" | "plan" | "calendar",
		title?: string,
		/** A folder's own color, for its icon. */
		color?: string,
	) => (
		<button
			type="button"
			className={`nav-item${active ? " is-active" : ""}`}
			aria-current={active ? "page" : undefined}
			onClick={onClick}
			title={title}
		>
			<Icon name={icon} size={16} style={color ? { color } : undefined} fillColor={color} />
			<span className="nav-item__label">{label}</span>
			<span className="nav-item__count">{count}</span>
		</button>
	);

	// The next thing on the calendar (a session, a match…), shown beside Calendar ("Today", "Tomorrow", "Thu 19", "3 Dec").
	const next = nextSession(library.calendar);
	const nextSessionTitle = next
		? next.kind === "session"
			? library.getSession(next.sessionId)?.meta.title
			: eventTitle(next)
		: undefined;

	return (
		<div
			className={`library${dropping ? " is-dropping" : ""}`}
			// Board and session files dragged in from the computer are imported, like Import….
			onDragEnter={(e) => {
				if (!e.dataTransfer.types.includes("Files")) return;
				e.preventDefault();
				dragDepth.current++;
				setDropping(true);
			}}
			onDragOver={(e) => {
				if (!e.dataTransfer.types.includes("Files")) return;
				e.preventDefault();
				e.dataTransfer.dropEffect = "copy";
			}}
			onDragLeave={() => {
				dragDepth.current = Math.max(0, dragDepth.current - 1);
				if (!dragDepth.current) setDropping(false);
			}}
			onDrop={(e) => {
				if (!e.dataTransfer.types.includes("Files")) return;
				e.preventDefault();
				dragDepth.current = 0;
				setDropping(false);
				// Themes are added wherever they're dropped (ThemeDrop); the rest comes in here.
				const files = [...e.dataTransfer.files].filter((f) => !isThemeFile(f));
				if (files.length) importFrom(() => droppedLibraryFiles(files));
			}}
		>
			{dropping && (
				<div className="library__drop" aria-hidden="true">
					<Icon name="download" size={28} />
					<span>Drop boards, sessions, plans and themes to import them</span>
					<span className="muted small">.lineup, .lineup-session, .lineup-plan and .lineup-theme files</span>
				</div>
			)}
			<header className="topbar">
				<div className="brand">
					<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
						<rect
							x="1"
							y="1"
							width="22"
							height="22"
							rx="6"
							fill="var(--accent)"
						/>
						<path
							d="M12 5v14M5 12a7 7 0 0 0 14 0"
							stroke="var(--on-accent)"
							strokeWidth="2"
							fill="none"
						/>
					</svg>
					<span>Lineup</span>
				</div>
				<label className="search">
					<Icon name="search" size={16} />
					<span className="visually-hidden">Search boards</span>
					<input
						type="search"
						placeholder="Search titles, tags and notes"
						maxLength={TEXT_LIMITS.search}
						value={query}
						onChange={(e) => setQuery(e.target.value)}
					/>
				</label>
				<span className="topbar__spacer" />
				<button type="button" className="button" onClick={importFiles}>
					Import
				</button>
				<button
					type="button"
					className={`button${view.kind === "sessions" ? " button--primary" : ""}`}
					onClick={newSession}
					disabled={library.status !== "ready"}
				>
					<Icon name="plus" size={16} />
					New session
				</button>
				<button
					type="button"
					className={`button${view.kind === "sessions" ? "" : " button--primary"}`}
					onClick={() => setNewBoardOpen(true)}
					disabled={library.status !== "ready"}
				>
					<Icon name="plus" size={16} />
					New board
				</button>
				<button
					type="button"
					className="icon-button"
					aria-label="Settings and themes"
					title="Settings and themes"
					onClick={() => setSettingsOpen(true)}
				>
					<Icon name="settings" size={18} />
				</button>
			</header>

			<div className="library__body">
				<nav className="library__nav" aria-label="Library">
					<div className="nav-group">
						{navItem(
							"Boards",
							library.boards.length,
							view.kind === "all",
							() => setView({ kind: "all" }),
							"grid",
						)}
						{navItem(
							"Sessions",
							library.sessions.length,
							view.kind === "sessions",
							() => setView({ kind: "sessions" }),
							"session",
						)}
						{navItem(
							"Plans",
							library.plans.length,
							view.kind === "plans",
							() => setView({ kind: "plans" }),
							"plan",
						)}
						{navItem(
							"Calendar",
							next ? shortDay(next.date) : "",
							false,
							() => navigate("/calendar"),
							"calendar",
							next
								? `Next: ${[nextSessionTitle, next.team].filter(Boolean).join(" · ")}, ${longDay(next.date)}${next.time ? ` at ${next.time}` : ""}`
								: "Nothing planned",
						)}
					</div>
					{sportsInLibrary.length > 0 && (
						<div className="nav-group">
							<div className="nav-group__head">
								<span>Sports</span>
								<button
									type="button"
									className="icon-button icon-button--small"
									aria-expanded={!sportsFolded}
									aria-label={sportsFolded ? "Show the sports" : "Hide the sports"}
									title={sportsFolded ? "Show the sports" : "Hide the sports"}
									onClick={() => setSportsFolded(!sportsFolded)}
								>
									<Icon name={sportsFolded ? "chevronRight" : "chevronDown"} size={16} />
								</button>
							</div>
							{!sportsFolded && sportsInLibrary.map((sport) => (
								<button
									key={sport}
									type="button"
									className={`nav-item${
										view.kind === "sport" && view.sport === sport
											? " is-active"
											: ""
									}`}
									aria-current={
										view.kind === "sport" && view.sport === sport
											? "page"
											: undefined
									}
									onClick={() => setView({ kind: "sport", sport })}
								>
									<SportIcon sport={sport} size={16} className="nav-item__icon" />
									<span className="nav-item__label">
										{SPORT_INFO[sport].name}
									</span>
									<span className="nav-item__count">
										{library.boards.filter((b) => b.pitch.sport === sport)
											.length +
											library.sessions.filter((x) => x.header.sport === sport)
												.length}
									</span>
								</button>
							))}
						</div>
					)}
					<div className="nav-group">
						<div className="nav-group__head">
							<span>Folders</span>
							<button
								type="button"
								className="icon-button icon-button--small"
								aria-label="New folder"
								title="New folder"
								onClick={() => setNewFolderOpen(true)}
							>
								<Icon name="plus" size={16} />
							</button>
						</div>
						{navItem(
							"Not in a folder",
							countIn({ kind: "unfiled" }),
							view.kind === "unfiled",
							() => setView({ kind: "unfiled" }),
							"inbox",
						)}
						{navItem(
							"Created",
							countIn({ kind: "created" }),
							view.kind === "created",
							() => setView({ kind: "created" }),
							"pen",
						)}
						{navItem(
							"Imported",
							countIn({ kind: "imported" }),
							view.kind === "imported",
							() => setView({ kind: "imported" }),
							"download",
						)}
						{folders.length === 0 && (
							<p className="muted small nav-group__empty">No folders yet.</p>
						)}
						{folders.map((name) => (
							<div
								key={name}
								className="nav-row"
								onContextMenu={(e) => openMenu(e, folderMenu(name))}
							>
								{navItem(
									name,
									counts(name),
									view.kind === "folder" && view.name === name,
									() => setView({ kind: "folder", name }),
									"folder",
									undefined,
									library.folderColors[name],
								)}
								<button
									type="button"
									className="icon-button icon-button--small nav-row__menu"
									aria-label={`Folder actions for ${truncate(name, 40)}`}
									title={`Folder actions for ${truncate(name, 40)}`}
									aria-haspopup="menu"
									onClick={(e) => {
										const r = e.currentTarget.getBoundingClientRect();
										openMenu({ x: r.left, y: r.bottom + 4 }, folderMenu(name));
									}}
								>
									<Icon name="more" size={16} />
								</button>
							</div>
						))}
					</div>
					<span className="topbar__spacer" />
					<div className="library__location">
						<span className="library__location-label">Saved in</span>
						<span className="mono">{library.location || "…"}</span>
					</div>
				</nav>

				<main
					className="library__main"
					onContextMenu={(e) => {
						if (e.defaultPrevented) return;
						openMenu(e, [
							{ label: "New board…", onSelect: () => setNewBoardOpen(true) },
							{ label: "New session", onSelect: newSession },
							{ label: "Import…", onSelect: importFiles },
							"separator",
							{ label: "New folder…", onSelect: () => setNewFolderOpen(true) },
						]);
					}}
				>
					<div className="library__head">
						<h1>{heading}</h1>
						<span className="muted">
							{[
								view.kind === "plans" &&
									`${shownPlans.length} ${shownPlans.length === 1 ? "plan" : "plans"}`,
								view.kind !== "sessions" &&
									view.kind !== "plans" &&
									`${shown.length} ${shown.length === 1 ? "board" : "boards"}`,
								shownSessions.length > 0 &&
									`${shownSessions.length} ${
										shownSessions.length === 1 ? "session" : "sessions"
									}`,
							]
								.filter(Boolean)
								.join(" · ") || "Nothing here yet"}
						</span>
						<span className="topbar__spacer" />
						{view.kind === "plans" && shownPlans.length > 0 && (
							<button type="button" className="button button--small library__select" onClick={newPlan}>
								<Icon name="plus" size={16} />
								New plan
							</button>
						)}
						{!selecting && (shown.length > 0 || shownSessions.length > 0) && (
							<button
								type="button"
								className="button button--small library__select"
								title="Select several boards and sessions (or Ctrl+click a card)"
								onClick={() => setSelecting(true)}
							>
								<Icon name="box" size={16} />
								Select
							</button>
						)}
						<label className="sort">
							<span className="muted">Sort</span>
							<select
								className="field__input"
								value={sort}
								onChange={(e) => setSort(e.target.value as Sort)}
							>
								<option value="updated">Recent</option>
								<option value="title">Name</option>
							</select>
						</label>
					</div>

					{selecting && (
						<div className="select-bar" role="toolbar" aria-label="Selected boards and sessions">
							{/* One box selects everything showing, or nothing; a dash when some are. */}
							<button
								type="button"
								role="checkbox"
								className="select-bar__all"
								aria-checked={allSelected ? true : selectedCount ? "mixed" : false}
								title={allSelected ? "Select none" : "Select all"}
								onClick={() => setSelected(allSelected ? new Set() : new Set(visibleKeys))}
							>
								<span
									className={`card-check select-bar__box${selectedCount ? " is-checked" : ""}`}
									aria-hidden="true"
								>
									{allSelected ? (
										<Icon name="check" size={14} />
									) : selectedCount ? (
										<Icon name="minus" size={14} />
									) : null}
								</span>
								<span className="select-bar__count">
									{selectedCount ? `${selectedCount} selected` : "Select all"}
								</span>
							</button>
							{!selectedCount && (
								<span className="muted small">or click cards to select them</span>
							)}
							<span className="topbar__spacer" />
							<button
								type="button"
								className="button button--small"
								disabled={!selectedCount}
								onClick={(e) => {
									const r = e.currentTarget.getBoundingClientRect();
									openMenu({ clientX: r.left, clientY: r.bottom + 4 }, folderMenuForSelected());
								}}
							>
								<Icon name="folder" size={14} />
								Add to folder
							</button>
							<button
								type="button"
								className="button button--small"
								disabled={!selectedCount}
								onClick={exportSelected}
							>
								<Icon name="download" size={14} />
								Export…
							</button>
							<button
								type="button"
								className="button button--small button--danger"
								disabled={!selectedCount}
								onClick={() => setDeletingSelected(true)}
							>
								Delete…
							</button>
							<button
								type="button"
								className="icon-button select-bar__done"
								// Nothing selected yet: an X to close, so it's clear how to leave.
								aria-label={selectedCount ? "Done" : "Close"}
								title={selectedCount ? "Done (Esc)" : "Close (Esc)"}
								onClick={stopSelecting}
							>
								<Icon name={selectedCount ? "check" : "close"} size={16} />
							</button>
						</div>
					)}

					{sessionExport.error && (
						<div className="notice notice--error" role="alert">
							<span>{sessionExport.error}</span>
							<button
								type="button"
								className="icon-button icon-button--small"
								aria-label="Dismiss"
								onClick={sessionExport.clearError}
							>
								<Icon name="close" size={14} />
							</button>
						</div>
					)}
					{notice && (
						<div
							className={`notice notice--${notice.tone}`}
							role={notice.tone === "error" ? "alert" : "status"}
						>
							<span>{notice.text}</span>
							<button
								type="button"
								className="icon-button icon-button--small"
								aria-label="Dismiss"
								onClick={() => setNotice(null)}
							>
								<Icon name="close" size={14} />
							</button>
						</div>
					)}
					{library.problems.length > 0 && (
						<div className="notice notice--error" role="alert">
							<span>
								Some files in your library couldn't be opened:{" "}
								{library.problems.join("; ")}
							</span>
						</div>
					)}

					{library.status === "loading" && (
						<p className="muted">Loading your library…</p>
					)}
					{library.status === "error" && (
						<div className="notice notice--error" role="alert">
							Couldn't open your library: {library.error}
						</div>
					)}

					{sportFiltered && new Set(pageSports).size > 0 && (
						<SportChips value={shownSport} onChange={setSport} sports={pageSports} />
					)}
					{!sportFiltered && boardsInView > 0 && sessionsInView > 0 && (
						<div className="filter-chips" role="group" aria-label="Show">
							{(["all", "boards", "sessions"] as const).map((k) => (
								<button
									key={k}
									type="button"
									className={`filter-chip${type === k ? " is-active" : ""}`}
									aria-pressed={type === k}
									onClick={() => setType(type === k ? "all" : k)}
								>
									{k === "all" ? "All" : k === "boards" ? "Boards" : "Sessions"}
									{k !== "all" && (
										<span className="filter-chip__count">
											{k === "boards" ? boardsInView : sessionsInView}
										</span>
									)}
								</button>
							))}
						</div>
					)}

					{library.status === "ready" &&
						view.kind === "sessions" &&
						shownSessions.length === 0 && (
							<div className="empty-state">
								{query ? (
									<p>No sessions match “{truncate(query.trim(), 40)}”.</p>
								) : (
									<>
										<p>
											No sessions yet. A session puts boards from your library in
											order, with breaks and timings, and prints as a session sheet.
										</p>
										<button
											type="button"
											className="button button--primary"
											onClick={newSession}
										>
											<Icon name="plus" size={16} />
											New session
										</button>
									</>
								)}
							</div>
						)}

					{library.status === "ready" && view.kind === "plans" && shownPlans.length === 0 && (
						<div className="empty-state">
							{query ? (
								<p>No plans match “{truncate(query.trim(), 40)}”.</p>
							) : (
								<>
									<p>
										No plans yet. A plan is a block of training, like a season,
										week by week: each week has its sessions and can have a topic.
										Add it to the calendar on your training days.
									</p>
									<button type="button" className="button button--primary" onClick={newPlan}>
										<Icon name="plus" size={16} />
										New plan
									</button>
								</>
							)}
						</div>
					)}

					{view.kind === "plans" && shownPlans.length > 0 && (
						<div className="board-grid">
							{shownPlans.map((plan) => (
								<PlanCard
									key={plan.id}
									plan={plan}
									onOpen={() => navigate(`/plan/${plan.id}`)}
									menu={() => planMenu(plan)}
								/>
							))}
						</div>
					)}

					{library.status === "ready" &&
						view.kind !== "sessions" &&
						view.kind !== "plans" &&
						shown.length === 0 &&
						shownSessions.length === 0 && (
						<div className="empty-state">
							{query ? (
								<p>
									Nothing matches “{truncate(query.trim(), 40)}”.
								</p>
							) : (
								<>
									<p>
										{view.kind === "all"
											? "No boards yet."
											: view.kind === "everything"
												? "Nothing here yet. Make a board or a session to start."
												: "Nothing in here yet."}
									</p>
									<button
										type="button"
										className="button button--primary"
										onClick={() => setNewBoardOpen(true)}
									>
										<Icon name="plus" size={16} />
										New board
									</button>
								</>
							)}
						</div>
					)}

					<div className="board-grid">
						{mixed.map((item) =>
							item.kind === "session" ? (
								<SessionCard
									key={`s:${item.session.id}`}
									selection={selectionFor(`s:${item.session.id}`)}
									session={item.session}
									getBoard={library.getBoard}
									onOpen={() => openSession(item.session.id)}
									menu={sessionMenu(item.session)}
								/>
							) : (
								<BoardCard
									key={`b:${item.board.id}`}
									selection={selectionFor(`b:${item.board.id}`)}
									board={item.board}
									onOpen={() => openBoard(item.board.id)}
									menu={() => boardMenu(item.board)}
								/>
							),
						)}
					</div>
				</main>
			</div>

			<PromptDialog
				open={newFolderOpen}
				title="New folder"
				label="Folder name"
				confirmLabel="Create"
				validate={(name) =>
					folders.includes(name)
						? "There's already a folder with that name."
						: null
				}
				onSubmit={(name) => {
					const then = afterNewFolder.current;
					afterNewFolder.current = null;
					run(async () => {
						await library.createFolder(name);
						await then?.(name.trim());
					}, "Couldn't create the folder");
				}}
				onClose={() => {
					afterNewFolder.current = null;
					setNewFolderOpen(false);
				}}
			/>
			{renaming !== null && (
				<FolderDialog
					name={renaming}
					color={library.folderColors[renaming] ?? ""}
					taken={(name) => name !== renaming && folders.includes(name)}
					onSave={(name, color) => {
						const from = renaming;
						run(async () => {
							if (name !== from) await library.renameFolder(from, name);
							if (color !== (library.folderColors[from] ?? "")) await library.setFolderColor(name, color);
						}, "Couldn't change the folder");
						if (name !== from && view.kind === "folder" && view.name === from) setView({ kind: "folder", name });
					}}
					onClose={() => setRenaming(null)}
				/>
			)}
			{importing && (
				<ImportDialog
					onBrowse={() => {
						setImporting(false);
						importFrom(pickLibraryFiles);
					}}
					onDropFiles={(files) => {
						setImporting(false);
						if (files.length) importFrom(() => droppedLibraryFiles(files));
					}}
					onClose={() => setImporting(false)}
				/>
			)}
			<ConfirmDialog
				open={deletingFolder !== null}
				title="Delete folder"
				message={`Delete the folder “${deletingFolder}”? Its boards stay in your library, just not in a folder.`}
				confirmLabel="Delete folder"
				danger
				onConfirm={() => {
					const name = deletingFolder!;
					run(() => library.deleteFolder(name), "Couldn't delete the folder");
					if (view.kind === "folder" && view.name === name)
						setView({ kind: "all" });
				}}
				onClose={() => setDeletingFolder(null)}
			/>
			<ConfirmDialog
				open={deletingSelected}
				title={`Delete ${selectedCount} ${selectedCount === 1 ? "item" : "items"}?`}
				message={deletingSelected ? deleteSelectedMessage() : ""}
				confirmLabel="Delete"
				danger
				onConfirm={() =>
					run(async () => {
						for (const x of selectedSessions) await library.deleteSession(x.id);
						for (const b of selectedBoards) await library.deleteBoard(b.id);
						setNotice({
							text: `Deleted ${describeCount(selectedBoards.length, selectedSessions.length)}.`,
							tone: "info",
						});
						stopSelecting();
					}, "Couldn't delete them")
				}
				onClose={() => setDeletingSelected(false)}
			/>
			<ConfirmDialog
				open={deletingBoard !== null}
				title="Delete board"
				message={deleteBoardMessage(deletingBoard)}
				confirmLabel="Delete"
				danger
				onConfirm={() =>
					run(
						() => library.deleteBoard(deletingBoard!.id),
						"Couldn't delete the board",
					)
				}
				onClose={() => setDeletingBoard(null)}
			/>
			<PromptDialog
				open={renamingDoc !== null}
				title={renamingDoc?.kind === "session" ? "Rename session" : "Rename board"}
				label="Name"
				initialValue={renamingDoc?.title ?? ""}
				confirmLabel="Rename"
				validate={(name) => (name.trim() ? null : "Please type a name.")}
				onSubmit={(title) => {
					const doc = renamingDoc!;
					if (doc.kind === "board") {
						const board = library.getBoard(doc.id);
						if (board)
							run(
								() => library.saveBoard({ ...board, meta: { ...board.meta, title } }),
								"Couldn't rename the board",
							);
					} else {
						const session = library.getSession(doc.id);
						if (session)
							run(
								() => library.saveSession({ ...session, meta: { ...session.meta, title } }),
								"Couldn't rename the session",
							);
					}
				}}
				onClose={() => setRenamingDoc(null)}
			/>
			<ConfirmDialog
				open={deletingPlan !== null}
				title="Delete plan"
				message={`Delete the plan “${deletingPlan?.meta.title ?? ""}”? Its sessions stay in your library, and dates already on the calendar stay there. This can't be undone.`}
				confirmLabel="Delete plan"
				danger
				onConfirm={() => {
					const plan = deletingPlan!;
					run(() => library.deletePlan(plan.id), "Couldn't delete the plan");
				}}
				onClose={() => setDeletingPlan(null)}
			/>
			<ConfirmDialog
				open={deletingSession !== null}
				title="Delete session"
				message={`Delete the session “${deletingSession ? sessionTitle(deletingSession) : ""}”? Its boards stay in your library. It's also taken out of plans and off the calendar dates it hasn't run on yet. This can't be undone.`}
				confirmLabel="Delete"
				danger
				onConfirm={() =>
					run(
						() => library.deleteSession(deletingSession!.id),
						"Couldn't delete the session",
					)
				}
				onClose={() => setDeletingSession(null)}
			/>
			{duplicates && (
				<ImportDuplicatesDialog
					items={duplicates.items}
					onDone={(choices) => {
						duplicates.resolve(choices);
						setDuplicates(null);
					}}
				/>
			)}
			<SportPickerDialog
				open={askingSport}
				title="New session: which sport?"
				confirmLabel="Create session"
				initial={getPreferences().defaultPitch.sport}
				onClose={() => setAskingSport(false)}
				onPick={createSessionFor}
			/>
			<NewBoardDialog
				open={newBoardOpen}
				initialSport={view.kind === "sport" ? view.sport : undefined}
				onClose={() => setNewBoardOpen(false)}
				onCreate={newBoard}
			/>
			<SettingsDialog
				open={settingsOpen}
				onClose={() => setSettingsOpen(false)}
			/>
		</div>
	);
}

/** A folder's name and color, in one window (its menu's "Rename and color…"). */
function FolderDialog({
	name,
	color,
	taken,
	onSave,
	onClose,
}: {
	name: string;
	color: string;
	/** Another folder already has this name. */
	taken: (name: string) => boolean;
	onSave: (name: string, color: string) => void;
	onClose: () => void;
}) {
	const [value, setValue] = useState(name);
	const [picked, setPicked] = useState(color);
	const [error, setError] = useState<string | null>(null);
	const submit = (e: FormEvent) => {
		e.preventDefault();
		const clean = value.trim();
		const problem = !clean ? "Enter a name." : taken(clean) ? "There's already a folder with that name." : null;
		if (problem) {
			setError(problem);
			return;
		}
		onSave(clean, picked);
		onClose();
	};
	return (
		<Modal open title="Rename and color" onClose={onClose}>
			<form className="dialog__section" onSubmit={submit}>
				<label className="field">
					<span className="field__label">Folder name</span>
					<input
						className="field__input"
						value={value}
						maxLength={60}
						data-autofocus
						onChange={(e) => {
							setValue(e.target.value);
							setError(null);
						}}
						aria-invalid={!!error}
					/>
				</label>
				{error && (
					<p className="field__error" role="alert">
						{error}
					</p>
				)}
				<div className="field">
					<span className="field__label">Color</span>
					<ColorSwatches label="Folder color" value={picked} defaultColor="" defaultLabel="No color" onChange={setPicked} />
				</div>
				<div className="dialog__actions">
					<button type="button" className="button" onClick={onClose}>
						Cancel
					</button>
					<button type="submit" className="button button--primary">
						Save
					</button>
				</div>
			</form>
		</Modal>
	);
}

/**
 * The Import window: a box to drop boards, sessions and themes on, a button to
 * pick them from the computer, and a reminder that files can be dropped
 * anywhere in the library.
 */
function ImportDialog({
	onBrowse,
	onDropFiles,
	onClose,
}: {
	onBrowse: () => void;
	/** The files dropped on the box, themes left out (they're added wherever they're dropped). */
	onDropFiles: (files: File[]) => void;
	onClose: () => void;
}) {
	const [over, setOver] = useState(false);
	const depth = useRef(0);
	return (
		<Modal open title="Import" onClose={onClose}>
			<div className="dialog__section import-dialog">
				<div
					className={`import-drop${over ? " is-over" : ""}`}
					onDragEnter={(e) => {
						if (!e.dataTransfer.types.includes("Files")) return;
						e.preventDefault();
						e.stopPropagation();
						depth.current++;
						setOver(true);
					}}
					onDragOver={(e) => {
						if (!e.dataTransfer.types.includes("Files")) return;
						e.preventDefault();
						e.stopPropagation();
						e.dataTransfer.dropEffect = "copy";
					}}
					onDragLeave={(e) => {
						e.stopPropagation();
						depth.current = Math.max(0, depth.current - 1);
						if (!depth.current) setOver(false);
					}}
					onDrop={(e) => {
						if (!e.dataTransfer.types.includes("Files")) return;
						e.preventDefault();
						// The library behind the window mustn't import them a second time.
						e.stopPropagation();
						depth.current = 0;
						setOver(false);
						onDropFiles([...e.dataTransfer.files].filter((f) => !isThemeFile(f)));
					}}
				>
					<Icon name="download" size={28} />
					<span className="import-drop__title">Drop files here</span>
					<span className="muted small">
						Boards, sessions, plans and themes
						<br />
						.lineup, .lineup-session, .lineup-plan and .lineup-theme files
					</span>
					<button type="button" className="button button--primary" data-autofocus onClick={onBrowse}>
						Browse your computer…
					</button>
				</div>
				<p className="muted small import-dialog__tip">You can also drop files anywhere in the library.</p>
			</div>
		</Modal>
	);
}
