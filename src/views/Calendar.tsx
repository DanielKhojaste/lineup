import { isSport, Sport, SPORT_INFO, SPORTS } from "../model/sports";
import TeamField from "../components/ui/TeamField";
import { SportIcon } from "../components/SportIcon";
import { Menu } from "../components/ui/Menu";
import TimeField from "../components/ui/TimeField";
import { SURFACES } from "../components/board/Pitch";
import React, { PointerEvent as ReactPointerEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { truncate } from "../utils/text";
import { useTheme } from "../theme/ThemeProvider";
import BoardPreview from "../components/board/BoardPreview";
import SessionPicker from "../components/session/SessionPicker";
import { useLibrary } from "../state/LibraryContext";
import { focusView } from "../model/focusView";


const STATUS_LABEL: Record<EntryStatus, string> = {
	planned: "Planned",
	done: "Done",
	cancelled: "Canceled",
};

/** "Thursday, November 19": a day in full, for messages about one item. */
function dayInFull(iso: string): string {
	return parseISODate(iso)?.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }) ?? iso;
}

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
/** A shape for each kind, in place of the PRACTICE / MATCH / EVENT label. */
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
				<>
					<path className="kind-mark__pole" d="M3 11 V1.5" />
					<path d="M3 2 H9.5 L8 4.25 L9.5 6.5 H3 Z" />
				</>
			) : (
				<circle cx="6" cy="6" r="4" />
			)}
		</svg>
	);
}

const KIND_NAME: Record<CalendarEntry["kind"], string> = { session: "Practice", match: "Match", event: "Event" };

