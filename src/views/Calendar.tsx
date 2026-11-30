import { isSport, SPORT_INFO, SPORTS } from "../model/sports";
import TeamField from "../components/ui/TeamField";
import TimeField from "../components/ui/TimeField";
import { SURFACES } from "../components/board/Pitch";
import React, { PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/Icon";
import PlanToCalendarDialog from "../components/plan/PlanToCalendarDialog";
import { ContextMenuEntry, useContextMenu } from "../components/ui/ContextMenu";
import { ConfirmDialog, Modal } from "../components/ui/Dialog";
import CalendarSidebar from "../components/calendar/CalendarSidebar";
import { showTime, uses12Hours } from "../components/ui/TimeCombo";
import ShowAllDialog from "../components/ui/ShowAllDialog";
import ItemDialog from "../components/calendar/ItemDialog";
import ColorSwatches from "../components/calendar/ColorSwatches";
import { usePreferences } from "../state/preferences";
import {
	addDays,
	CalendarEntry,
	entryColor,
	KIND_COLORS,
	createEntry,
	createEvent,
	eventTitle,
	describeDay,
	EntryStatus,
	monthGrid,
	startOfWeek,
	parseISODate,
	sortEntries,
	seriesIds,
	SeriesScope,
	longDay,
	statusOf,
	toISODate,
	WEEKDAYS,
} from "../model/calendar";
import { Plan } from "../model/plan";
import { formatMinutes, Session, sessionBoardIds, sessionTitle, totalMinutes } from "../model/session";
import { Board } from "../model/types";
import { contrast } from "../theme/color";
import BoardPreview from "../components/board/BoardPreview";
import SessionPicker from "../components/session/SessionPicker";
import { useLibrary } from "../state/LibraryContext";
import { usePreviewChoice } from "../preview/designs";
import { focusView } from "../model/focusView";


const STATUS_LABEL: Record<EntryStatus, string> = {
	planned: "Planned",
	done: "Done",
	cancelled: "Canceled",
};

/**
 * Removing an item that repeats every week: just this one, this one and the
 * ones after it, or the whole series.
 */
function RemoveSeriesDialog({
	title,
	day,
	count,
	following,
	onRemove,
	onClose,
}: {
	title: string;
	day: string;
	count: number;
	following: number;
	onRemove: (scope: SeriesScope) => void;
	onClose: () => void;
}) {
	return (
		<Modal open title="Remove a repeating item" onClose={onClose} className="dialog--confirm">
			<div className="dialog__section">
				<p>
					“{title}” on {day} repeats every week ({count} in all). Which do you want to remove?
				</p>
				<div className="series-choices">
					<button type="button" className="button" data-autofocus="" onClick={() => onRemove("one")}>
						Only this one
					</button>
					{following > 1 && following < count && (
						<button type="button" className="button" onClick={() => onRemove("following")}>
							This and the following ({following})
						</button>
					)}
					<button type="button" className="button button--danger" onClick={() => onRemove("all")}>
						All in the series ({count})
					</button>
				</div>
				<div className="dialog__actions">
					<button type="button" className="button" onClick={onClose}>
						Cancel
					</button>
				</div>
			</div>
		</Modal>
	);
}

/** Pick a plan to lay out on the calendar. */
function PickPlanDialog({
	plans,
	onPick,
	onClose,
}: {
	plans: Plan[];
	onPick: (plan: Plan) => void;
	onClose: () => void;
}) {
	return (
		<Modal open title="Add a plan to the calendar" onClose={onClose}>
			<div className="dialog__section">
				{plans.length === 0 ? (
					<p className="muted">No plans yet. Make one in the library under Plans.</p>
				) : (
					<ul className="pick-list">
						{plans.map((p) => (
							<li key={p.id}>
								<button type="button" className="pick-list__item" onClick={() => onPick(p)}>
									<strong>{p.meta.title}</strong>
									<span className="muted small">
										{[p.team, `${p.topics.length} topics`, `${p.topics.reduce((n, t) => n + t.sessionIds.length, 0)} sessions`]
											.filter(Boolean)
											.join(" · ")}
									</span>
								</button>
							</li>
						))}
					</ul>
				)}
			</div>
		</Modal>
	);
}

const MODE_KEY = "lineup.calendarMode";


/** "16 – 22 Nov 2026", or "30 Nov – 6 Dec 2026" across two months. */
/**
 * In the week view there's room to show what a session is: its team and
 * minutes, its first three drills with their pictures, and its topics.
 */
function WeekEntryDetails({ entry }: { entry: CalendarEntry }) {
	const library = useLibrary();
	const session = library.getSession(entry.sessionId);
	if (!session) return null;
	const drills = session.blocks.filter((b): b is Extract<typeof b, { kind: "drill" }> => b.kind === "drill");
	const minutes = totalMinutes(session);
	const meta = [entry.team || session.header.team, minutes ? formatMinutes(minutes) : "", entry.location].filter(Boolean).join(" · ");
	return (
		<>
			{meta && <span className="calendar__entry-meta">{meta}</span>}
			{drills.length > 0 && (
				<span className="calendar__drills">
					{drills.slice(0, 3).map((d) => {
						const board = library.getBoard(d.boardId);
						return (
							<span key={d.id} className="calendar__drill">
								{board ? (
									<BoardPreview board={board} className="calendar__drill-thumb" />
								) : (
									<span className="calendar__drill-thumb" />
								)}
								<span className="calendar__drill-name">{board?.meta.title ?? "Deleted board"}</span>
							</span>
						);
					})}
					{drills.length > 3 && <span className="calendar__more">+{drills.length - 3} more</span>}
				</span>
			)}
			{session.header.topics.length > 0 && (
				<span className="calendar__topics">
					{/* The first two topics added; the rest are in the session. */}
					{session.header.topics.slice(0, 2).map((t) => (
						<span key={t} className="calendar__topic">
							{t}
						</span>
					))}
				</span>
			)}
		</>
	);
}

/**
 * What's on a calendar item: a small PRACTICE / MATCH / EVENT label with the
 * time, and the name under it (a named practice also says which session).
 */
function EntryCard({ entry, title, done }: { entry: CalendarEntry; title: string; done: boolean }) {
	const library = useLibrary();
	const kind = entry.kind === "session" ? "Practice" : entry.kind === "match" ? "Match" : "Event";
	const session =
		entry.kind === "session" && entry.label.trim() ? library.getSession(entry.sessionId)?.meta.title : undefined;
	return (
		<span className="entry-card entry-card--tag">
			<span className="entry-card__kind">
				{done && <Icon name="check" size={10} />}
				{kind}
				{entry.kind === "match" && <span> · {entry.away ? "Away" : "Home"}</span>}
				{entry.time && <span className="mono"> · {showTime(entry.time, uses12Hours())}</span>}
			</span>
			<span className="calendar__entry-title">{title}</span>
			{session && <span className="entry-card__session">{session}</span>}
		</span>
	);
}

/** Preview (preview/calendar): a shape for each kind, in place of the PRACTICE / MATCH / EVENT label. */
function KindMark({ kind }: { kind: CalendarEntry["kind"] }) {
	// A practice is the board's cone (the one in the tool rail).
	if (kind === "session")
		return (
			<svg className="kind-mark kind-mark--cone" viewBox="0 0 24 24" aria-hidden="true">
				<path d="M12 4l6 15H6z" />
				<path d="M4 19h16" />
			</svg>
		);
	return (
		<svg className="kind-mark" viewBox="0 0 12 12" aria-hidden="true">
			{kind === "match" ? (
				<path className="kind-mark__flag" d="M3 11 V1.5 M3 2 H9.5 L8 4.25 L9.5 6.5 H3" />
			) : (
				<circle cx="6" cy="6" r="4" />
			)}
		</svg>
	);
}

const KIND_NAME: Record<CalendarEntry["kind"], string> = { session: "Practice", match: "Match", event: "Event" };

/**
 * Preview: the drills an item shows, in order: drill blocks whose board is
 * still there, without warm-ups and cool-downs (team talks and other blocks
 * that aren't drills never show).
 */
function trainingDrills(session: Session, getBoard: (id: string) => Board | undefined) {
	return session.blocks.flatMap((block) => {
		if (block.kind !== "drill") return [];
		const board = getBoard(block.boardId);
		if (!board) return [];
		const part = (block.stage.trim() || board.notes.stage.trim()).toLowerCase();
		return part === "warm-up" || part === "cool-down" ? [] : [{ block, board }];
	});
}

/** Preview, the even month (B): an item as one line, its shape, time and name. */
function EntryLine({
	entry,
	title,
	done,
	showSession,
}: {
	entry: CalendarEntry;
	title: string;
	done: boolean;
	/** The header's Sessions switch is on: the session under the line. */
	showSession: boolean;
}) {
	const library = useLibrary();
	const session = showSession ? library.getSession(entry.sessionId) : undefined;
	const trained = session ? trainingDrills(session, library.getBoard) : [];
	const minutes = session ? totalMinutes(session) : 0;
	const topics = session?.header.topics ?? [];
	const named = entry.kind !== "session" || entry.label.trim() !== "";
	return (
		<span className="entry-line-wrap">
			<span className="entry-line">
				<KindMark kind={entry.kind} />
				<span className="visually-hidden">{KIND_NAME[entry.kind]}: </span>
				{done && <Icon name="check" size={10} />}
				{entry.time && <b className="entry-line__time">{showTime(entry.time, uses12Hours())}</b>}
				<span className="entry-line__title">{title}</span>
			</span>
			{session && (
				// Month A: the session's name (or, when the item is named after it, its
				// drills and length), and its first topic in full, with how many more.
				<span className="entry-line__session">
					<span className="entry-line__session-name">
						{named
							? session.meta.title
							: [trained.length ? `${trained.length} drill${trained.length === 1 ? "" : "s"}` : "", minutes ? formatMinutes(minutes) : ""]
									.filter(Boolean)
									.join(" · ")}
					</span>
					{topics.length > 0 && (
						<span className="entry-line__topics">
							{topics.slice(0, 1).map((topic) => (
								<span key={topic} className="entry-line__topic">
									{topic}
								</span>
							))}
							{topics.length > 1 && <span className="entry-line__topic entry-line__topic--more">+{topics.length - 1}</span>}
						</span>
					)}
				</span>
			)}
		</span>
	);
}

/** Preview, the even month: how tall an item is (px), with its session under it or not. */
const LINE_HEIGHT = 21;
const LINE_SESSION_HEIGHT = 44;
const LINE_TOPICS_HEIGHT = 18;
const MORE_HEIGHT = 20;

/**
 * Preview, an item (calendar item mockups 1 to 3): the time and the name, no
 * PRACTICE label. "switch": the team and place, and the session as a small
 * preview when the header's Sessions switch is on. "line": the session as one
 * quiet line (only when the item has its own name; otherwise the name is the
 * session's). The session shows what's in it; clicking it does what clicking
 * the item does (the item's window has the session's preview).
 */
function EntryCardNew({
	entry,
	title,
	done,
	variant,
	showSessions,
	week,
}: {
	entry: CalendarEntry;
	title: string;
	done: boolean;
	variant: "switch" | "line";
	showSessions: boolean;
	week: boolean;
}) {
	const library = useLibrary();
	const session = library.getSession(entry.sessionId);
	const time = entry.time ? showTime(entry.time, uses12Hours()) : "TBD";
	const top = [time, entry.kind === "match" ? (entry.away ? "Away" : "Home") : ""].filter(Boolean).join(" · ");
	const team = entry.team || session?.header.team || "";
	const meta = [team, entry.location].filter(Boolean).join(", ");
	const drills = session ? session.blocks.filter((b): b is Extract<typeof b, { kind: "drill" }> => b.kind === "drill") : [];
	const minutes = session ? totalMinutes(session) : 0;
	// The drills that train (no warm-ups or cool-downs), and only those still there.
	const shown = session ? trainingDrills(session, library.getBoard) : [];
	// The first drill's area: worked out once from where things are on it (no
	// drawing or measuring), then the board is drawn as usual with that view.
	const first = shown[0]?.board;
	const zoom = useMemo(() => (first ? focusView(first, 16 / 10) : null), [first]);
	// The item has a name of its own, so the session's name would be new information.
	const named = entry.kind !== "session" || entry.label.trim() !== "";
	return (
		<span className="entry-new">
			<span className="entry-new__top">
				<KindMark kind={entry.kind} />
				<span className="visually-hidden">{KIND_NAME[entry.kind]}: </span>
				{done && <Icon name="check" size={10} />}
				<span>{top}</span>
				{variant === "line" && week && team && <span className="entry-new__team">{team}</span>}
				{variant === "switch" && week && showSessions && minutes > 0 && (
					<span className="entry-new__length">{formatMinutes(minutes)}</span>
				)}
			</span>
			<span className="calendar__entry-title entry-new__title">{title}</span>
			{variant === "switch" && week && (meta || (showSessions && session && named)) && (
				<span className="entry-new__meta">
					{[meta, showSessions && session && named ? session.meta.title : ""].filter(Boolean).join(" · ")}
				</span>
			)}
			{variant === "switch" && showSessions && session && week && shown.length > 0 && (
				// F: the first drill zoomed in on what's on it, then the first three by name.
				<span className="entry-new__session">
					{first && zoom && (
						<BoardPreview
							board={first}
							view={zoom}
							className="entry-new__zoom"
							decorative
						/>
					)}
					<span className="entry-new__drills">
						{shown.slice(0, 3).map(({ block, board }, i) => (
							<span key={block.id} className="entry-new__drill">
								<b>{i + 1}</b>
								<span>{board.meta.title || "Untitled board"}</span>
								<em>{block.minutes}′</em>
							</span>
						))}
						{shown.length > 3 && <span className="entry-new__drills-more">+{shown.length - 3} more</span>}
					</span>
				</span>
			)}
			{variant === "switch" && showSessions && session && !week && (
				<span className="entry-new__session">
					<span className="entry-new__session-text">
						<b>{session.meta.title}</b>
						<small>
							{[`${drills.length} drill${drills.length === 1 ? "" : "s"}`, minutes ? formatMinutes(minutes) : ""]
								.filter(Boolean)
								.join(", ")}
						</small>
					</span>
				</span>
			)}
			{variant === "line" && session && named && (
				<span className="entry-new__line">
					<svg viewBox="0 0 12 12" aria-hidden="true">
						<rect x="1.5" y="2.5" width="9" height="7" rx="1.2" />
						<path d="M5 4.5 L7.5 6 L5 7.5 Z" />
					</svg>
					<span>{session.meta.title}</span>
				</span>
			)}
		</span>
	);
}

/** The kinds' own colors (as in the CSS), for matches and events without one. */
const KIND_DEFAULT: Partial<Record<CalendarEntry["kind"], string>> = { match: "#a66fe0", event: "#4f8fd6" };

/** Preview, solid items: white or near-black text, whichever reads better on the item's color. */
function inkOn(color: string): string {
	if (!/^#?[0-9a-f]{6}$/i.test(color.trim())) return "#ffffff";
	return contrast("#ffffff", color) >= contrast("#16191c", color) ? "#ffffff" : "#16191c";
}

function weekTitle(first: Date, last: Date): string {
	const mon = (d: Date) => d.toLocaleDateString(undefined, { month: "short" });
	const start = first.getMonth() === last.getMonth() ? `${first.getDate()}` : `${first.getDate()} ${mon(first)}`;
	return `${start} – ${last.getDate()} ${mon(last)} ${last.getFullYear()}`;
}

export default function Calendar() {
	const library = useLibrary();
	const { calendarColors } = usePreferences();
	/** The color an item is drawn in, as a CSS custom property (none: its kind's default in CSS). */
	const colorStyle = (e: CalendarEntry) => {
		const c = entryColor(e, calendarColors);
		if (c) return { "--entry-kind": c, "--entry-on": inkOn(c) } as React.CSSProperties;
		// Matches and events without a color of their own: their kind's color.
		const kind = KIND_DEFAULT[e.kind];
		return kind ? ({ "--entry-on": inkOn(kind) } as React.CSSProperties) : undefined;
	};
	const navigate = useNavigate();
	const { openMenu } = useContextMenu();
	const jumpTo = (useLocation().state as { date?: string } | null)?.date;
	const today = toISODate(new Date());
	// The day the calendar is showing (its month, or its week).
	const [focus, setFocus] = useState<Date>(() => (jumpTo && parseISODate(jumpTo)) || new Date());
	const [mode, setModeState] = useState<"month" | "week">(() => {
		try {
			return localStorage.getItem(MODE_KEY) === "week" ? "week" : "month";
		} catch {
			return "month";
		}
	});
	const setMode = (next: "month" | "week") => {
		setModeState(next);
		try {
			localStorage.setItem(MODE_KEY, next);
		} catch {
			// Only remembered while the app is open.
		}
	};
	const month = { year: focus.getFullYear(), month: focus.getMonth() };
	const [team, setTeam] = useState<string>("all");
	const [editing, setEditing] = useState<(CalendarEntry & { isNew?: boolean }) | null>(null);
	const [removing, setRemoving] = useState<CalendarEntry | null>(null);
	const [pickPlan, setPickPlan] = useState(false);
	const [layingOut, setLayingOut] = useState<Plan | null>(null);
	const [dropDate, setDropDate] = useState<string | null>(null);

	const days =
		mode === "month"
			? monthGrid(month.year, month.month)
			: Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(focus), i));
	const teams = useMemo(
		() => [...new Set(library.calendar.map((e) => e.team).filter(Boolean))].sort(),
		[library.calendar],
	);
	// With many teams the filter lists the most used ten, then "Show all teams…".
	const TEAM_LIMIT = 10;
	const topTeams = useMemo(() => {
		const uses = new Map<string, number>();
		for (const e of library.calendar) if (e.team) uses.set(e.team, (uses.get(e.team) ?? 0) + 1);
		const top = [...uses.entries()]
			.sort((a, b) => b[1] - a[1])
			.slice(0, TEAM_LIMIT)
			.map(([t]) => t);
		return top.sort((a, b) => a.localeCompare(b));
	}, [library.calendar]);
	const [showAllTeams, setShowAllTeams] = useState(false);
	// How many items are in an item's weekly series (1 for a one-off).
	const seriesSize = (e: CalendarEntry) =>
		e.seriesId ? library.calendar.filter((x) => x.seriesId === e.seriesId).length : 1;
	// How many items a day shows in the month view before "+N more".
	const DAY_LIMIT = 4;
	// Preview branch: the calendar designs to compare.
	const monthLayout = usePreviewChoice("month");
	const itemVariant = usePreviewChoice("item");
	const evenMonth = mode === "month" && monthLayout === "even";
	// The even month's days are all the same height: how many pixels a day has
	// for its items, measured, so a full day shows what fits and "+N more".
	const gridRef = useRef<HTMLDivElement>(null);
	const [dayRoom, setDayRoom] = useState(0);
	useEffect(() => {
		const grid = gridRef.current;
		if (!grid || !evenMonth) return;
		const measure = () => {
			const day = grid.querySelector<HTMLElement>(".calendar__day");
			const date = grid.querySelector<HTMLElement>(".calendar__date");
			if (day) setDayRoom(day.clientHeight - (date?.offsetHeight ?? 22) - 14);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(grid);
		return () => observer.disconnect();
	}, [evenMonth]);
	const [showSessions, setShowSessionsState] = useState(() => {
		try {
			return localStorage.getItem("lineup.calendarSessions") !== "0";
		} catch {
			return true;
		}
	});
	const setShowSessions = (on: boolean) => {
		setShowSessionsState(on);
		try {
			localStorage.setItem("lineup.calendarSessions", on ? "1" : "0");
		} catch {
			// Only while the app is open.
		}
	};
	const [showDay, setShowDay] = useState<string | null>(null);
	// Several sports on one calendar: each session shows its sport's color,
	// and the sports can be shown one at a time.
	const sportOf = (e: CalendarEntry) => library.getSession(e.sessionId)?.header.sport;
	const sports = SPORTS.filter((sp) => library.calendar.some((e) => sportOf(e) === sp));
	const [sport, setSport] = useState<string>("all");
	// Matches and events have no sport: they stay whatever sport is shown.
	const entries = library.calendar.filter(
		(e) =>
			(team === "all" || e.team === team) &&
			(sport === "all" || e.kind !== "session" || sportOf(e) === sport),
	);
	const byDay = useMemo(() => {
		const map = new Map<string, CalendarEntry[]>();
		for (const e of entries) map.set(e.date, [...(map.get(e.date) ?? []), e]);
		return map;
	}, [entries]);
	const upcoming = sortEntries(entries.filter((e) => e.date >= today && statusOf(e, today) === "planned")).slice(0, 1);
	// The sidebar's month: the one shown (in the week view, the week's month).
	const monthPrefix = `${month.year}-${String(month.month + 1).padStart(2, "0")}-`;
	const inMonth = entries.filter((e) => e.date.startsWith(monthPrefix));
	const isThisMonth = today.startsWith(monthPrefix);
	const monthName = new Date(month.year, month.month, 1).toLocaleDateString(undefined, { month: "long" });
	const monthCounts = (["session", "match", "event"] as const).map((k) => ({
		kind: k,
		count: inMonth.filter((e) => e.kind === k).length,
	}));
	// Topics of the sessions on the calendar this month, the most used first.
	const monthTopics = useMemo(() => {
		const uses = new Map<string, number>();
		for (const e of inMonth) {
			const topics = library.getSession(e.sessionId)?.header.topics ?? [];
			for (const t of topics) uses.set(t, (uses.get(t) ?? 0) + 1);
		}
		return [...uses.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [inMonth.map((e) => e.id + e.sessionId).join(), library.sessions]);
	const title =
		mode === "month"
			? new Date(month.year, month.month, 1).toLocaleDateString(undefined, {
					month: "long",
					year: "numeric",
				})
			: weekTitle(days[0], days[6]);
	const shift = (by: number) =>
		setFocus((d) =>
			mode === "month" ? new Date(d.getFullYear(), d.getMonth() + by, 1) : addDays(d, 7 * by),
		);

	const editSession = (id: string) => navigate(`/session/${id}`, { state: { from: "/calendar" } });
	/** A session opens to its preview; one without drills has nothing to show, so it opens to edit. */
	const openSession = (id: string) =>
		library.getSession(id)?.blocks.some((b) => b.kind === "drill")
			? navigate(`/session/${id}/preview`, { state: { back: "/calendar", from: "/calendar" } })
			: editSession(id);
	const sessionTitle = (id: string) => library.getSession(id)?.meta.title ?? "Deleted session";
	/** What an entry is called: its session's title, "vs Riverside", or the event's name. */
	const entryTitle = (e: CalendarEntry) =>
		e.kind === "session"
			? e.label.trim() || library.getSession(e.sessionId)?.meta.title || "Practice"
			: eventTitle(e);
	// "Type above" was picked (updates-302).
	const newEntry = (date: string) =>
		setEditing({ ...createEntry("", date, { team: team === "all" ? "" : team }), isNew: true });
	const newEvent = (kind: "match" | "event", date: string) =>
		setEditing({ ...createEvent(kind, date, "", { team: team === "all" ? "" : team }), isNew: true });
	/** Clicking an entry: in the week view a session opens its preview; otherwise its details. */
	const openEntry = (entry: CalendarEntry) => {
		if (mode === "week" && entry.kind === "session" && library.getSession(entry.sessionId))
			openSession(entry.sessionId);
		else setEditing(entry);
	};


	/** Drag an entry onto another day to move it. */
	const startDrag = (e: ReactPointerEvent, entry: CalendarEntry) => {
		if (e.button !== 0) return;
		const start = { x: e.clientX, y: e.clientY };
		let dragging = false;
		const dayAt = (ev: PointerEvent) =>
			document
				.elementFromPoint(ev.clientX, ev.clientY)
				?.closest<HTMLElement>("[data-date]")?.dataset.date ?? null;
		const move = (ev: PointerEvent) => {
			if (!dragging && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 5) return;
			dragging = true;
			setDropDate(dayAt(ev));
		};
		const up = (ev: PointerEvent) => {
			window.removeEventListener("pointermove", move);
			window.removeEventListener("pointerup", up);
			setDropDate(null);
			if (!dragging) {
				// The week view shows the session's drills: a click opens its preview.
				// The month view opens the date's details (date, team, status).
				openEntry(entry);
				return;
			}
			const date = dayAt(ev);
			if (date && date !== entry.date) void library.updateEntry(entry.id, { date });
		};
		window.addEventListener("pointermove", move);
		window.addEventListener("pointerup", up);
	};

	const entryMenu = (entry: CalendarEntry): ContextMenuEntry[] => [
		{ label: "Edit…", onSelect: () => setEditing(entry) },
		...(entry.kind === "session"
			? ([
					{ label: "Preview session", disabled: !library.getSession(entry.sessionId), onSelect: () => openSession(entry.sessionId) },
					{ label: "Edit session", disabled: !library.getSession(entry.sessionId), onSelect: () => editSession(entry.sessionId) },
					"separator",
					// A session whose date has passed has run (or was canceled): it can't be planned any more.
					...(entry.date < toISODate(new Date())
						? (["done", "cancelled"] as const)
						: (["planned", "done", "cancelled"] as const)
					).map((s) => ({
						label: s === "done" ? "Mark as done" : s === "cancelled" ? "Mark as canceled" : "Mark as planned",
						checked: statusOf(entry) === s,
						onSelect: () => library.updateEntry(entry.id, { status: s }),
					})),
				] as ContextMenuEntry[])
			: [
					{
						label: entry.kind === "match" ? "Mark as canceled or postponed" : "Mark as canceled",
						checked: entry.status === "cancelled",
						onSelect: () =>
							library.updateEntry(entry.id, { status: entry.status === "cancelled" ? "planned" : "cancelled" }),
					},
				]),
		"separator",
		{
			label: "Copy to next week",
			onSelect: () =>
				library.addEntries([
					{
						...entry,
						id: createEntry("", "").id,
						date: toISODate(addDays(parseISODate(entry.date)!, 7)),
						status: "planned",
						log: "",
					},
				]),
		},
		"separator",
		{ label: "Remove from calendar", danger: true, onSelect: () => setRemoving(entry) },
	];


	return (
		<div className="calendar-view">
			<header className="topbar">
				<button type="button" className="back-button" onClick={() => navigate("/")}>
					<Icon name="chevronLeft" size={16} />
					Library
				</button>
				<span className="topbar__divider" aria-hidden="true" />
				<h1 className="calendar-view__title">Calendar</h1>
				<span className="topbar__spacer" />
				{teams.length > 0 && (
					<label className="sort">
						<span className="muted">Team</span>
						<select
							className="field__input"
							value={team}
							onChange={(e) => (e.target.value === "__show-all" ? setShowAllTeams(true) : setTeam(e.target.value))}
						>
							<option value="all">All teams</option>
							{(teams.length > TEAM_LIMIT
								? [...new Set([...topTeams, ...(team !== "all" ? [team] : [])])]
								: teams
							).map((t) => (
								<option key={t} value={t}>
									{t}
								</option>
							))}
							{teams.length > TEAM_LIMIT && <option value="__show-all">Show all {teams.length} teams…</option>}
						</select>
					</label>
				)}
				{sports.length > 1 && (
					<label className="sort">
						<span className="muted">Sport</span>
						<select className="field__input" value={sport} onChange={(e) => setSport(e.target.value)}>
							<option value="all">All sports</option>
							{sports.map((sp) => (
								<option key={sp} value={sp}>
									{SPORT_INFO[sp].name}
								</option>
							))}
						</select>
					</label>
				)}
				<button type="button" className="button" onClick={() => setPickPlan(true)}>
					<Icon name="plan" size={16} />
					Add a plan
				</button>
				<button type="button" className="button" onClick={() => newEvent("match", today)}>
					<Icon name="flag" size={16} />
					Add a match
				</button>
				<button type="button" className="button button--primary" onClick={() => newEntry(today)}>
					<Icon name="plus" size={16} />
					Add a practice
				</button>
			</header>

			{/* The season timeline is kept on the archive/season-timeline branch for now. */}
			<div className="calendar-view__body">
				<main className="calendar">
					<div className="calendar__head">
						<button type="button" className="icon-button" aria-label={mode === "month" ? "Previous month" : "Previous week"} onClick={() => shift(-1)}>
							<Icon name="chevronLeft" size={18} />
						</button>
						<h2>{title}</h2>
						<button type="button" className="icon-button" aria-label={mode === "month" ? "Next month" : "Next week"} onClick={() => shift(1)}>
							<Icon name="chevronRight" size={18} />
						</button>
						<button
							type="button"
							className="button button--small"
							onClick={() => {
								setFocus(new Date());
							}}
						>
							Today
						</button>
						<span className="topbar__spacer" />
						{itemVariant === "switch" && (
							<button
								type="button"
								className={`button button--small calendar__sessions${showSessions ? " is-on" : ""}`}
								aria-pressed={showSessions}
								title={showSessions ? "Hide each practice's session" : "Show each practice's session"}
								onClick={() => setShowSessions(!showSessions)}
							>
								Sessions
								<span className="calendar__sessions-switch" aria-hidden="true" />
							</button>
						)}
						<div className="segmented" role="radiogroup" aria-label="Show">
							{(["month", "week"] as const).map((m) => (
								<button
									key={m}
									type="button"
									role="radio"
									aria-checked={mode === m}
									className={`segmented__item${mode === m ? " is-active" : ""}`}
									onClick={() => setMode(m)}
								>
									{m === "month" ? "Month" : "Week"}
								</button>
							))}
						</div>
					</div>
					<div ref={gridRef} className={`calendar__grid calendar__grid--${mode}`} role="group" aria-label={title}>
						{WEEKDAYS.map((d) => (
							<div key={d} className="calendar__weekday">
								{d}
							</div>
						))}
						{days.map((day) => {
							const iso = toISODate(day);
							const all = sortEntries(byDay.get(iso) ?? []);
							// A busy day shows the first few and "+N more", which lists the whole day.
							let list =
								mode === "month" && !evenMonth && all.length > DAY_LIMIT ? all.slice(0, DAY_LIMIT - 1) : all;
							if (evenMonth && dayRoom > 0) {
								const height = (e: CalendarEntry) => {
									const s = itemVariant === "switch" && showSessions ? library.getSession(e.sessionId) : undefined;
									if (!s) return LINE_HEIGHT;
									return s.header.topics.length ? LINE_SESSION_HEIGHT + LINE_TOPICS_HEIGHT : LINE_SESSION_HEIGHT;
								};
								const total = all.reduce((sum, e) => sum + height(e), 0);
								if (total > dayRoom) {
									// What fits above the "+N more" line (at least one item).
									let used = MORE_HEIGHT;
									let n = 0;
									while (n < all.length && used + height(all[n]) <= dayRoom) used += height(all[n++]);
									list = all.slice(0, Math.max(1, n));
								}
							}
							const outside = mode === "month" && day.getMonth() !== month.month;
							return (
								<div
									key={iso}
									data-date={iso}
									className={`calendar__day${outside ? " is-outside" : ""}${iso === today ? " is-today" : ""}${dropDate === iso ? " is-drop" : ""}`}
									onClick={(e) => {
										if (e.target === e.currentTarget || (e.target as Element).classList.contains("calendar__date"))
											newEntry(iso);
									}}
									onContextMenu={(e) => {
										if ((e.target as Element).closest(".calendar__entry")) return;
										openMenu(e, [
											{ label: "Add a practice here…", onSelect: () => newEntry(iso) },
											{ label: "Add a match here…", onSelect: () => newEvent("match", iso) },
											{ label: "Add an event here…", onSelect: () => newEvent("event", iso) },
											"separator",
											{ label: "Add a plan…", onSelect: () => setPickPlan(true) },
										]);
									}}
								>
									<span className="calendar__date">{day.getDate()}</span>
									{list.map((e) => (
										<button
											key={e.id}
											type="button"
											className={`calendar__entry calendar__entry--${e.kind}${
												e.kind === "session"
													? ` calendar__entry--${statusOf(e, today)}`
													: e.status === "cancelled"
														? " calendar__entry--canceled"
														: ""
											}`}
											data-past={e.kind !== "session" && e.date < today ? "" : undefined}
											// With several teams, each team's color runs down the side.
											style={colorStyle(e)}
											title={[
												[
													entryTitle(e),
													e.team,
													e.location,
													e.kind === "session"
														? STATUS_LABEL[statusOf(e, today)]
														: e.status === "cancelled"
															? "Canceled"
															: e.kind === "match"
																? e.away ? "Away" : "Home"
																: "",
												]
													.filter(Boolean)
													.join(" · "),
												mode === "week" && e.kind === "session" ? "Click to preview, right-click to edit" : "",
											]
												.filter(Boolean)
												.join("\n")}
											onPointerDown={(ev) => startDrag(ev, e)}
											onKeyDown={(ev) => {
												if (ev.key === "Enter" || ev.key === " ") {
													ev.preventDefault();
													openEntry(e);
												}
											}}
											onContextMenu={(ev) => openMenu(ev, entryMenu(e))}
										>
											{sports.length > 1 && sportOf(e) && (
												<span
													className="sport-swatch"
													style={{ background: SURFACES[sportOf(e)!].floor }}
													title={SPORT_INFO[sportOf(e)!].name}
												/>
											)}
											{evenMonth ? (
												<EntryLine
													entry={e}
													title={entryTitle(e)}
													done={e.kind === "session" && statusOf(e, today) === "done"}
													showSession={itemVariant === "switch" && showSessions}
												/>
											) : itemVariant !== "current" ? (
												<EntryCardNew
													entry={e}
													title={entryTitle(e)}
													done={e.kind === "session" && statusOf(e, today) === "done"}
													variant={itemVariant}
													showSessions={showSessions}
													week={mode === "week"}
												/>
											) : (
												<>
													<EntryCard entry={e} title={entryTitle(e)} done={e.kind === "session" && statusOf(e, today) === "done"} />
													{mode === "week" &&
														(e.kind === "session" && library.getSession(e.sessionId) ? (
															<WeekEntryDetails entry={e} />
														) : (
															<span className="calendar__entry-meta">
																{[
																	e.kind === "match" ? (e.away ? "Away" : "Home") : "",
																	e.kind === "match" && library.getBoard(e.boardId) ? "Formation" : "",
																	e.kind !== "session" && library.getSession(e.sessionId) ? library.getSession(e.sessionId)!.meta.title : "",
																	e.team,
																	e.location,
																]
																	.filter(Boolean)
																	.join(" · ")}
															</span>
														))}
												</>
											)}
										</button>
									))}
									{list.length < all.length && (
										<button
											type="button"
											className="calendar__day-more"
											onClick={() => setShowDay(iso)}
											title="Show everything on this day"
										>
											+{all.length - list.length} more
										</button>
									)}
								</div>
							);
						})}
					</div>
					<div className="calendar__legend" aria-label="Key">
						<span>
							<span className="calendar__swatch calendar__swatch--planned" style={calendarColors.session || KIND_COLORS.session ? ({ "--entry-kind": calendarColors.session || KIND_COLORS.session } as React.CSSProperties) : undefined} />
							Practice · planned
						</span>
						<span>
							<span className="calendar__swatch calendar__swatch--done" />
							<Icon name="check" size={12} /> Ran
						</span>
						<span>
							<span className="calendar__swatch calendar__swatch--match" style={calendarColors.match || KIND_COLORS.match ? ({ "--entry-kind": calendarColors.match || KIND_COLORS.match } as React.CSSProperties) : undefined} />
							Match
						</span>
						<span>
							<span className="calendar__swatch calendar__swatch--event" style={calendarColors.event || KIND_COLORS.event ? ({ "--entry-kind": calendarColors.event || KIND_COLORS.event } as React.CSSProperties) : undefined} />
							Event
						</span>
					</div>
				</main>
				<CalendarSidebar
					next={upcoming[0]}
					title={entryTitle}
					getSession={library.getSession}
					getBoard={library.getBoard}
					onOpen={setEditing}
					onPreview={openSession}
					onEdit={editSession}
					monthName={monthName}
					isThisMonth={isThisMonth}
					counts={monthCounts}
					topics={monthTopics}
					monthHasSessions={inMonth.some((e) => e.sessionId)}
				/>
			</div>

			{showDay && (
				<ShowAllDialog
					title={longDay(showDay)}
					items={sortEntries(byDay.get(showDay) ?? [])}
					itemKey={(e) => e.id}
					itemText={(e) => [entryTitle(e), e.team, e.location].join(" ")}
					searchPlaceholder="Search this day"
					empty="Nothing on this day."
					renderItem={(e) => (
						<span className={`show-all__entry show-all__entry--${e.kind}`} style={colorStyle(e)}>
							<span className="show-all__time mono">{e.time ? showTime(e.time, uses12Hours()) : "TBD"}</span>
							<span className="show-all__text">{entryTitle(e)}</span>
							<span className="show-all__meta muted">
								{[
									e.kind === "match" ? (e.away ? "Away" : "Home") : e.kind === "event" ? "Event" : STATUS_LABEL[statusOf(e, today)],
									e.team,
									e.location,
								]
									.filter(Boolean)
									.join(" · ")}
							</span>
						</span>
					)}
					onPick={(e) => {
						setShowDay(null);
						openEntry(e);
					}}
					onClose={() => setShowDay(null)}
				/>
			)}
			{showAllTeams && (
				<ShowAllDialog
					title="Show one team"
					items={["all", ...teams]}
					itemKey={(t) => t}
					itemText={(t) => (t === "all" ? "All teams" : t)}
					renderItem={(t) => (
						<span className={`show-all__text${t === team ? " is-current" : ""}`}>{t === "all" ? "All teams" : t}</span>
					)}
					searchPlaceholder="Search teams"
					onPick={(t) => {
						setTeam(t);
						setShowAllTeams(false);
					}}
					onClose={() => setShowAllTeams(false)}
				/>
			)}
			{editing && (
				<ItemDialog
					key={editing.id}
					entry={editing}
					sportFilter={sport}
					onClose={() => setEditing(null)}
					onSave={(list) =>
						editing.isNew ? library.addEntries(list) : library.updateEntry(list[0].id, list[0])
					}
					onRemove={() => {
						setRemoving(editing);
						setEditing(null);
					}}
					onPreviewSession={openSession}
				/>
			)}
			{removing && seriesSize(removing) > 1 && (
				<RemoveSeriesDialog
					title={entryTitle(removing)}
					day={parseISODate(removing.date)?.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }) ?? removing.date}
					count={seriesSize(removing)}
					following={library.calendar.filter((e) => e.seriesId === removing.seriesId && e.date >= removing.date).length}
					onRemove={(scope) => {
						void library.removeEntries(seriesIds(library.calendar, removing, scope));
						setRemoving(null);
					}}
					onClose={() => setRemoving(null)}
				/>
			)}
			<ConfirmDialog
				open={removing !== null && seriesSize(removing) <= 1}
				title="Remove from calendar"
				message={`Take “${removing ? entryTitle(removing) : ""}” off ${removing ? describeDay(removing.date) : ""}?${removing?.kind === "session" ? " The session stays in your library." : ""}`}
				confirmLabel="Remove"
				danger
				onConfirm={() => removing && library.removeEntries([removing.id])}
				onClose={() => setRemoving(null)}
			/>
			{pickPlan && (
				<PickPlanDialog
					plans={library.plans}
					onClose={() => setPickPlan(false)}
					onPick={(p) => {
						setPickPlan(false);
						setLayingOut(p);
					}}
				/>
			)}
			{layingOut && (
				<PlanToCalendarDialog
					plan={layingOut}
					open
					onClose={() => setLayingOut(null)}
					onConfirm={async (list, first) => {
						await library.addEntries(list);
						setFocus(parseISODate(first)!);
					}}
				/>
			)}
		</div>
	);
}
