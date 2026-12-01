import { memo, ReactNode } from "react";
import { BASEBALL_INFIELD, fieldLayout, Sport, SPORT_INFO, YARD } from "../../model/sports";
import { PitchSettings } from "../../model/types";

/** Colors of each playing surface: inside the lines, around them, and the lines. */
/**
 * Colors of each playing surface: inside the lines, around them, and the
 * lines. Muted versions of real surfaces, so markers stand out on them and the
 * board sits quietly in the app: maple floors with a brick-red key, blue
 * hockey turf with a green surround, blue indoor courts, and a sand-orange
 * volleyball court with a blue free zone.
 */
export const SURFACES: Record<
	Sport,
	{
		floor: string;
		outside: string;
		line: string;
		lineOpacity?: number;
		stripes?: boolean;
		key?: string;
		/** Rounded corners of the playing area, in meters (an ice rink's). */
		corner?: number;
	}
> = {
	soccer: {
		floor: "#2D6A48",
		outside: "#2D6A48",
		line: "#FFFFFF",
		stripes: true,
	},
	hockey: { floor: "#2F5E8C", outside: "#3A6B4D", line: "#FFFFFF" },
	// Ice with a hint of blue (so white kits still show), and ice past the
	// rounded corners too (no dark corners); the boards are the dark line
	// around it. The red and blue lines are drawn in their own colors.
	icehockey: {
		floor: "#E3ECF1",
		outside: "#E3ECF1",
		line: "#36424E",
		lineOpacity: 1,
		corner: 8.53,
	},
	futsal: { floor: "#3C6B93", outside: "#2E5273", line: "#FFFFFF" },
	handball: {
		floor: "#3B6890",
		outside: "#8F6A52",
		line: "#FFFFFF",
		key: "#4C7DA6",
	},
	// Light maple with darker stained edges. Lines are dark, as on many maple
	// courts, because white lines barely show on light wood.
	basketball: {
		floor: "#D8B88E",
		outside: "#BC9468",
		line: "#2A2119",
		lineOpacity: 0.75,
		key: "#C08A6C",
	},
	volleyball: { floor: "#C98D63", outside: "#3F6A8E", line: "#FFFFFF" },
	// Fair grass, darker grass outside it, and infield dirt ("key").
	baseball: { floor: "#3A7A4C", outside: "#2C5F3D", line: "#FFFFFF", lineOpacity: 0.9, key: "#A0704A" },
	// Grass, with the end zones a shade darker ("key").
	americanfootball: { floor: "#3A7A4C", outside: "#2C5F3D", line: "#FFFFFF", lineOpacity: 0.9, key: "#2F6A41" },
	rugby: { floor: "#2D6A48", outside: "#2D6A48", line: "#FFFFFF", stripes: true },
};

/** Line width on the board, whatever the sport's scale. */
const LINE_UNITS = 3;

interface Draw {
	/** Length and width of the playing area in meters. */
	L: number;
	W: number;
	/** Line width in meters. */
	lw: number;
	colors: (typeof SURFACES)[Sport];
	/** American football: paint the yard numbers. */
	numbers?: boolean;
	/** The field is drawn mirrored (a half field turned so its goal is on top). */
	mirrored?: boolean;
}

/** Arc of radius r around (cx, cy) between two angles in degrees (0 = +x, clockwise). */
function arc(cx: number, cy: number, r: number, from: number, to: number) {
	const a = (from * Math.PI) / 180;
	const b = (to * Math.PI) / 180;
	const large = Math.abs(to - from) > 180 ? 1 : 0;
	const sweep = to > from ? 1 : 0;
	return `M${cx + r * Math.cos(a)} ${
		cy + r * Math.sin(a)
	}A${r} ${r} 0 ${large} ${sweep} ${cx + r * Math.cos(b)} ${
		cy + r * Math.sin(b)
	}`;
}

/** Draw the same markings at both ends: `end` draws the left end (x grows into the field). */
function bothEnds(L: number, end: ReactNode) {
	return (
		<>
			<g>{end}</g>
			<g transform={`translate(${L} 0) scale(-1 1)`}>{end}</g>
		</>
	);
}

/**
 * Goal-area shape used by futsal and handball: quarter circles of radius r
 * around each post, joined by a straight line.
 */
function dShape(cy: number, post: number, r: number) {
	return `M0 ${cy - post - r}A${r} ${r} 0 0 1 ${r} ${cy - post}L${r} ${
		cy + post
	}A${r} ${r} 0 0 1 0 ${cy + post + r}`;
}

