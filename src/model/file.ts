import { Gunzip, gzipSync, strFromU8, strToU8 } from "fflate";
import { createBoard, newId } from "./board";
import { isSport } from "./sports";
import {
	Board,
	BOARD_TYPES,
	BoardNode,
	BoardType,
	Drawing,
	Move,
	Point,
	SCHEMA_VERSION,
	Step,
	ShirtNumber,
	TeamStyle,
} from "./types";

/** Saved boards are JSON files with this extension. */
export const FILE_EXTENSION = "lineup";

export class BoardFileError extends Error {}

/** A board as JSON text: how the library keeps boards in a browser. */
export function serializeBoard(board: Board): string {
	return JSON.stringify(board, null, "\t");
}

/**
 * Board files start with these bytes ("LNUP") and a format number, followed by
 * the board as gzip-compressed JSON. That keeps files small and stops them
 * reading as plain text; it isn't encryption.
 */
const MAGIC = [0x4c, 0x4e, 0x55, 0x50];
const FILE_FORMAT = 1;

/**
 * Any Lineup document (a board, a session, a plan) as file bytes: the "LNUP"
 * header, then gzip-compressed JSON.
 */
export function encodeDocument(doc: unknown): Uint8Array {
	const body = gzipSync(strToU8(JSON.stringify(doc)), { level: 9, mtime: 0 });
	const file = new Uint8Array(MAGIC.length + 1 + body.length);
	file.set(MAGIC);
	file[MAGIC.length] = FILE_FORMAT;
	file.set(body, MAGIC.length + 1);
	return file;
}

/**
 * The biggest file Lineup reads (25 MB), and the most JSON one may unpack to
 * (64 MB). Real boards, sessions and plans are a few hundred KB at most; the
 * limits stop a crafted file from filling the memory (a "zip bomb").
 */
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_DOCUMENT_BYTES = 64 * 1024 * 1024;
const TOO_BIG = "This file is too big to be a Lineup file.";

/** Unpack gzip a little at a time, stopping as soon as it grows past the limit. */
function gunzipWithLimit(data: Uint8Array): Uint8Array {
	const parts: Uint8Array[] = [];
	let total = 0;
	const stream = new Gunzip((chunk) => {
		total += chunk.length;
		if (total > MAX_DOCUMENT_BYTES) throw new BoardFileError(TOO_BIG);
		parts.push(chunk);
	});
	// Small pieces in: each can only unpack to so much before the check runs.
	const PIECE = 16 * 1024;
	if (data.length === 0) stream.push(data, true);
	for (let i = 0; i < data.length; i += PIECE) stream.push(data.subarray(i, i + PIECE), i + PIECE >= data.length);
	const out = new Uint8Array(total);
	let at = 0;
	for (const part of parts) {
		out.set(part, at);
		at += part.length;
	}
	return out;
}

/**
 * An id from a file, if it's a plain one (letters, digits, - and _), or a new
 * one. Ids end up in file names, so one like "../../x" must never get through.
 */
export function cleanId(value: unknown, fallback: () => string = newId): string {
	return isStr(value) && /^[A-Za-z0-9_-]{1,64}$/.test(value) ? value : fallback();
}

/** A color from a file: "#RGB", "#RRGGBB" (or with alpha), or the fallback. */
export function cleanColor<T extends string | undefined>(value: unknown, fallback: T): string | T {
	return isStr(value) && /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value.trim()) ? value.trim() : fallback;
}

function isBoardFile(bytes: Uint8Array): boolean {
	return MAGIC.every((b, i) => bytes[i] === b);
}

/**
 * The JSON text inside a document file. Files saved before v0.7.0 are plain
 * JSON text, and still open.
 */
export function decodeDocumentText(bytes: Uint8Array): string {
	if (bytes.length > MAX_FILE_BYTES) throw new BoardFileError(TOO_BIG);
	if (!isBoardFile(bytes)) return strFromU8(bytes);
	if (bytes[MAGIC.length] > FILE_FORMAT) {
		throw new BoardFileError(
			"This file was made with a newer version of Lineup. Update the app to open it.",
		);
	}
	try {
		return strFromU8(gunzipWithLimit(bytes.subarray(MAGIC.length + 1)));
	} catch (error) {
		if (error instanceof BoardFileError) throw error;
		throw new BoardFileError("This file is damaged and can't be opened.");
	}
}

