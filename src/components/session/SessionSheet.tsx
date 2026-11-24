import { BOARD_TYPE_LABELS } from "../../model/board";
import { progressionBoard, progressionsOf } from "../../model/progressions";
import { getPreviewChoice } from "../../preview/designs";
import { focusView } from "../../model/focusView";
import {
	blockStages,
	blockTimes,
	formatMinutes,
	playersText,
	Session,
	SessionBlock,
	sessionMinutes,
	sessionTitle,
} from "../../model/session";
import { SPORT_INFO } from "../../model/sports";
import { Board } from "../../model/types";
import BoardPreview from "../board/BoardPreview";

/** A part of the session's color on the sheet, from its name ("Warm-up 1", "Main", "Scrimmage"…). */
function stageTone(stage: string, block: SessionBlock): string {
	if (block.kind === "break") return "break";
	const s = stage.toLowerCase();
	if (/warm|activation|prep/.test(s)) return "warm";
	if (/cool|talk|stretch|debrief/.test(s)) return "cool";
	if (/formation|line-?up|shape|set piece/.test(s)) return "formation";
	if (/game|scrimmage|match|small-sided|ssg/.test(s)) return "game";
	if (block.kind === "drill" || /main|activity|technical|tactical|skill|drill/.test(s)) return "main";
	return "other";
}

/**
 * The summary keeps a drill beside its diagram: at most this many coaching
 * points (and progressions), then "+3 more in Session details".
 */
const SUMMARY_POINTS = 5;

/** The timeline names a block only when it's at least this share of the session (about 46 px on the page: a few letters and "…"). */
const MIN_LABEL_SHARE = 0.065;

/** "Warm-up 1" → "Warm-up": the part's name without its number. */
const stageName = (stage: string) => stage.replace(/\s+\d+$/, "");

/**
 * The session sheet (the summary): a header with the facts, a timeline of
 * the whole session colored by part, then each drill with its diagram zoomed
 * to the area it uses, what happens and its focus points as tick boxes, the
 * other blocks as short rows, and room for notes. Printed, saved as PDF and
 * exported as an image from the same layout. The ink saver draws the pitches
 * white, for home printers.
 */
/**
 * The minutes under the timeline: where each block starts, leaving out any too
 * close to the one before or to "0" and the end ("70" beside "71 min").
 */
export function axisTicks(starts: { id: string; at: number }[], minutes: number): { id: string; at: number }[] {
	const shown: { id: string; at: number }[] = [];
	let last = 0;
	for (const t of starts) {
		const f = t.at / minutes;
		if (t.at <= 0 || f - last / minutes < 0.06 || f > 0.9) continue;
		shown.push(t);
		last = t.at;
	}
	return shown;
}

/** Summary: the whole session, usually on one page. Details: an outline, then a page per drill. */
export type SheetLayout = "summary" | "details";