function soccer({ L, W, lw, colors }: Draw) {
	const cy = W / 2;
	// Penalty arc: radius 9.15 m around the spot (11 m), outside the 16.5 m box.
	const dx = 16.5 - 11;
	const dy = Math.sqrt(9.15 ** 2 - dx ** 2);
	return (
		<>
			<line x1={L / 2} y1={0} x2={L / 2} y2={W} />
			<circle cx={L / 2} cy={cy} r={9.15} />
			<circle
				cx={L / 2}
				cy={cy}
				r={lw * 1.3}
				fill={colors.line}
				stroke="none"
			/>
			{bothEnds(
				L,
				<>
					<rect x={0} y={cy - 20.15} width={16.5} height={40.3} />
					<rect x={0} y={cy - 9.15} width={5.5} height={18.3} />
					<path d={`M16.5 ${cy - dy}A9.15 9.15 0 0 1 16.5 ${cy + dy}`} />
					<rect className="pitch__goal" x={-2} y={cy - 3.66} width={2} height={7.32} />
					<circle
						cx={11}
						cy={cy}
						r={lw * 1.3}
						fill={colors.line}
						stroke="none"
					/>
					<path d={`M0 1A1 1 0 0 0 1 0M0 ${W - 1}A1 1 0 0 1 1 ${W}`} />
				</>,
			)}
		</>
	);
}

function futsal({ L, W, lw, colors }: Draw) {
	const cy = W / 2;
	return (
		<>
			<line x1={L / 2} y1={0} x2={L / 2} y2={W} />
			<circle cx={L / 2} cy={cy} r={3} />
			<circle
				cx={L / 2}
				cy={cy}
				r={lw * 1.3}
				fill={colors.line}
				stroke="none"
			/>
			{bothEnds(
				L,
				<>
					<path d={dShape(cy, 1.58, 6)} />
					<rect className="pitch__goal" x={-1} y={cy - 1.5} width={1} height={3} />
					<circle
						cx={6}
						cy={cy}
						r={lw * 1.3}
						fill={colors.line}
						stroke="none"
					/>
					<circle
						cx={10}
						cy={cy}
						r={lw * 1.3}
						fill={colors.line}
						stroke="none"
					/>
					<path
						d={`M0 0.25A0.25 0.25 0 0 0 0.25 0M0 ${
							W - 0.25
						}A0.25 0.25 0 0 1 0.25 ${W}`}
					/>
				</>,
			)}
		</>
	);
}

function handball({ L, W, lw, colors }: Draw) {
	const cy = W / 2;
	return (
		<>
			<line x1={L / 2} y1={0} x2={L / 2} y2={W} />
			{bothEnds(
				L,
				<>
					<path d={`${dShape(cy, 1.5, 6)}Z`} fill={colors.key} stroke="none" />
					<path d={dShape(cy, 1.5, 6)} />
					{/* The 9 m line is cut off by the sidelines. */}
					<clipPath id="handball-court">
						<rect x={-1} y={0} width={L + 2} height={W} />
					</clipPath>
					<path
						d={dShape(cy, 1.5, 9)}
						strokeDasharray={`${lw * 3} ${lw * 3}`}
						clipPath="url(#handball-court)"
					/>
					<line x1={7} y1={cy - 0.5} x2={7} y2={cy + 0.5} />
					<line x1={4} y1={cy - 0.075} x2={4} y2={cy + 0.075} />
					<rect className="pitch__goal" x={-1} y={cy - 1.5} width={1} height={3} />
				</>,
			)}
			<line x1={L / 2} y1={0} x2={L / 2} y2={W} />
		</>
	);
}