/**
 * The drills an item shows, in order: drill blocks whose board is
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

/** The month: an item as one line, its shape, time and name (and its session under it with Sessions on). */
function EntryLine({
	entry,
	title,
	done,
	showSession,
	sport,
}: {
	entry: CalendarEntry;
	title: string;
	done: boolean;
	/** The header's Sessions switch is on: the session under the line. */
	showSession: boolean;
	/** The practice's sport, when the calendar has more than one (next to its shape). */
	sport?: Sport;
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
				{sport && <SportIcon sport={sport} size={11} title className="calendar__entry-sport" />}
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

/**
 * A calendar item in the week: its kind's shape, the time (Home or Away for a
 * match), the name, then the team and place. With the header's Sessions switch
 * on, a practice also shows its session: the first drill zoomed in on what's on
 * it, and the first three drills by name and minutes (no warm-ups or
 * cool-downs). Clicking it does what clicking the item does.
 */
function EntryCardNew({
	entry,
	title,
	done,
	showSessions,
	sport,
}: {
	entry: CalendarEntry;
	title: string;
	done: boolean;
	showSessions: boolean;
	/** The practice's sport, when the calendar has more than one. */
	sport?: Sport;
}) {
	const library = useLibrary();
	const session = library.getSession(entry.sessionId);
	const time = entry.time ? showTime(entry.time, uses12Hours()) : "TBD";
	const top = [time, entry.kind === "match" ? (entry.away ? "Away" : "Home") : ""].filter(Boolean).join(" · ");
	const team = entry.team || session?.header.team || "";
	const meta = [team, entry.location].filter(Boolean).join(", ");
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
				{sport && <SportIcon sport={sport} size={11} title className="calendar__entry-sport" />}
				<span className="visually-hidden">{KIND_NAME[entry.kind]}: </span>
				{done && <Icon name="check" size={10} />}
				<span>{top}</span>
				{showSessions && minutes > 0 && <span className="entry-new__length">{formatMinutes(minutes)}</span>}
			</span>
			<span className="calendar__entry-title entry-new__title">{title}</span>
			{(meta || (showSessions && session && named)) && (
				<span className="entry-new__meta">
					{[meta, showSessions && session && named ? session.meta.title : ""].filter(Boolean).join(" · ")}
				</span>
			)}
			{showSessions && session && shown.length > 0 && (
				<span className="entry-new__session">
					{first && zoom && <BoardPreview board={first} view={zoom} className="entry-new__zoom" decorative />}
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
		</span>
	);
}

/** The kinds' own colors (as in the CSS), for matches and events without one. */
const KIND_DEFAULT: Partial<Record<CalendarEntry["kind"], string>> = { match: "#a66fe0", event: "#75aeee" };

/**
 * An item's fill: its color, nudged lighter (under dark text) or darker (under
 * white text) just enough for the text to read easily (7:1), so a mid-tone like
 * a medium blue, or a theme's own color, stays readable in every theme.
 */
function readableFill(color: string, ink: string): string {
	if (!/^#?[0-9a-f]{6}$/i.test(color.trim())) return color;
	if (contrast(ink, color) >= 7) return color;
	// Only the lightness moves (hue and saturation stay), so the color stays vivid.
	const [h, s, l] = toHsl(color);
	const step = ink === "#ffffff" ? -0.02 : 0.02;
	for (let next = l + step; next > 0.05 && next < 0.95; next += step) {
		const fill = fromHsl(h, Math.min(1, s * 1.05), next);
		if (contrast(ink, fill) >= 7) return fill;
	}
	return ink === "#ffffff" ? "#16191c" : "#ffffff";
}

function toHsl(hex: string): [number, number, number] {
	const v = hex.replace("#", "");
	const [r, g, b] = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255);
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const l = (max + min) / 2;
	if (max === min) return [0, 0, l];
	const d = max - min;
	const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
	const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) / 6 : max === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6;
	return [h, s, l];
}

function fromHsl(h: number, s: number, l: number): string {
	const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
	const p = 2 * l - q;
	const channel = (t: number) => {
		if (t < 0) t += 1;
		if (t > 1) t -= 1;
		const c = t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
		return Math.round(c * 255).toString(16).padStart(2, "0");
	};
	return `#${channel(h + 1 / 3)}${channel(h)}${channel(h - 1 / 3)}`;
}

/** Solid items: white or near-black text, whichever reads better on the item's color. */
function inkOn(color: string): string {
	if (!/^#?[0-9a-f]{6}$/i.test(color.trim())) return "#ffffff";
	return contrast("#ffffff", color) >= contrast("#16191c", color) ? "#ffffff" : "#16191c";
}

/** A team's sports as icons (most teams play one). */
function TeamSportIcons({ sports }: { sports: Sport[] }) {
	if (!sports.length) return null;
	return (
		<span className="team-sports" title={sports.map((s) => SPORT_INFO[s].name).join(", ")}>
			{sports.map((s) => (
				<SportIcon key={s} sport={s} size={14} />
			))}
		</span>
	);
}

function weekTitle(first: Date, last: Date): string {
	const mon = (d: Date) => d.toLocaleDateString(undefined, { month: "short" });
	const start = first.getMonth() === last.getMonth() ? `${first.getDate()}` : `${first.getDate()} ${mon(first)}`;
	return `${start} – ${last.getDate()} ${mon(last)} ${last.getFullYear()}`;
}

export default function Calendar() {
	const library = useLibrary();
	const { calendarColors } = usePreferences();
	const { theme } = useTheme();
	/** The color an item is drawn in, as a CSS custom property (none: its kind's default in CSS). */
	const colorStyle = (e: CalendarEntry) => {
		const c = entryColor(e, calendarColors);
		// Without a color of their own: the kind's color (a practice: the theme's).
		const shown = c || KIND_DEFAULT[e.kind] || (e.kind === "session" ? theme.accent : "");
		if (!shown) return undefined;
		const ink = inkOn(shown);
		return {
			...(c ? { "--entry-kind": c } : {}),
			// The item's fill: its color, a little lighter or darker if the text needs it.
			"--entry-fill": readableFill(shown, ink),
			"--entry-on": ink,
			// Boxes and bubbles inside an item: darker under white text, lighter under dark text.
			"--entry-shade": ink === "#ffffff" ? "rgb(0 0 0 / 0.2)" : "rgb(255 255 255 / 0.3)",
		} as React.CSSProperties;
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
	// The month: every week the same height, filling the window.
	const evenMonth = mode === "month";
	// The month's days are all the same height. A full day shows what fits and
	// "+N more": every item is drawn, then each day is measured (before anything
	// is painted) and cut to what fits, so it's right at any size, any interface
	// size and with sessions shown or not. Measured again when the grid resizes.
	const gridRef = useRef<HTMLDivElement>(null);
	const [fits, setFits] = useState<Record<string, number> | null>(null);
	const [gridSize, setGridSize] = useState(0);
	useEffect(() => {
		const grid = gridRef.current;
		if (!grid || !evenMonth) return;
		const observer = new ResizeObserver(() => setGridSize((n) => n + 1));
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
	/** The sports a team plays: as saved with the team, else those of its practices here. */
	const teamSports = (name: string): Sport[] => {
		const saved = library.teamSports[name];
		if (saved?.length) return saved;
		return SPORTS.filter((sp) => library.calendar.some((e) => e.team === name && sportOf(e) === sp));
	};
	// Matches and events have no sport: they stay whatever sport is shown.
	const entries = library.calendar.filter(
		(e) =>
			(team === "all" || e.team === team) &&
			(sport === "all" || e.kind !== "session" || sportOf(e) === sport),
	);
	// Anything that changes what's drawn or the room for it: draw every item again, then measure.
	useLayoutEffect(() => {
		setFits(null);
	}, [library.calendar, team, sport, focus, mode, showSessions, gridSize, library.sessions]);
	useLayoutEffect(() => {
		const grid = gridRef.current;
		if (fits !== null || !grid || !evenMonth) return;
		const next: Record<string, number> = {};
		for (const day of grid.querySelectorAll<HTMLElement>(".calendar__day")) {
			const items = [...day.querySelectorAll<HTMLElement>(":scope > .calendar__entry")];
			if (!items.length) continue;
			const style = getComputedStyle(day);
			const rect = day.getBoundingClientRect();
			// Positions on screen, sizes in CSS pixels: with the interface size as CSS zoom they differ.
			const scale = day.offsetHeight ? rect.height / day.offsetHeight : 1;
			const bottom = rect.top + (day.clientTop + day.clientHeight - parseFloat(style.paddingBottom || "0")) * scale;
			if (items[items.length - 1].getBoundingClientRect().bottom <= bottom + 0.5) continue;
			// Room for the "+N more" line (about one line of small text).
			const room = bottom - parseFloat(style.fontSize || "14") * 1.7 * scale;
			let n = 0;
			while (n < items.length && items[n].getBoundingClientRect().bottom <= room + 0.5) n++;
			next[day.dataset.date ?? ""] = Math.max(1, n);
		}
		setFits(next);
	}, [fits, evenMonth]);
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
					<div className="sort">
						<span className="muted">Team</span>
						<Menu
							label="Show one team"
							buttonClassName="field__input select-button"
							align="end"
							button={
								<>
									{team !== "all" && <TeamSportIcons sports={teamSports(team)} />}
									<span className="select-button__text">{team === "all" ? "All teams" : team}</span>
									<Icon name="chevronDown" size={14} />
								</>
							}
							items={[
								{ label: "All teams", current: team === "all", onSelect: () => setTeam("all") },
								...(teams.length > TEAM_LIMIT
									? [...new Set([...topTeams, ...(team !== "all" ? [team] : [])])]
									: teams
								).map((t) => ({
									label: t,
									current: t === team,
									icon: <TeamSportIcons sports={teamSports(t)} />,
									onSelect: () => setTeam(t),
								})),
								...(teams.length > TEAM_LIMIT
									? [{ label: `Show all ${teams.length} teams…`, onSelect: () => setShowAllTeams(true) }]
									: []),
							]}
						/>
					</div>
				)}
				{sports.length > 1 && (
					<div className="sort">
						<span className="muted">Sport</span>
						<Menu
							label="Show one sport"
							buttonClassName="field__input select-button"
							align="end"
							button={
								<>
									{isSport(sport) && <SportIcon sport={sport} size={14} />}
									<span className="select-button__text">{isSport(sport) ? SPORT_INFO[sport].name : "All sports"}</span>
									<Icon name="chevronDown" size={14} />
								</>
							}
							items={[
								{ label: "All sports", current: sport === "all", onSelect: () => setSport("all") },
								...sports.map((sp) => ({
									label: SPORT_INFO[sp].name,
									current: sp === sport,
									icon: <SportIcon sport={sp} size={14} />,
									onSelect: () => setSport(sp),
								})),
							]}
						/>
					</div>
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
							const fit = evenMonth ? fits?.[iso] : undefined;
							const list = fit !== undefined && fit < all.length ? all.slice(0, fit) : all;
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
											{evenMonth ? (
												<EntryLine
													entry={e}
													title={entryTitle(e)}
													done={e.kind === "session" && statusOf(e, today) === "done"}
													showSession={showSessions}
													sport={sports.length > 1 ? sportOf(e) : undefined}
												/>
											) : (
												<EntryCardNew
													entry={e}
													title={entryTitle(e)}
													done={e.kind === "session" && statusOf(e, today) === "done"}
													showSessions={showSessions}
													sport={sports.length > 1 ? sportOf(e) : undefined}
												/>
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
						<span className={`show-all__team${t === team ? " is-current" : ""}`}>
							{t !== "all" && <TeamSportIcons sports={teamSports(t)} />}
							<span className="show-all__text">{t === "all" ? "All teams" : t}</span>
						</span>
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
					title={truncate(entryTitle(removing), 40)}
					day={dayInFull(removing.date)}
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
				message={`Remove “${removing ? truncate(entryTitle(removing), 40) : ""}” from ${removing ? dayInFull(removing.date) : ""}?${removing?.kind === "session" ? " The session stays in your library." : ""}`}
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