export function SessionSheetContent({
	session,
	getBoard,
	ink = false,
	layout = "summary",
}: {
	session: Session;
	getBoard: (id: string) => Board | undefined;
	ink?: boolean;
	layout?: SheetLayout;
}) {
	const { header } = session;
	const times = blockTimes(session);
	const stages = blockStages(session, (id) => getBoard(id)?.notes.stage ?? "");
	const minutes = sessionMinutes(session);
	const players = playersText(header.playersMin, header.playersMax);
	const facts = (
		[
			["Time", minutes ? formatMinutes(minutes) : ""],
			["Players", players],
			["Area", header.area],
			["Equipment", header.equipment],
		] as [string, string][]
	).filter(([, v]) => v);
	const timed = session.blocks.map((b, i) => ({ b, i })).filter(({ b }) => b.minutes > 0);

	return (
		<div className={`sheet sheet--${layout}${ink ? " sheet--ink" : ""}`}>
			<div className="sheet__part sheet__head">
				<h1 className="sheet__title">{sessionTitle(session)}</h1>
				<div className="sheet__sub">
					{[header.team, SPORT_INFO[header.sport].name].filter(Boolean).join(" · ")}
				</div>
				{facts.length > 0 && (
					<div className="sheet__facts">
						{facts.map(([label, value]) => (
							<span key={label}>
								<b>{label}</b>
								{value}
							</span>
						))}
					</div>
				)}
				{header.topics.length > 0 && (
					<div className="sheet__topics">
						{header.topics.map((t) => (
							<span key={t} className="sheet__pill">
								{t}
							</span>
						))}
					</div>
				)}
				{header.description && <p className="sheet__description">{header.description}</p>}
				{minutes > 0 && (
					<>
						<div className="sheet__timeline" aria-label="Timeline">
							{timed.map(({ b, i }) => (
								<span
									key={b.id}
									className={`sheet__tl sheet__tl--${stageTone(stages[i], b)}`}
									// Exactly its share of the session, so the minutes under it line up with its edges.
									style={{ width: `${(b.minutes / minutes) * 100}%` }}
								>
									{/* A name only where a few letters fit (then "…"); a sliver of a block stays plain. */}
									{b.kind !== "break" && b.minutes / minutes >= MIN_LABEL_SHARE && (
										<span className="sheet__tl-name">
											{b.kind === "drill"
												? (getBoard(b.boardId)?.meta.title ?? stageName(stages[i]))
												: b.label || stageName(stages[i])}
										</span>
									)}
								</span>
							))}
						</div>
						<div className="sheet__axis">
							<span>0</span>
							{axisTicks(
								timed.filter(({ b }) => b.kind !== "break").map(({ b, i }) => ({ id: b.id, at: times[i].from })),
								minutes,
							).map(({ id, at }) => (
								<span key={id} style={{ left: `${(at / minutes) * 100}%` }}>
									{at}
								</span>
							))}
							<span className="sheet__axis-end">{minutes} min</span>
						</div>
					</>
				)}
			</div>

			{layout === "details" ? (
				<DetailsPages session={session} getBoard={getBoard} ink={ink} times={times} stages={stages} />
			) : (
				<SummaryBlocks session={session} getBoard={getBoard} ink={ink} times={times} stages={stages} />
			)}

			{layout === "summary" && (
				<div className="sheet__part sheet__notes">
					<div className="sheet__label">Notes</div>
					<div className="sheet__lines">
						<span />
						<span />
						<span />
					</div>
					<div className="sheet__made">Made with Lineup</div>
				</div>
			)}
		</div>
	);
}

interface PartsProps {
	session: Session;
	getBoard: (id: string) => Board | undefined;
	ink: boolean;
	times: { from: number; to: number }[];
	stages: string[];
}

/** The stage's colored tag ("Warm-up", "Break"…). */
function StageTag({ block, stage }: { block: SessionBlock; stage: string }) {
	return (
		<span className={`sheet__stage sheet__stage--${stageTone(stage, block)}`}>
			{block.kind === "break" ? "Break" : stageName(stage)}
		</span>
	);
}

/** A block that isn't a drill (a talk, a break…): its name and notes. */
function blockName(block: SessionBlock, stage: string): string {
	if (block.kind === "drill") return "";
	return block.kind === "custom" ? block.label.trim() || stageName(stage) : block.label.trim() || "Break";
}