function basketball({ L, W, lw, colors }: Draw) {
	const cy = W / 2;
	const hoop = 1.575;
	// The three-point line runs straight from the baseline, 0.9 m in from the
	// sideline, until it meets the 6.75 m arc around the hoop.
	const side = 0.9;
	const r3 = 6.75;
	const straight = hoop + Math.sqrt(r3 ** 2 - (cy - side) ** 2);
	return (
		<>
			<line x1={L / 2} y1={0} x2={L / 2} y2={W} />
			<circle cx={L / 2} cy={cy} r={1.8} />
			{bothEnds(
				L,
				<>
					<rect
						x={0}
						y={cy - 2.45}
						width={5.8}
						height={4.9}
						fill={colors.key}
						stroke="none"
					/>
					<path
						d={`M0 ${side}H${straight}A${r3} ${r3} 0 0 1 ${straight} ${
							W - side
						}H0`}
					/>
					<path d={arc(5.8, cy, 1.8, -90, 90)} />
					<path d={arc(5.8, cy, 1.8, 90, 270)} strokeDasharray="0.4 0.35" />
					<path
						d={`M1.2 ${cy - 1.25}H${hoop}A1.25 1.25 0 0 1 ${hoop} ${
							cy + 1.25
						}H1.2`}
					/>
					<line
						x1={1.2}
						y1={cy - 0.9}
						x2={1.2}
						y2={cy + 0.9}
						strokeWidth={lw * 1.6}
					/>
					<circle
						cx={hoop}
						cy={cy}
						r={0.225}
						// A burnt orange: reads as the hoop without glaring on the maple.
						stroke="#B4572E"
						strokeOpacity={0.9}
						strokeWidth={lw * 1.2}
					/>
				</>,
			)}
		</>
	);
}

function volleyball({ L, W, lw }: Draw) {
	return (
		<>
			<line x1={L / 2} y1={0} x2={L / 2} y2={W} />
			<line x1={L / 2 - 3} y1={0} x2={L / 2 - 3} y2={W} />
			<line x1={L / 2 + 3} y1={0} x2={L / 2 + 3} y2={W} />
			{/* Net and posts, 1 m outside the sidelines. */}
			<line
				x1={L / 2}
				y1={-1}
				x2={L / 2}
				y2={W + 1}
				stroke="#15181B"
				strokeOpacity={0.9}
				strokeWidth={lw * 2.2}
			/>
			<circle cx={L / 2} cy={-1} r={0.2} fill="#15181B" stroke="none" />
			<circle cx={L / 2} cy={W + 1} r={0.2} fill="#15181B" stroke="none" />
		</>
	);
}

function hockey({ L, W, lw, colors }: Draw) {
	const cy = W / 2;
	return (
		<>
			<line x1={L / 2} y1={0} x2={L / 2} y2={W} />
			<line x1={22.9} y1={0} x2={22.9} y2={W} />
			<line x1={L - 22.9} y1={0} x2={L - 22.9} y2={W} />
			{bothEnds(
				L,
				<>
					<path d={dShape(cy, 1.83, 14.63)} />
					<path
						d={dShape(cy, 1.83, 19.63)}
						strokeDasharray={`${lw * 4} ${lw * 4}`}
					/>
					<rect className="pitch__goal" x={-1.2} y={cy - 1.83} width={1.2} height={3.66} />
					<circle
						cx={6.475}
						cy={cy}
						r={lw * 1.3}
						fill={colors.line}
						stroke="none"
					/>
				</>,
			)}
		</>
	);
}

/**
 * American football: end zones, a line every 5 yards, hash marks and sideline
 * marks every yard, and the goalposts on each end line.
 */
function americanfootball({ L, W, lw, colors, numbers, mirrored }: Draw) {
	const yd = YARD;
	const goal = 10 * yd;
	const cy = W / 2;
	// NFL hash marks: 70 ft 9 in in from each sideline; every mark is 2 ft long.
	const hash = (70 + 9 / 12) / 3 * yd;
	const mark = (2 / 3) * yd;
	let ticks = "";
	for (let y = 1; y < 100; y++) {
		if (y % 5 === 0) continue;
		const x = goal + y * yd;
		ticks += `M${x} ${lw * 2}v${mark}M${x} ${W - lw * 2}v${-mark}M${x} ${hash}v${mark}M${x} ${W - hash}v${-mark}`;
	}
	return (
		<>
			<rect x={0} y={0} width={goal} height={W} fill={colors.key} stroke="none" />
			<rect x={L - goal} y={0} width={goal} height={W} fill={colors.key} stroke="none" />
			{Array.from({ length: 21 }, (_, k) => (
				<line key={k} x1={goal + k * 5 * yd} y1={0} x2={goal + k * 5 * yd} y2={W} strokeWidth={k === 0 || k === 20 ? lw * 1.6 : lw} />
			))}
			<path d={ticks} />
			{numbers && yardNumbers(L, W, colors, mirrored)}
			{bothEnds(
				L,
				// Goalposts seen from above: the crossbar over the end line, 18 ft 6 in wide.
				<line x1={0} y1={cy - 2.82} x2={0} y2={cy + 2.82} stroke="#F2C230" strokeOpacity={1} strokeWidth={lw * 2.2} />,
			)}
		</>
	);
}