/** A board as the bytes of a `.lineup` file. */
export function encodeBoardFile(board: Board): Uint8Array {
	return encodeDocument(board);
}

/** Read a `.lineup` file. */
export function decodeBoardFile(bytes: Uint8Array): Board {
	return parseBoard(decodeDocumentText(bytes));
}

export const isObject = (v: unknown): v is Record<string, unknown> =>
	!!v && typeof v === "object" && !Array.isArray(v);
export const isNum = (v: unknown): v is number =>
	typeof v === "number" && Number.isFinite(v);
export const isStr = (v: unknown): v is string => typeof v === "string";

/**
 * The folders a board or session is in: its `folders` list, or the single
 * `folder` that files from before v0.8.1 have.
 */
export function foldersFrom(meta: Record<string, unknown>): string[] {
	const list: unknown[] = Array.isArray(meta.folders)
		? meta.folders
		: isStr(meta.folder)
			? [meta.folder]
			: [];
	return [...new Set(list.filter(isStr).map((f) => f.trim()).filter(Boolean))];
}
const isPoint = (v: unknown): v is Point =>
	Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const point = (p: Point): Point => [clamp01(p[0]), clamp01(p[1])];

const NODE_KINDS = new Set([
	"player",
	"cone",
	"ball",
	"goal",
	"mannequin",
	"pole",
]);
const DRAWING_KINDS = new Set(["line", "zone", "pen", "text"]);

function cleanNode(raw: unknown): BoardNode | null {
	if (!isObject(raw) || !isStr(raw.kind) || !NODE_KINDS.has(raw.kind))
		return null;
	if (!isNum(raw.x) || !isNum(raw.y)) return null;
	const base = {
		...raw,
		id: cleanId(raw.id),
		x: clamp01(raw.x),
		y: clamp01(raw.y),
		// A marker's own size; normal (left out) when missing or 1.
		scale:
			raw.kind !== "goal" && isNum(raw.scale) && scaleOr1(raw.scale) !== 1
				? scaleOr1(raw.scale)
				: undefined,
	};
	switch (raw.kind) {
		case "player":
			return {
				...base,
				kind: "player",
				team: raw.team === "away" || raw.team === "neutral" ? raw.team : "home",
				keeper: raw.keeper === true,
				number: cleanShirtNumber(raw.number),
				label: isStr(raw.label) ? raw.label : undefined,
				name: isStr(raw.name) ? raw.name : undefined,
				color: cleanColor(raw.color, undefined),
				stripes: cleanColor(raw.color, undefined) ? cleanColor(raw.stripes, undefined) : undefined,
			} as BoardNode;
		case "cone":
		case "pole":
			return {
				...base,
				kind: raw.kind,
				color: cleanColor(raw.color, "#FF8A00"),
			} as BoardNode;
		case "mannequin":
			return {
				...base,
				kind: "mannequin",
				color: cleanColor(raw.color, "#F5D90A"),
				rotation: isNum(raw.rotation) ? raw.rotation : 0,
			} as BoardNode;
		case "goal":
			return {
				...base,
				kind: "goal",
				size: raw.size === "mini" ? "mini" : "full",
				rotation: isNum(raw.rotation) ? raw.rotation : 0,
			} as BoardNode;
		default:
			return { ...base, kind: "ball" } as BoardNode;
	}
}