/** The summary: each drill beside its diagram, the other blocks as short rows. */
function SummaryBlocks({ session, getBoard, ink, times, stages }: PartsProps) {
	const design = getPreviewChoice("progressions");
	return (
		<>
			{session.blocks.map((block, i) => {
				const t = times[i];
				const when = `${t.from}–${t.to} min`;
				const tone = stageTone(stages[i], block);
				const tag = (
					<span className={`sheet__stage sheet__stage--${tone}`}>
						{block.kind === "break" ? "Break" : stageName(stages[i])}
					</span>
				);
				if (block.kind !== "drill") {
					const name =
						block.kind === "custom"
							? block.label.trim() || stageName(stages[i])
							: block.label.trim() || "Break";
					return (
						<div key={block.id} className={`sheet__part sheet__row sheet__row--${tone}`}>
							<div className="sheet__row-head">
								{block.kind === "custom" && block.stage.trim() ? tag : null}
								<strong>{name}</strong>
								<span className="sheet__row-when">
									{when} · {formatMinutes(block.minutes)}
								</span>
							</div>
							{block.notes && <p className="sheet__row-notes">{block.notes}</p>}
						</div>
					);
				}
				const board = getBoard(block.boardId);
				const notes = board?.notes;
				const points = notes?.coachingPoints.filter(Boolean) ?? [];
				// (Preview) Drawn progressions get pictures; in design B a drawn line isn't listed again.
				const progressions = board ? progressionsOf(board) : [];
				const variations = (notes?.variations.filter(Boolean) ?? []).filter(
					(v) => design === "tabs" || !progressions.some((p) => p.title === v),
				);
				const mini = (
					[
						["Players", notes?.players],
						["Area", notes?.area],
						["Equipment", notes?.equipment],
					] as [string, string | undefined][]
				).filter(([, v]) => v);
				return (
					<div key={block.id} className="sheet__part sheet__drill">
						<div className="sheet__diagram">
							{board && <BoardPreview board={board} view={focusView(board)} ink={ink} />}
						</div>
						<div className="sheet__drill-text">
							<div className="sheet__when">
								{tag}
								{when} · {formatMinutes(block.minutes)}
							</div>
							<div className="sheet__name">
								{board?.meta.title ?? "Missing drill"}
								{board && <span className="sheet__type"> · {BOARD_TYPE_LABELS[board.meta.type].one}</span>}
							</div>
							{mini.length > 0 && (
								<div className="sheet__mini">
									{mini.map(([label, value]) => (
										<span key={label}>
											<b>{label}</b> {value}
										</span>
									))}
								</div>
							)}
							{notes?.description && <p className="sheet__text">{notes.description}</p>}
							{points.length > 0 && (
								<ul className="sheet__ticks">
									{points.slice(0, SUMMARY_POINTS).map((p, j) => (
										<li key={j}>{p}</li>
									))}
									{points.length > SUMMARY_POINTS && (
										<li className="sheet__more">+{points.length - SUMMARY_POINTS} more in Session details</li>
									)}
								</ul>
							)}
														{board && progressions.length > 0 && (
								<div className="sheet__then">
									{progressions.map((p) => {
										const pb = progressionBoard(board, p);
										return (
											<div key={p.id} className="sheet__then-item">
												<BoardPreview board={pb} view={focusView(pb)} ink={ink} />
												<span>
													Then: {p.title}
													{p.duration && ` (${p.duration})`}
												</span>
											</div>
										);
									})}
								</div>
							)}
							{variations.length > 0 && (
								<>
									<div className="sheet__label">{design === "tabs" ? "Variations" : "Progressions"}</div>
									<ul className="sheet__list">
										{variations.slice(0, SUMMARY_POINTS).map((v, j) => (
											<li key={j}>{v}</li>
										))}
										{variations.length > SUMMARY_POINTS && (
											<li className="sheet__more">+{variations.length - SUMMARY_POINTS} more in Session details</li>
										)}
									</ul>
								</>
							)}
							{block.notes && (
								<p className="sheet__text">
									<b>Notes:</b> {block.notes}
								</p>
							)}
						</div>
					</div>
				);
			})}
		</>
	);
}

/**
 * Session Details: after the head, an outline of every block (drills with the
 * page they're on), then each drill on a page of its own: a large diagram,
 * what happens, its coaching points as tick boxes, progressions, and room for
 * notes. Same style as the summary.
 */