/**
 * The yard numbers, every 10 yards from 10 to 50 and back, 8 yards in from
 * each sideline (their middle; NFL numbers are 2 yards tall with their tops 9
 * yards in). They read from the nearer sideline, with an arrow beside each
 * (but the 50) pointing to the nearer goal line.
 */
function yardNumbers(L: number, W: number, colors: Draw["colors"], mirrored?: boolean) {
	const yd = YARD;
	const goal = 10 * yd;
	const size = 2 * yd;
	const fromSide = 8 * yd;
	const opacity = colors.lineOpacity ?? 0.85;
	const marks = [];
	for (let k = 1; k <= 9; k++) {
		const x = goal + k * 10 * yd;
		const label = String((k <= 5 ? k : 10 - k) * 10);
		for (const [y, near] of [
			[fromSide, "top"],
			[W - fromSide, "bottom"],
		] as const) {
			// Turned so the bottom of the digits faces the nearer sideline, as
			// seen on the board: on a mirrored (turned) half field, the top
			// sideline is on the left.
			const turn = mirrored ? (near === "top" ? 90 : -90) : near === "top" ? 180 : 0;
			marks.push(
				<text
					key={`${k}-${near}`}
					transform={`translate(${x} ${y})${mirrored ? " matrix(0 1 1 0 0 0)" : ""} rotate(${turn})`}
					textAnchor="middle"
					dominantBaseline="central"
					fontSize={size}
					fontWeight={700}
					fontFamily="Arial, Helvetica, sans-serif"
					letterSpacing={size * 0.4}
					// The spacing also follows the last digit: shift back so the yard line runs between them.
					dx={size * 0.2}
					fill={colors.line}
					fillOpacity={opacity}
					stroke="none"
				>
					{label}
				</text>,
			);
			if (k !== 5) {
				// A small triangle on the goal side of the number, pointing at that goal.
				const dir = k < 5 ? -1 : 1;
				const tip = x + dir * 2.75 * yd;
				const back = x + dir * 2.15 * yd;
				// Level with the top of the digits (the side away from the sideline).
				const off = (near === "top" ? 1 : -1) * 0.45 * yd;
				marks.push(
					<path
						key={`${k}-${near}-arrow`}
						d={`M${tip} ${y + off}L${back} ${y + off - 0.3 * yd}L${back} ${y + off + 0.3 * yd}Z`}
						fill={colors.line}
						fillOpacity={opacity}
						stroke="none"
					/>,
				);
			}
		}
	}
	return <g className="pitch__numbers">{marks}</g>;
}

/**
 * Rugby union (and sevens): in-goal areas, try lines, the 22 m lines and
 * halfway, the dashed 10 m, 5 m and 15 m lines, and the H posts on each try line.
 */
function rugby({ L, W, lw }: Draw) {
	const tryLine = 10;
	const cy = W / 2;
	const dash = `${lw * 5} ${lw * 5}`;
	return (
		<>
			<line x1={L / 2} y1={0} x2={L / 2} y2={W} />
			<line x1={L / 2 - 10} y1={0} x2={L / 2 - 10} y2={W} strokeDasharray={dash} />
			<line x1={L / 2 + 10} y1={0} x2={L / 2 + 10} y2={W} strokeDasharray={dash} />
			<line x1={tryLine + 5} y1={5} x2={tryLine + 5} y2={W - 5} strokeDasharray={dash} />
			<line x1={L - tryLine - 5} y1={5} x2={L - tryLine - 5} y2={W - 5} strokeDasharray={dash} />
			{[5, 15, W - 15, W - 5].map((y) => (
				<line key={y} x1={tryLine} y1={y} x2={L - tryLine} y2={y} strokeDasharray={dash} />
			))}
			{bothEnds(
				L,
				<>
					<line x1={tryLine} y1={0} x2={tryLine} y2={W} />
					<line x1={tryLine + 22} y1={0} x2={tryLine + 22} y2={W} />
					{/* The posts, 5.6 m apart, and the crossbar between them. */}
					<line x1={tryLine} y1={cy - 2.8} x2={tryLine} y2={cy + 2.8} strokeWidth={lw * 2.2} />
					<circle cx={tryLine} cy={cy - 2.8} r={lw * 1.6} fill="#FFFFFF" />
					<circle cx={tryLine} cy={cy + 2.8} r={lw * 1.6} fill="#FFFFFF" />
				</>,
			)}
		</>
	);
}