function cleanDrawing(raw: unknown): Drawing | null {
	if (!isObject(raw) || !isStr(raw.kind) || !DRAWING_KINDS.has(raw.kind))
		return null;
	const base = {
		...raw,
		id: cleanId(raw.id),
		color: cleanColor(raw.color, "#FFFFFF"),
	};
	switch (raw.kind) {
		case "line":
			if (!isPoint(raw.from) || !isPoint(raw.to)) return null;
			return {
				...base,
				kind: "line",
				from: point(raw.from),
				to: point(raw.to),
				control: isPoint(raw.control) ? point(raw.control) : undefined,
				stroke:
					raw.stroke === "dashed" || raw.stroke === "wavy"
						? raw.stroke
						: "solid",
				heads: raw.heads === "none" || raw.heads === "both" ? raw.heads : "end",
				width:
					raw.width === "thin" || raw.width === "thick" ? raw.width : "medium",
			} as Drawing;
		case "zone":
			if (![raw.x, raw.y, raw.w, raw.h].every(isNum)) return null;
			return {
				...base,
				kind: "zone",
				shape: raw.shape === "ellipse" ? "ellipse" : "rect",
				dashed: raw.dashed !== false,
			} as Drawing;
		case "pen": {
			const points = Array.isArray(raw.points)
				? raw.points.filter(isPoint).map(point)
				: [];
			if (points.length === 0) return null;
			return {
				...base,
				kind: "pen",
				points,
				width:
					raw.width === "thin" || raw.width === "thick" ? raw.width : "medium",
				highlighter: raw.highlighter === true,
			} as Drawing;
		}
		default:
			if (!isNum(raw.x) || !isNum(raw.y)) return null;
			return {
				...base,
				kind: "text",
				text: isStr(raw.text) ? raw.text : "",
				size:
					raw.size === "small" || raw.size === "large" ? raw.size : "medium",
				background: raw.background !== false,
			} as Drawing;
	}
}

/** A whole shirt number from 0 to 999, or "00". */
function cleanShirtNumber(value: unknown): ShirtNumber | undefined {
	if (value === "00") return "00";
	return isNum(value) && Number.isInteger(value) && value >= 0 && value <= 999
		? value
		: undefined;
}

/** A marker size from a file, kept within sensible limits (normal if missing). */
function scaleOr1(value: unknown): number {
	return isNum(value) ? Math.min(2, Math.max(0.5, value)) : 1;
}

/** Keeps a team's name and kit; anything else (like old keeper colors) is dropped. */
function cleanTeam(raw: unknown, fallback: TeamStyle): TeamStyle {
	const team = isObject(raw) ? raw : {};
	return {
		name: isStr(team.name) ? team.name : fallback.name,
		color: cleanColor(team.color, fallback.color),
		...(cleanColor(team.stripes, undefined) ? { stripes: cleanColor(team.stripes, undefined) } : {}),
	};
}

/** Steps keep only moves for markers that exist; broken moves and steps are dropped. */
function cleanSteps(raw: unknown, nodeIds: Set<string>): Step[] {
	if (!Array.isArray(raw)) return [];
	return raw.filter(isObject).map((step): Step => {
		const moves: Record<string, Move> = {};
		const rawMoves = isObject(step.moves) ? step.moves : {};
		for (const [id, m] of Object.entries(rawMoves)) {
			if (!nodeIds.has(id) || !isObject(m) || !isNum(m.x) || !isNum(m.y))
				continue;
			const via = Array.isArray(m.via) ? m.via.filter(isPoint).map(point) : [];
			moves[id] = {
				x: clamp01(m.x),
				y: clamp01(m.y),
				...(via.length > 0 ? { via } : {}),
			};
		}
		return {
			id: cleanId(step.id),
			duration:
				isNum(step.duration) && step.duration > 0
					? Math.min(step.duration, 60)
					: 1.5,
			moves,
		};
	});
}

/**
 * Read a board from file contents. Unknown or broken items are dropped rather
 * than failing the whole file, and missing fields get defaults, so files from
 * older versions still open.
 */