function DetailsPages({ session, getBoard, ink, times, stages }: PartsProps) {
	const design = getPreviewChoice("progressions");
	const drills = session.blocks.map((b, i) => ({ b, i })).filter(({ b }) => b.kind === "drill");
	const pageOf = new Map(drills.map(({ b }, n) => [b.id, n + 2]));
	return (
		<>
			<div className="sheet__part sheet__outline">
				<div className="sheet__label">Session outline</div>
				<ol className="sheet__outline-list">
					{session.blocks.map((block, i) => {
						const board = block.kind === "drill" ? getBoard(block.boardId) : undefined;
						return (
							<li key={block.id} className={`sheet__outline-row sheet__row--${stageTone(stages[i], block)}`}>
								<span className="sheet__outline-when">
									{times[i].from}–{times[i].to}
								</span>
								<StageTag block={block} stage={stages[i]} />
								<span className="sheet__outline-name">
									{block.kind === "drill" ? (board?.meta.title ?? "Missing drill") : blockName(block, stages[i])}
									{block.kind !== "drill" && block.notes && (
										<span className="sheet__outline-notes"> · {block.notes}</span>
									)}
								</span>
								<span className="sheet__outline-min">{formatMinutes(block.minutes)}</span>
								<span className="sheet__outline-page">
									{block.kind === "drill" ? `p. ${pageOf.get(block.id)}` : ""}
								</span>
							</li>
						);
					})}
				</ol>
			</div>
			<div className="sheet__part sheet__notes">
				<div className="sheet__label">Notes</div>
				<div className="sheet__lines">
					<span />
					<span />
					<span />
					<span />
				</div>
			</div>

			{drills.map(({ b: block, i }, n) => {
				if (block.kind !== "drill") return null;
				const t = times[i];
				const board = getBoard(block.boardId);
				const notes = board?.notes;
				const points = notes?.coachingPoints.filter(Boolean) ?? [];
				// (Preview) Drawn progressions get pictures; in design B a drawn line isn't listed again.
				const progressions = board ? progressionsOf(board) : [];
				const variations = (notes?.variations.filter(Boolean) ?? []).filter(
					(v) => design === "tabs" || !progressions.some((p) => p.title === v),
				);
				const mini = (
					[
						["Players", notes?.players],
						["Area", notes?.area],
						["Equipment", notes?.equipment],
					] as [string, string | undefined][]
				).filter(([, v]) => v);
				return (
					<div key={block.id} className="sheet__part sheet__page" data-new-page="">
						<div className="sheet__page-top">
							<span>{sessionTitle(session)}</span>
							<span>
								Drill {n + 1} of {drills.length} · p. {n + 2}
							</span>
						</div>
						<div className="sheet__when">
							<StageTag block={block} stage={stages[i]} />
							{t.from}–{t.to} min · {formatMinutes(block.minutes)}
						</div>
						<h2 className="sheet__page-title">
							{board?.meta.title ?? "Missing drill"}
							{board && <span className="sheet__type"> · {BOARD_TYPE_LABELS[board.meta.type].one}</span>}
						</h2>
						{mini.length > 0 && (
							<div className="sheet__mini">
								{mini.map(([label, value]) => (
									<span key={label}>
										<b>{label}</b> {value}
									</span>
								))}
							</div>
						)}
						<div className="sheet__diagram sheet__diagram--large">
							{board && <BoardPreview board={board} view={focusView(board)} ink={ink} />}
						</div>
						<div className="sheet__page-cols">
							<div>
								{notes?.description && (
									<>
										<div className="sheet__label">What happens</div>
										<p className="sheet__text">{notes.description}</p>
									</>
								)}
																{board && progressions.length > 0 && (
									<div className="sheet__then">
										{progressions.map((p) => {
											const pb = progressionBoard(board, p);
											return (
												<div key={p.id} className="sheet__then-item">
													<BoardPreview board={pb} view={focusView(pb)} ink={ink} />
													<span>
														Then: {p.title}
														{p.duration && ` (${p.duration})`}
													</span>
												</div>
											);
										})}
									</div>
								)}
								{variations.length > 0 && (
									<>
										<div className="sheet__label">{design === "tabs" ? "Variations" : "Progressions"}</div>
										<ul className="sheet__list">
											{variations.map((v, j) => (
												<li key={j}>{v}</li>
											))}
										</ul>
									</>
								)}
							</div>
							<div>
								{points.length > 0 && (
									<>
										<div className="sheet__label">Coaching points</div>
										<ul className="sheet__ticks">
											{points.map((p, j) => (
												<li key={j}>{p}</li>
											))}
										</ul>
									</>
								)}
								{block.notes && (
									<p className="sheet__text">
										<b>Notes:</b> {block.notes}
									</p>
								)}
							</div>
						</div>
						<div className="sheet__notes sheet__page-notes">
							<div className="sheet__label">Notes</div>
							<div className="sheet__lines">
								<span />
								<span />
								<span />
								<span />
							</div>
						</div>
						{n === drills.length - 1 && <div className="sheet__made">Made with Lineup</div>}
					</div>
				);
			})}
		</>
	);
}

/** The sheet as it's printed (Ctrl+P); hidden on screen. */
export default function SessionSheet(props: {
	session: Session;
	getBoard: (id: string) => Board | undefined;
	ink?: boolean;
	layout?: SheetLayout;
}) {
	return (
		<div className="print-sheet" aria-hidden="true">
			<SessionSheetContent {...props} />
		</div>
	);
}