const ICE_RED = "#C8102E";
const ICE_BLUE = "#2456A6";

/**
 * An NHL rink (200 × 85 ft, 28 ft corners): goal lines 11 ft from the boards,
 * blue lines 75 ft from them, the red center line, five faceoff circles and
 * four neutral-zone dots, the goal creases and the trapezoids behind the goals.
 */
function icehockey({ L, W, lw }: Draw) {
	const cy = W / 2;
	const corner = SURFACES.icehockey.corner!;
	const thick = Math.max(0.305, lw * 1.6);
	const goalLine = 3.35;
	const blueLine = 22.86;
	const circleR = 4.57;
	const dot = (cx: number, y: number, r = 0.3, fill = ICE_RED) => (
		<circle key={`${cx}-${y}`} cx={cx} cy={y} r={r} fill={fill} stroke="none" />
	);
	const faceoff = (cx: number, y: number) => (
		<g key={`f-${cx}-${y}`} stroke={ICE_RED}>
			<circle cx={cx} cy={y} r={circleR} />
			{/* Hash marks on the top and bottom of the circle. */}
			{[-1, 1].map((side) =>
				[-0.85, 0.85].map((dx) => (
					<line
						key={`${side}${dx}`}
						x1={cx + dx}
						y1={y + side * circleR}
						x2={cx + dx}
						y2={y + side * (circleR + 0.61)}
					/>
				)),
			)}
			{dot(cx, y)}
		</g>
	);
	return (
		<>
			<clipPath id="ice-rink">
				<rect x={0} y={0} width={L} height={W} rx={corner} />
			</clipPath>
			<g clipPath="url(#ice-rink)">
				<line x1={L / 2} y1={0} x2={L / 2} y2={W} stroke={ICE_RED} strokeWidth={thick} />
				<circle cx={L / 2} cy={cy} r={circleR} stroke={ICE_BLUE} />
				{dot(L / 2, cy, 0.15, ICE_BLUE)}
				{bothEnds(
					L,
					<>
						<line x1={goalLine} y1={0} x2={goalLine} y2={W} stroke={ICE_RED} />
						<line x1={blueLine} y1={0} x2={blueLine} y2={W} stroke={ICE_BLUE} strokeWidth={thick} />
						{/* Goal crease: a 6 ft half circle, filled light blue. */}
						<path
							d={`M${goalLine} ${cy - 1.83}A1.83 1.83 0 0 1 ${goalLine} ${cy + 1.83}Z`}
							fill="#9CCBEA"
							stroke={ICE_RED}
						/>
						{/* The net, behind the goal line. */}
						<rect x={goalLine - 1.12} y={cy - 0.915} width={1.12} height={1.83} stroke={ICE_RED} />
						{/* Trapezoid behind the goal: where the goalie may play the puck. */}
						<line x1={goalLine} y1={cy - 3.35} x2={0} y2={cy - 4.27} stroke={ICE_RED} />
						<line x1={goalLine} y1={cy + 3.35} x2={0} y2={cy + 4.27} stroke={ICE_RED} />
						{faceoff(goalLine + 6.1, cy - 6.71)}
						{faceoff(goalLine + 6.1, cy + 6.71)}
						{dot(blueLine + 1.52, cy - 6.71)}
						{dot(blueLine + 1.52, cy + 6.71)}
					</>,
				)}
			</g>
		</>
	);
}

/**
 * A baseball field, in meters, in a `L` × `W` box: home plate at the bottom
 * center, the foul lines at 45° to the poles 99 m away, the fence curving out
 * to 122 m in center field. The diamond's bases are 27.43 m apart (90 ft), the
 * rubber 18.44 m from home (60 ft 6 in), the infield dirt a 29 m arc around it.
 */
export const BASEBALL = (() => {
	const home = { x: 70, y: 122 };
	const d = 27.43 / Math.SQRT2; // a base's offset from home along each axis
	return {
		home,
		first: { x: home.x + d, y: home.y - d },
		second: { x: home.x, y: home.y - 2 * d },
		third: { x: home.x - d, y: home.y - d },
		rubber: { x: home.x, y: home.y - 18.44 },
		poleLeft: { x: 0, y: 52 },
		poleRight: { x: 140, y: 52 },
		// A curve through both poles and 122 m out in center field (y = 0).
		fence: "M0 52Q70 -52 140 52",
	};
})();