export function parseBoard(text: string): Board {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		throw new BoardFileError(
			"This file isn't a Lineup board (it isn't valid JSON).",
		);
	}
	if (
		!isObject(raw) ||
		!isNum(raw.schemaVersion) ||
		!Array.isArray(raw.nodes)
	) {
		throw new BoardFileError("This file isn't a Lineup board.");
	}
	if (raw.schemaVersion > SCHEMA_VERSION) {
		throw new BoardFileError(
			"This board was made with a newer version of Lineup. Update the app to open it.",
		);
	}

	const fresh = createBoard();
	const meta = isObject(raw.meta) ? raw.meta : {};
	const notes = isObject(raw.notes) ? raw.notes : {};
	const teams = isObject(raw.teams) ? raw.teams : {};
	const display = isObject(raw.display) ? raw.display : {};
	const pitch = isObject(raw.pitch) ? raw.pitch : {};

	const nodes = raw.nodes
		.map(cleanNode)
		.filter((n): n is BoardNode => n !== null);

	// Version 1 files (Lineup 0.5) have no animation; they open with no steps.
	return {
		...fresh,
		id: cleanId(raw.id, () => fresh.id),
		meta: {
			...fresh.meta,
			title:
				isStr(meta.title) && meta.title.trim() ? meta.title : "Untitled board",
			// Boards from before v0.8.0 have no type: animated ones are plays.
			type: BOARD_TYPES.includes(meta.type as BoardType)
				? (meta.type as BoardType)
				: Array.isArray(raw.steps) && raw.steps.length > 0
				  ? "play"
				  : "drill",
			tags: Array.isArray(meta.tags) ? meta.tags.filter(isStr) : [],
			folders: foldersFrom(meta),
			...(meta.imported === true ? { imported: true } : {}),
			createdAt: isStr(meta.createdAt) ? meta.createdAt : fresh.meta.createdAt,
			updatedAt: isStr(meta.updatedAt) ? meta.updatedAt : fresh.meta.updatedAt,
		},
		notes: {
			...fresh.notes,
			...Object.fromEntries(
				Object.entries(notes).filter(([k, v]) => k in fresh.notes && isStr(v)),
			),
			coachingPoints: Array.isArray(notes.coachingPoints)
				? notes.coachingPoints.filter(isStr)
				: [],
			variations: Array.isArray(notes.variations)
				? notes.variations.filter(isStr)
				: [],
		},
		teams: {
			home: cleanTeam(teams.home, fresh.teams.home),
			away: cleanTeam(teams.away, fresh.teams.away),
			neutral: cleanTeam(teams.neutral, fresh.teams.neutral),
		},
		display: {
			...fresh.display,
			showLabels: display.showLabels !== false,
			...(display.yardNumbers === true ? { yardNumbers: true } : {}),
			playerScale: scaleOr1(display.playerScale),
			equipmentScale: scaleOr1(display.equipmentScale),
		},
		// Boards from before v0.7.0 are all soccer, full pitch. An unknown sport
		// (from a newer version) falls back to soccer rather than failing.
		pitch: {
			sport: isSport(pitch.sport) ? pitch.sport : "soccer",
			variant: pitch.variant === "half" ? "half" : "full",
			...(pitch.variant === "half" && pitch.sideways === true ? { sideways: true } : {}),
		},
		nodes,
		drawings: Array.isArray(raw.drawings)
			? raw.drawings.map(cleanDrawing).filter((d): d is Drawing => d !== null)
			: [],
		steps: cleanSteps(raw.steps, new Set(nodes.map((n) => n.id))),
	};
}

/** Names Windows keeps for devices, with or without an extension ("CON", "com1.txt"). */
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\..*)?$/i;

/** Longest title part of a file name, so the whole path stays well under Windows' 260 characters. */
export const FILE_NAME_MAX = 80;

/**
 * A file name for a title that works on Windows, macOS and Linux: / and \
 * become -, characters Windows doesn't allow are taken out, and so are dots and
 * spaces at the end. Names Windows keeps for itself (CON, NUL, COM1…) get a _
 * added. A title with nothing usable left gets the fallback name.
 */
export function fileNameFor(
	title: string,
	extension: string,
	fallback = "Untitled board",
): string {
	let base = title
		.trim()
		// "U9/U10" becomes "U9-U10" rather than "U9U10".
		.replace(/[/\\]/g, "-")
		.replace(/[<>:"|?*\u0000-\u001f\u007f]/g, "")
		.replace(/\s+/g, " ")
		.slice(0, FILE_NAME_MAX)
		// Windows drops dots and spaces at the end of a name.
		.replace(/[. ]+$/, "")
		.trim();
	if (WINDOWS_RESERVED.test(base)) base = `${base}_`;
	return `${base || fallback}.${extension}`;
}
