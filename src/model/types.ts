/**
 * Board documents are plain, JSON-serialisable data. Everything that ends up
 * in a saved `.lineup` file is described here, so keep these types free of
 * class instances, functions and DOM references.
 */

import type { FieldVariant, Sport } from "./sports";

export const SCHEMA_VERSION = 2;

export type TeamId = "home" | "away" | "neutral";

/** What a player marker looks like: one color, or vertical stripes of two. */
export interface Kit {
	color: string;
	/** Second color for a striped kit (like Barcelona's); solid when absent. */
	stripes?: string;
}

export interface TeamStyle extends Kit {
	name: string;
}

interface NodeBase {
	id: string;
	/** Horizontal center, normalized to the board width (0 = left edge, 1 = right edge). */
	x: number;
	/** Vertical center, normalized to the board height (0 = top edge, 1 = bottom edge). */
	y: number;
	/**
	 * This marker's own size, on top of the board's player or equipment size
	 * (1 or missing = the same as the rest). Goals keep their real size.
	 */
	scale?: number;
}

/** A shirt number: 0–999, or "00" (used in basketball and hockey). */
export type ShirtNumber = number | "00";

export interface PlayerNode extends NodeBase {
	kind: "player";
	team: TeamId;
	keeper: boolean;
	number?: ShirtNumber;
	/** Short position label shown under the marker, e.g. "RW". */
	label?: string;
	name?: string;
	/** This player's own kit color, instead of the team's. */
	color?: string;
	/** Stripe color for the player's own kit; only used together with `color`. */
	stripes?: string;
}

export interface ConeNode extends NodeBase {
	kind: "cone";
	color: string;
}

export interface BallNode extends NodeBase {
	kind: "ball";
}

export interface GoalNode extends NodeBase {
	kind: "goal";
	size: "full" | "mini";
	/** Degrees clockwise. At 0 the goal mouth faces right. */
	rotation: number;
}

export interface MannequinNode extends NodeBase {
	kind: "mannequin";
	color: string;
	/** Degrees clockwise. At 0 the mannequin faces right. */
	rotation: number;
}

export interface PoleNode extends NodeBase {
	kind: "pole";
	color: string;
}

export type BoardNode =
	| PlayerNode
	| ConeNode
	| BallNode
	| GoalNode
	| MannequinNode
	| PoleNode;
export type NodeKind = BoardNode["kind"];

/** A point in normalized board coordinates: [x, y], each 0–1. */
export type Point = [number, number];

interface DrawingBase {
	id: string;
	color: string;
}

export type LineStroke = "solid" | "dashed" | "wavy";
export type ArrowHeads = "none" | "end" | "both";
export type StrokeWidth = "thin" | "medium" | "thick";

/**
 * Straight or curved lines and arrows. Run = solid, pass = dashed,
 * dribble = wavy. `control` bends the line (quadratic curve).
 */
export interface LineDrawing extends DrawingBase {
	kind: "line";
	from: Point;
	to: Point;
	control?: Point;
	stroke: LineStroke;
	heads: ArrowHeads;
	width: StrokeWidth;
}

export interface ZoneDrawing extends DrawingBase {
	kind: "zone";
	shape: "rect" | "ellipse";
	/** Top-left corner. */
	x: number;
	y: number;
	w: number;
	h: number;
	dashed: boolean;
}

export interface PenDrawing extends DrawingBase {
	kind: "pen";
	points: Point[];
	width: StrokeWidth;
	highlighter: boolean;
}

export type TextSize = "small" | "medium" | "large";

export interface TextDrawing extends DrawingBase {
	kind: "text";
	/** Center of the first line. */
	x: number;
	y: number;
	text: string;
	size: TextSize;
	background: boolean;
}

export type Drawing = LineDrawing | ZoneDrawing | PenDrawing | TextDrawing;
export type DrawingKind = Drawing["kind"];

/** Anything on the board that can be selected. */
export type BoardItem = BoardNode | Drawing;

export interface DrillNotes {
	/**
	 * What part of a session this drill is, e.g. "Warm-up", "Activity" or
	 * "Small-sided game (SSG)". A session can set its own for each drill.
	 */
	stage: string;
	category: string;
	ageGroup: string;
	duration: string;
	players: string;
	area: string;
	equipment: string;
	description: string;
	coachingPoints: string[];
	/** Variations and progressions: other ways to run the same drill. */
	variations: string[];
}

/** What a board is for. Separate from tags; sessions pick drills by it. */
export const BOARD_TYPES = ["drill", "play", "lineup", "setpiece", "other"] as const;
export type BoardType = (typeof BOARD_TYPES)[number];

export interface BoardMeta {
	title: string;
	type: BoardType;
	tags: string[];
	/** Library folders it's in (none, one or several). */
	folders: string[];
	/** True for a board that came from someone else's file (Import, or the drills inside a session file). */
	imported?: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface BoardDisplay {
	/** Show position labels and names under player markers. */
	showLabels: boolean;
	/** Size of player markers, 1 = normal. */
	playerScale: number;
	/** Size of cones, balls, mannequins and poles, 1 = normal. Goals keep their real size. */
	equipmentScale: number;
	/** American football: the yard numbers (10, 20… 50) painted on the field. */
	yardNumbers?: boolean;
}

export interface PitchSettings {
	sport: Sport;
	variant: FieldVariant;
	/**
	 * A half field turned on its side: the goal (or net) on the right and the
	 * sidelines along the top and bottom, instead of the goal at the top.
	 * Not for baseball, whose half field is the infield.
	 */
	sideways?: boolean;
}

/**
 * A progression (or variation) of a drill drawn as a board of its own: the
 * drill's field, teams and display, with its own markers, drawings and steps.
 */
export interface Progression {
	id: string;
	title: string;
	/** What changes from the drill. */
	note: string;
	/** How long it runs, as typed ("6 min"). */
	duration: string;
	nodes: BoardNode[];
	drawings: Drawing[];
	steps: Step[];
}

export interface Board {
	schemaVersion: typeof SCHEMA_VERSION;
	id: string;
	meta: BoardMeta;
	notes: DrillNotes;
	pitch: PitchSettings;
	teams: Record<TeamId, TeamStyle>;
	display: BoardDisplay;
	/** Draw order: later nodes are drawn on top. */
	nodes: BoardNode[];
	/**
	 * Lines, zones, ink and text. Drawn under the markers, except text, which
	 * sits on top. Later drawings are drawn on top of earlier ones.
	 */
	drawings: Drawing[];
	/**
	 * Animation. The board's own node positions are the starting position, and
	 * each step moves some markers on from where the previous step left them.
	 */
	steps: Step[];
	/** (Preview) Progressions drawn as boards, in order. */
	progressions?: Progression[];
}

/** Where a marker goes in one step of an animation. */
export interface Move {
	/** Where the marker ends up, normalized like a node's own x and y. */
	x: number;
	y: number;
	/** Points the marker passes through on the way, for a smooth curved run. */
	via?: Point[];
}

export interface Step {
	id: string;
	/** Seconds the step takes to play. */
	duration: number;
	/** The markers that move in this step, by node id. Others stay where they are. */
	moves: Record<string, Move>;
}