function baseballField({ lw, colors, ink }: Draw & { ink?: boolean }) {
	const b = BASEBALL;
	const fair = `M${b.home.x} ${b.home.y}L${b.poleLeft.x} ${b.poleLeft.y}Q70 -52 ${b.poleRight.x} ${b.poleRight.y}Z`;
	const dirt = ink ? "none" : colors.key;
	const shrink = 0.8; // the infield grass: the diamond drawn a little smaller
	const mid = { x: b.home.x, y: (b.home.y + b.second.y) / 2 };
	const pt = (p: { x: number; y: number }) =>
		`${mid.x + (p.x - mid.x) * shrink} ${mid.y + (p.y - mid.y) * shrink}`;
	const base = (p: { x: number; y: number }) => (
		<rect x={p.x - 0.4} y={p.y - 0.4} width={0.8} height={0.8} transform={`rotate(45 ${p.x} ${p.y})`} fill={colors.line} stroke="none" />
	);
	return (
		<>
			<path d={fair} fill={colors.floor} stroke="none" />
			<clipPath id="baseball-fair">
				<path d={fair} />
			</clipPath>
			<g clipPath="url(#baseball-fair)" stroke={ink ? colors.line : "none"} fill={dirt}>
				<circle cx={b.rubber.x} cy={b.rubber.y} r={29} />
			</g>
			<path
				d={`M${pt(b.home)}L${pt(b.first)}L${pt(b.second)}L${pt(b.third)}Z`}
				fill={ink ? "none" : colors.floor}
				stroke={ink ? colors.line : "none"}
			/>
			<circle cx={b.home.x} cy={b.home.y} r={4} fill={dirt} stroke={ink ? colors.line : "none"} />
			<circle cx={b.rubber.x} cy={b.rubber.y} r={2.74} fill={dirt} stroke={ink ? colors.line : "none"} />
			<path d={`M${b.poleLeft.x} ${b.poleLeft.y}L${b.home.x} ${b.home.y}L${b.poleRight.x} ${b.poleRight.y}`} />
			<path d={b.fence} strokeWidth={lw * 1.6} />
			{/* Batter's boxes, the rubber, the bases and home plate. */}
			<rect x={b.home.x - 2.05} y={b.home.y - 0.92} width={1.22} height={1.83} />
			<rect x={b.home.x + 0.83} y={b.home.y - 0.92} width={1.22} height={1.83} />
			<rect x={b.rubber.x - 0.3} y={b.rubber.y - 0.08} width={0.61} height={0.15} fill={colors.line} stroke="none" />
			{base(b.first)}
			{base(b.second)}
			{base(b.third)}
			<path
				d={`M${b.home.x - 0.22} ${b.home.y - 0.22}h0.44v0.22l-0.22 0.22l-0.22 -0.22Z`}
				fill={colors.line}
				stroke="none"
			/>
		</>
	);
}

const MARKINGS: Record<Sport, (d: Draw) => ReactNode> = {
	baseball: baseballField,
	soccer,
	futsal,
	basketball,
	volleyball,
	handball,
	icehockey,
	hockey,
	americanfootball,
	rugby,
};

const STRIPE_COUNT = 10;

/**
 * The field or court for a board's sport, drawn to scale and fitted into the
 * board. A half field is turned so its goal end is at the top.
 */
/** A light pitch for printing: white, with soft green lines (the ink saver). */
const INK_SAVER = { floor: "#FFFFFF", outside: "#FFFFFF", line: "#93BBA0", stripes: false } as const;

function Pitch({
	pitch,
	ink = false,
	yardNumbers: numbers = false,
}: {
	pitch: PitchSettings;
	ink?: boolean;
	/** American football: paint the yard numbers. */
	yardNumbers?: boolean;
}) {
	const info = SPORT_INFO[pitch.sport];
	const colors = ink ? { ...SURFACES[pitch.sport], ...INK_SAVER } : SURFACES[pitch.sport];
	const layout = fieldLayout(pitch);
	const { scale: s, half, sideways } = layout;
	const L = info.length;
	const W = info.width;
	const { ends: me, sides: ms } = info.margin;
	const lw = LINE_UNITS / s;
	// A half volleyball court is drawn with the net at the top (the half from the
	// net to the end line); other half fields put their goal end at the top.
	const netOnTop = half && !sideways && pitch.sport === "volleyball";
	// A half field turned so its end is on top (the usual half field).
	const turned = half && !sideways;
	// Meters → board units. A turned half field swaps its axes (a mirror rather
	// than a turn, which is the same for a symmetric field) so its top end is on
	// top. A sideways half field shows the far half (from just before halfway to
	// the right-hand end) as it is; for volleyball, the net is on its left.
	const toBoard = sideways
		? `translate(${layout.x} ${layout.y + ms * s}) scale(${s}) translate(${-(L / 2 - me)} 0)`
		: turned
		? `translate(${layout.x + ms * s} ${
				layout.y + me * s
		  }) scale(${s}) matrix(0 1 1 0 0 0)${
				netOnTop ? ` translate(${-L / 2} 0)` : ""
		  }`
		: `translate(${layout.x + me * s} ${layout.y + ms * s}) scale(${s})`;
	// On a half field, only one end shows, to just past halfway.
	const shown =
		netOnTop || sideways
		? { x: L / 2 - me, y: -ms, w: L / 2 + me * 2, h: W + ms * 2 }
		: half
		  ? { x: -me, y: -ms, w: L / 2 + me * 2, h: W + ms * 2 }
		  : { x: -me, y: -ms, w: L + me * 2, h: W + ms * 2 };
	const clipId = `pitch-clip-${pitch.sport}-${pitch.variant}${sideways ? "-sideways" : ""}`;
	if (pitch.sport === "baseball") {
		// The infield up close: the area around the diamond, home plate at the bottom.
		const area = half
			? { x: BASEBALL.home.x - BASEBALL_INFIELD.across / 2, y: BASEBALL.home.y + 4 - BASEBALL_INFIELD.down, w: BASEBALL_INFIELD.across, h: BASEBALL_INFIELD.down }
			: { x: -me, y: -ms, w: L + me * 2, h: W + ms * 2 };
		return (
			<g className={`pitch pitch--${pitch.sport}`} aria-hidden="true">
				<g transform={`translate(${layout.x} ${layout.y}) scale(${s}) translate(${-area.x} ${-area.y})`}>
					<clipPath id={clipId}>
						<rect x={area.x} y={area.y} width={area.w} height={area.h} rx={8 / s} />
					</clipPath>
					<g clipPath={`url(#${clipId})`}>
						<rect x={area.x} y={area.y} width={area.w} height={area.h} fill={colors.outside} />
						<g
							className="pitch__lines"
							fill="none"
							stroke={colors.line}
							strokeOpacity={colors.lineOpacity ?? 0.85}
							strokeWidth={lw}
						>
							{baseballField({ L, W, lw, colors, ink })}
						</g>
					</g>
				</g>
			</g>
		);
	}

	return (
		<g className={`pitch pitch--${pitch.sport}`} aria-hidden="true">
			<g transform={toBoard}>
				<clipPath id={clipId}>
					<rect
						x={shown.x}
						y={shown.y}
						width={shown.w}
						height={shown.h}
						rx={8 / s}
					/>
				</clipPath>
				<g clipPath={`url(#${clipId})`}>
					<rect
						x={shown.x}
						y={shown.y}
						width={shown.w}
						height={shown.h}
						fill={colors.outside}
					/>
					<rect
						x={0}
						y={0}
						width={L}
						height={W}
						rx={colors.corner}
						fill={colors.floor}
					/>
					{colors.stripes && (
						<g fill="#000" fillOpacity={0.07}>
							{Array.from({ length: STRIPE_COUNT / 2 }, (_, i) => (
								<rect
									key={i}
									x={(i * L * 2) / STRIPE_COUNT}
									y={-ms}
									width={L / STRIPE_COUNT}
									height={W + ms * 2}
								/>
							))}
						</g>
					)}
					<g
						className="pitch__lines"
						fill="none"
						stroke={colors.line}
						strokeOpacity={colors.lineOpacity ?? 0.85}
						strokeWidth={lw}
					>
						<rect x={0} y={0} width={L} height={W} rx={colors.corner} />
						{MARKINGS[pitch.sport]({ L, W, lw, colors, numbers, mirrored: turned })}
					</g>
				</g>
			</g>
		</g>
	);
}

export default memo(Pitch);
