// Makes one animated example drill or play for each sport in examples/, with
// Lineup's own code, so the files are exactly what the app writes.
//   npx vite-node scripts/make-more-examples.ts
import { writeFileSync } from "node:fs";
import { createBall, createCone, createPlayer } from "../src/model/board";
import { encodeBoardFile } from "../src/model/file";
import { FieldVariant, Sport, YARD } from "../src/model/sports";
import { Board, DrillNotes } from "../src/model/types";
import { arrow, board, spot, step } from "./example-kit";

/** Spots for one sport, in meters. */
const on =
	(sport: Sport, variant: FieldVariant = "full") =>
	(along: number, across: number) =>
		spot(sport, along, across, variant);

function notes(b: Board, n: Partial<DrillNotes>) {
	b.notes = { ...b.notes, ...n };
}

// ---------------------------------------------------------------- Soccer ---

const overlap = board("soccer", "Overlapping full-back", (b) => {
	const at = on("soccer");
	const cm = createPlayer(...at(60, 40), "home", { number: 8, label: "CM" });
	const rw = createPlayer(...at(78, 58), "home", { number: 7, label: "RW" });
	const rb = createPlayer(...at(62, 62), "home", { number: 2, label: "RB" });
	const st = createPlayer(...at(90, 33), "home", { number: 9, label: "ST" });
	const lb = createPlayer(...at(86, 57), "away", { number: 3, label: "LB" });
	const cb1 = createPlayer(...at(95, 38), "away", { number: 5, label: "CB" });
	const cb2 = createPlayer(...at(95, 29), "away", { number: 4, label: "CB" });
	const ball = createBall(...at(60.8, 40.4));
	b.nodes.push(cm, rw, rb, st, lb, cb1, cb2, ball);
	b.drawings.push(
		arrow("pass", at(61, 41), at(77, 57.5)),
		arrow("run", at(63, 63), at(92, 64)),
		arrow("run", at(91, 33), at(99, 35.5)),
	);
	b.steps = [
		step(1, 1.2, [
			[ball, at(77.4, 58.3)],
			[rb, at(72, 63)],
		]),
		step(2, 1.2, [
			[rw, at(82, 52)],
			[ball, at(82.6, 52.4)],
			[lb, at(84.5, 54)],
			[rb, at(91, 64), [at(84, 65)]],
		]),
		step(3, 1, [
			[ball, at(91.4, 63.6)],
			[st, at(96, 35)],
			[cb1, at(97, 37)],
		]),
		step(4, 1, [
			[ball, at(99.4, 35.6)],
			[st, at(99, 35)],
		]),
	];
	b.meta.type = "play";
	b.meta.tags = ["Wide play", "Crossing", "Overlaps"];
	notes(b, {
		stage: "Activity",
		category: "Attacking",
		ageGroup: "U13 and up",
		duration: "15 min",
		players: "4 attackers v 3 defenders",
		area: "Final third",
		description:
			"The midfielder finds the winger, who carries inside and takes the full-back with him. The right-back overlaps outside, receives in the space and crosses early for the striker attacking the near post.",
		coachingPoints: [
			"Winger: dribble inside at the full-back to open the outside lane",
			"Right-back: start the run as the pass is played, not after",
			"Cross early, between the goalkeeper and the defenders",
			"Striker: attack the near post at the last moment",
		],
		variations: [
			"Add a second striker for the far post",
			"The full-back can underlap inside instead",
		],
	});
});

const buildUp = board("soccer", "Build-up: split the center-backs", (b) => {
	const at = on("soccer");
	const gk = createPlayer(...at(3, 34), "home", {
		number: 1,
		label: "GK",
		keeper: true,
	});
	const cb1 = createPlayer(...at(14, 27), "home", { number: 4, label: "CB" });
	const cb2 = createPlayer(...at(14, 41), "home", { number: 5, label: "CB" });
	const dm = createPlayer(...at(26, 34), "home", { number: 6, label: "DM" });
	const lb = createPlayer(...at(24, 8), "home", { number: 3, label: "LB" });
	const rb = createPlayer(...at(24, 60), "home", { number: 2, label: "RB" });
	const st = createPlayer(...at(22, 34), "away", { number: 9, label: "ST" });
	const lw = createPlayer(...at(30, 16), "away", { number: 11, label: "LW" });
	const rw = createPlayer(...at(30, 52), "away", { number: 7, label: "RW" });
	const ball = createBall(...at(3.8, 34.4));
	b.nodes.push(gk, cb1, cb2, dm, lb, rb, st, lw, rw, ball);
	b.drawings.push(
		arrow("run", at(13, 26), at(10, 13)),
		arrow("run", at(13, 42), at(10, 55)),
		arrow("run", at(25, 61), at(40, 64)),
		arrow("run", at(25, 7), at(40, 4)),
		arrow("pass", at(4, 35), at(10, 54.5)),
		arrow("pass", at(11, 56.5), at(39.5, 63.5)),
	);
	b.steps = [
		step(1, 1.2, [
			[cb1, at(10, 12)],
			[cb2, at(10, 56)],
			[lb, at(40, 4)],
			[rb, at(40, 64)],
			[dm, at(20, 34)],
		]),
		step(2, 1, [
			[ball, at(10.6, 55.6)],
			[st, at(16, 47)],
			[rw, at(28, 58)],
		]),
		step(3, 1, [
			[ball, at(40.6, 63.4)],
			[st, at(13, 52)],
		]),
	];
	b.meta.type = "play";
	b.meta.tags = ["Build-up", "Playing out from the back"];
	notes(b, {
		stage: "Activity",
		category: "Build-up",
		ageGroup: "U12 and up",
		duration: "20 min",
		players: "6 v 3 (+ goalkeeper)",
		area: "Defensive third",
		description:
			"From a goal kick, the center-backs split to the edges of the box and the full-backs push high and wide. The goalkeeper plays the center-back away from the striker's press, and the center-back plays the full-back before the winger arrives.",
		coachingPoints: [
			"Center-backs: split wide and open your body to the field",
			"Full-backs: high and wide, on the touchline",
			"Goalkeeper: pass to the side the striker isn't covering",
			"Play forward early, before the press arrives",
		],
		variations: [
			"The defensive midfielder drops between the center-backs",
			"Add a fourth presser",
		],
	});
});

// ---------------------------------------------------------------- Futsal ---

const rotation = board("futsal", "Pass and follow (3-1 rotation)", (b) => {
	const at = on("futsal");
	const gk = createPlayer(...at(1, 10), "home", {
		number: 1,
		label: "GK",
		keeper: true,
	});
	const fixo = createPlayer(...at(13, 10), "home", {
		number: 4,
		label: "Fixo",
	});
	const ala1 = createPlayer(...at(19, 3), "home", { number: 7, label: "Ala" });
	const ala2 = createPlayer(...at(19, 17), "home", {
		number: 11,
		label: "Ala",
	});
	const pivot = createPlayer(...at(31, 10), "home", {
		number: 9,
		label: "Pivot",
	});
	const d1 = createPlayer(...at(23, 6), "away", { number: 5 });
	const d2 = createPlayer(...at(23, 14), "away", { number: 8 });
	const d3 = createPlayer(...at(29, 10.5), "away", { number: 4 });
	const ball = createBall(...at(13.6, 10.3));
	b.nodes.push(gk, fixo, ala1, ala2, pivot, d1, d2, d3, ball);
	b.drawings.push(
		arrow("pass", at(14, 9.5), at(18.5, 3.5)),
		arrow("run", at(14, 9), at(25, 2)),
		arrow("dribble", at(18.5, 4), at(13.5, 9)),
		arrow("pass", at(14, 10), at(30.5, 10)),
	);
	b.steps = [
		step(1, 0.9, [[ball, at(19.4, 3.4)]]),
		step(2, 1.2, [
			[fixo, at(25, 2), [at(20, 1.5)]],
			[ala1, at(13, 9)],
			[ball, at(13.6, 9.3)],
			[ala2, at(16, 14)],
			[d1, at(22, 4)],
		]),
		step(3, 0.9, [
			[ball, at(30.4, 10.2)],
			[d3, at(30, 11.5)],
		]),
	];
	b.meta.type = "drill";
	b.meta.tags = ["Rotations", "Possession", "3-1"];
	notes(b, {
		stage: "Activity",
		category: "Attacking",
		ageGroup: "U14 and up",
		duration: "15 min",
		players: "5 v 3, then 5 v 4",
		area: "Full court",
		description:
			"In a 3-1, the fixo passes to an ala and follows the pass outside him. The ala carries the ball inside into the fixo's space and the other ala balances behind. With the defense pulled wide, the new fixo plays into the pivot.",
		coachingPoints: [
			"Pass and move straight away: never pass and watch",
			"The ala carries inside with the first touch",
			"Always keep one player behind the ball",
			"Pivot: show for the ball with your back to goal",
		],
		variations: [
			"Follow inside the ala instead of outside",
			"Add the fourth defender",
		],
	});
});

// -------------------------------------------------------------- Handball ---

const cross = board("handball", "Crossing in the back court", (b) => {
	const at = on("handball");
	const lb = createPlayer(...at(27, 4), "home", { number: 3, label: "LB" });
	const cb = createPlayer(...at(26, 10), "home", { number: 5, label: "CB" });
	const rb = createPlayer(...at(27, 16), "home", { number: 7, label: "RB" });
	const piv = createPlayer(...at(34.5, 9), "home", { number: 9, label: "P" });
	const lw = createPlayer(...at(37.5, 1), "home", { number: 2, label: "LW" });
	const rw = createPlayer(...at(37.5, 19), "home", { number: 11, label: "RW" });
	const d1 = createPlayer(...at(33.5, 5), "away", { number: 4 });
	const d2 = createPlayer(...at(33, 8.5), "away", { number: 6 });
	const d3 = createPlayer(...at(33, 11.5), "away", { number: 8 });
	const d4 = createPlayer(...at(33.5, 15), "away", { number: 10 });
	const gk = createPlayer(...at(39.3, 10), "away", {
		number: 1,
		label: "GK",
		keeper: true,
	});
	const ball = createBall(...at(26.6, 10.3));
	b.nodes.push(lb, cb, rb, piv, lw, rw, d1, d2, d3, d4, gk, ball);
	b.drawings.push(
		arrow("dribble", at(26.5, 9.5), at(29, 6.5)),
		arrow("run", at(27.5, 4.5), at(29.5, 10)),
		arrow("pass", at(29.5, 10.5), at(39.5, 9)),
	);
	b.steps = [
		step(1, 1, [
			[cb, at(29, 6.5)],
			[ball, at(29.5, 6.8)],
			[lb, at(28, 9.5), [at(26.5, 6.5)]],
			[d1, at(32, 6.2)],
			[d2, at(32.4, 7.4)],
		]),
		step(2, 0.6, [[ball, at(28.4, 9.9)]]),
		step(3, 0.8, [
			[lb, at(30.5, 10.2)],
			[ball, at(31, 10.4)],
			[d3, at(32.5, 11)],
		]),
		step(4, 0.5, [
			[ball, at(39.6, 8.8)],
			[gk, at(39.4, 9.6)],
		]),
	];
	b.meta.type = "play";
	b.meta.tags = ["Back court", "Crossing", "Shooting"];
	notes(b, {
		stage: "Activity",
		category: "Attacking",
		ageGroup: "U14 and up",
		duration: "15 min",
		players: "6 v 4 (+ goalkeeper)",
		area: "Attacking half",
		description:
			"The center back runs diagonally at the gap between the left-side defenders with the ball. The left back crosses behind him into the middle, takes the short pass at full speed and shoots from 9 m.",
		coachingPoints: [
			"Center back: run at a defender to fix him before passing",
			"Left back: cross behind, close to the ball carrier",
			"Pass at chest height, into the runner's stride",
			"Shoot in the jump, high or low and away from the goalkeeper",
		],
		variations: [
			"The center back keeps it and breaks through",
			"Cross on the right with the right back",
		],
	});
});

// ------------------------------------------------------------ Ice hockey ---

const breakout = board("icehockey", "Breakout up the boards", (b) => {
	const at = on("icehockey");
	const d1 = createPlayer(...at(1.6, 13), "home", { number: 4, label: "D" });
	const d2 = createPlayer(...at(7, 21), "home", { number: 5, label: "D" });
	const lw = createPlayer(...at(12, 2), "home", { number: 17, label: "LW" });
	const c = createPlayer(...at(10, 14), "home", { number: 19, label: "C" });
	const rw = createPlayer(...at(12, 24), "home", { number: 21, label: "RW" });
	const f1 = createPlayer(...at(6, 9), "away", { number: 9, label: "F1" });
	const puck = createBall(...at(1.6, 12.4));
	b.nodes.push(d1, d2, lw, c, rw, f1, puck);
	b.drawings.push(
		arrow("dribble", at(1.6, 12), at(2.5, 7.5)),
		arrow("pass", at(3, 7), at(11.5, 2.5)),
		arrow("run", at(10.5, 13.5), at(21, 8.5)),
		arrow("pass", at(12.5, 2.5), at(21.5, 8)),
	);
	b.steps = [
		step(1, 1.1, [
			[d1, at(2.4, 7.5), [at(1.2, 10)]],
			[puck, at(2.8, 7)],
			[f1, at(4, 8.5)],
		]),
		step(2, 0.8, [
			[puck, at(11.6, 2.6)],
			[c, at(15, 10), [at(13, 12.5)]],
			[f1, at(3.5, 7.2)],
		]),
		step(3, 1, [
			[puck, at(21.4, 8.4)],
			[c, at(21, 8.2)],
			[lw, at(21, 3)],
			[rw, at(21, 22)],
			[d2, at(12, 18)],
		]),
	];
	b.meta.type = "play";
	b.meta.tags = ["Breakout", "Defensive zone", "Passing"];
	notes(b, {
		stage: "Activity",
		category: "Breakouts",
		ageGroup: "U13 and up",
		duration: "15 min",
		players: "5 v 1, then 5 v 2",
		area: "Defensive zone to neutral zone",
		description:
			"The defenseman picks up the puck behind the net and carries it out to the strong side, away from the forechecker. He passes up the boards to the winger on the hash marks, who bumps it into the middle for the center swinging through with speed.",
		coachingPoints: [
			"D: look over your shoulder before you get to the puck",
			"Winger: stop on the boards at the hash marks, stick on the ice",
			"Center: swing low and arrive in the middle with speed",
			"First pass hard and flat, on the tape",
		],
		variations: [
			"Reverse behind the net to the other defenseman",
			"Winger skates it out himself",
		],
	});
});

// ---------------------------------------------------------- Field hockey ---

const giveAndGo = board("hockey", "Give-and-go into the circle", (b) => {
	const at = on("hockey");
	const a = createPlayer(...at(64, 20), "home", { number: 10, label: "A" });
	const s = createPlayer(...at(75, 31), "home", { number: 9, label: "B" });
	const def = createPlayer(...at(71, 22), "away", { number: 3 });
	const gk = createPlayer(...at(90.6, 27.5), "away", {
		number: 1,
		label: "GK",
		keeper: true,
	});
	const ball = createBall(...at(64.8, 20.3));
	b.nodes.push(
		a,
		s,
		def,
		gk,
		ball,
		createCone(...at(68, 14)),
		createCone(...at(68, 34)),
	);
	b.drawings.push(
		arrow("pass", at(65, 21), at(74.5, 30.5)),
		arrow("run", at(65, 19.5), at(81, 21.5)),
		arrow("pass", at(75.5, 30.5), at(81.5, 22.5)),
		arrow("pass", at(82, 22.5), at(91, 26)),
	);
	b.steps = [
		step(1, 0.8, [
			[ball, at(74.6, 30.6)],
			[def, at(72.5, 24)],
		]),
		step(2, 1, [
			[a, at(81, 21.5), [at(73, 17.5)]],
			[s, at(75.5, 30)],
			[ball, at(75.9, 30)],
		]),
		step(3, 0.7, [[ball, at(81.6, 22.2)]]),
		step(4, 0.6, [
			[ball, at(91.3, 26.2)],
			[gk, at(90.4, 26.4)],
		]),
	];
	b.meta.type = "drill";
	b.meta.tags = ["Passing", "Circle entries", "Shooting"];
	notes(b, {
		stage: "Activity",
		category: "Attacking",
		ageGroup: "U12 and up",
		duration: "15 min",
		players: "2 v 1 (+ goalkeeper)",
		area: "Attacking 23 m",
		description:
			"The attacker passes to the support player and sprints past the defender's blind side. The return pass goes into the space inside the circle, and the attacker shoots first time.",
		coachingPoints: [
			"Pass and sprint: go the moment the ball leaves your stick",
			"Run on the defender's blind side",
			"Return pass into space, ahead of the runner",
			"Shoot early, low to the corners",
		],
		variations: [
			"Defender may intercept the return pass",
			"Finish with a deflection at the post",
		],
	});
});

// -------------------------------------------------------------- Baseball ---

const groundBall = board(
	"baseball",
	"Ground ball to short, throw to first",
	(b) => {
		const at = on("baseball", "half");
		// Home plate is at (70, 122) m on the full field, the bases 27.43 m apart.
		const p = createPlayer(...at(70, 103.6), "home", { number: 1, label: "P" });
		const catcher = createPlayer(...at(70, 125), "home", {
			number: 2,
			label: "C",
		});
		const first = createPlayer(...at(87, 97), "home", {
			number: 3,
			label: "1B",
		});
		const second = createPlayer(...at(80, 88), "home", {
			number: 4,
			label: "2B",
		});
		const third = createPlayer(...at(53, 100), "home", {
			number: 5,
			label: "3B",
		});
		const ss = createPlayer(...at(59, 90), "home", { number: 6, label: "SS" });
		const runner = createPlayer(...at(72.6, 121.2), "away", {
			number: 12,
			label: "R",
		});
		const ball = createBall(...at(70.6, 121.4));
		b.nodes.push(p, catcher, first, second, third, ss, runner, ball);
		b.drawings.push(
			arrow("pass", at(70, 121), at(60, 92)),
			arrow("pass", at(60.5, 91.5), at(88.5, 101.8)),
			arrow("run", at(73.5, 120.5), at(88.5, 103.5)),
		);
		b.steps = [
			step(1, 1, [
				[ball, at(60.2, 92)],
				[ss, at(60, 91.4)],
				[first, at(88.6, 102)],
				[runner, at(77.5, 116)],
				[second, at(76, 86)],
			]),
			step(2, 0.8, [
				[ball, at(88.8, 101.6)],
				[runner, at(84, 108)],
			]),
		];
		b.meta.type = "drill";
		b.meta.tags = ["Infield", "Fielding", "Throwing"];
		notes(b, {
			stage: "Activity",
			category: "Defense",
			ageGroup: "U11 and up",
			duration: "15 min",
			players: "Full infield + runners",
			area: "Infield",
			description:
				"The coach hits ground balls to short. The shortstop fields in front, sets his feet and throws to first; the first baseman gets to the bag and gives a target. Runners go from home on contact so the throw is against the clock.",
			coachingPoints: [
				"Charge the ball and field it in front of you",
				"Glove down early, eyes on the ball into the glove",
				"Step to the target as you throw",
				"First base: get to the bag fast, then stretch to the throw",
			],
			variations: [
				"Ground balls to the other infielders",
				"A runner on first: turn the double play",
			],
		});
	},
	"half",
);

// ----------------------------------------------------- American football ---

const slantFlat = board(
	"americanfootball",
	"Slant-flat combination",
	(b) => {
		// A half field, the end zone at the top: "along" is meters from the top end line.
		const field = on("americanfootball", "half");
		const yd = (yards: number) => yards * YARD;
		const los = yd(10 + 35); // the line of scrimmage, on their 35
		/** `downfield` meters past the line of scrimmage (negative: behind it). */
		const at = (downfield: number, across: number) =>
			field(los - downfield, across);
		const mid = yd(160 / 3) / 2;
		b.display.playerScale = 0.85;
		const center = createPlayer(...at(-0.8, mid), "home", {
			number: 55,
			label: "C",
		});
		const line = [-6, -3, 3, 6].map((dx, i) =>
			createPlayer(...at(-0.8, mid + dx), "home", {
				number: [77, 66, 64, 72][i],
				label: ["T", "G", "G", "T"][i],
			}),
		);
		const qb = createPlayer(...at(-yd(5), mid), "home", {
			number: 12,
			label: "QB",
		});
		const x = createPlayer(...at(-0.8, 8), "home", { number: 81, label: "X" });
		const slot = createPlayer(...at(-2, 15), "home", {
			number: 11,
			label: "S",
		});
		const cb = createPlayer(...at(yd(5), 7), "away", {
			number: 24,
			label: "CB",
		});
		const lb = createPlayer(...at(yd(5), 22), "away", {
			number: 52,
			label: "LB",
		});
		const dl = [-1, 1].map((d, i) =>
			createPlayer(...at(1.2, mid + d * 4.5), "away", {
				number: [93, 97][i],
				label: "DL",
			}),
		);
		const ball = createBall(...at(0, mid));
		b.nodes.push(center, ...line, qb, x, slot, cb, lb, ...dl, ball);
		b.drawings.push(
			arrow("run", at(0.5, 8), at(4, 8.5)),
			arrow("run", at(4.5, 9), at(10, 16)),
			arrow("run", at(-1.5, 14), at(1.8, 4.4)),
			arrow("pass", at(-yd(5) + 0.8, mid - 0.8), at(10, 15.5)),
		);
		b.steps = [
			step(1, 0.6, [[ball, at(-yd(5) + 0.6, mid)]]),
			step(2, 0.8, [
				[x, at(4, 8.5)],
				[slot, at(0.5, 9.5)],
				[cb, at(3.5, 7)],
				[lb, at(4, 21.5)],
			]),
			step(3, 0.8, [
				[x, at(7.5, 13)],
				[slot, at(1.8, 4)],
				[cb, at(2.5, 5.5)],
				[lb, at(5, 21)],
			]),
			step(4, 0.8, [
				[ball, at(10.4, 15.6)],
				[x, at(10, 16)],
				[lb, at(6.5, 20.5)],
			]),
		];
		b.meta.type = "play";
		b.meta.tags = ["Passing game", "Quick game", "Routes"];
		notes(b, {
			stage: "Activity",
			category: "Offense",
			ageGroup: "U14 and up",
			duration: "15 min",
			players: "7 on offense v 4",
			area: "Their 35 to the end zone",
			description:
				"The X receiver runs a three-step slant and the slot runs to the flat underneath. The cornerback can't cover both: if he jumps the flat, the quarterback throws the slant behind him; if he stays, the ball goes to the flat.",
			coachingPoints: [
				"QB: read the cornerback, not the receivers",
				"X: three hard steps, then plant and cut at 45°",
				"Slot: get width fast, eyes back to the QB",
				"Throw the slant on the receiver's third step, away from the linebacker",
			],
			variations: [
				"Run it to both sides",
				"Add a safety: throw the flat more often",
			],
		});
	},
	"half",
);

// ----------------------------------------------------------------- Rugby ---

const twoOnOne = board("rugby", "2 v 1: draw and pass", (b) => {
	const at = on("rugby");
	const carrier = createPlayer(...at(68, 25), "home", {
		number: 12,
		label: "12",
	});
	const support = createPlayer(...at(66, 37), "home", {
		number: 13,
		label: "13",
	});
	const def = createPlayer(...at(86, 31), "away", { number: 12, label: "12" });
	const ball = createBall(...at(68.8, 25.4));
	b.nodes.push(
		carrier,
		support,
		def,
		ball,
		createCone(...at(70, 18)),
		createCone(...at(70, 46)),
	);
	b.drawings.push(
		arrow("run", at(69, 25.5), at(81, 28.5)),
		arrow("run", at(67, 37.5), at(79, 39.5)),
		arrow("pass", at(81.5, 29), at(80.5, 39)),
		arrow("run", at(82, 40), at(112, 40)),
	);
	b.steps = [
		step(1, 1.2, [
			[carrier, at(81, 28)],
			[ball, at(81.7, 28.5)],
			[support, at(78.5, 39.5)],
			[def, at(83.5, 29)],
		]),
		step(2, 0.6, [
			[ball, at(80.8, 39.8)],
			[support, at(80.5, 39.5)],
			[def, at(82.5, 28.5)],
		]),
		step(3, 1.2, [
			[support, at(112, 40)],
			[ball, at(112.6, 40.3)],
			[carrier, at(88, 31)],
		]),
	];
	b.meta.type = "drill";
	b.meta.tags = ["Passing", "Decision making", "Attack"];
	notes(b, {
		stage: "Activity",
		category: "Attack",
		ageGroup: "U10 and up",
		duration: "12 min",
		players: "2 v 1",
		area: "40 m to the try line, 28 m wide (the cones)",
		description:
			"The ball carrier runs straight at the defender's inside shoulder to hold him. The support player stays wide and a little behind; once the defender commits, the carrier passes and the support player scores.",
		coachingPoints: [
			"Carrier: run at the defender, not across the field",
			"Draw the defender, then pass: two hands, to the support player's chest",
			"Support: stay wide and deep, call for the ball",
			"If the defender drifts to the support, the carrier goes himself",
		],
		variations: [
			"3 v 2 in a wider channel",
			"Defender starts closer: quicker decisions",
		],
	});
});

// ------------------------------------------------------------ Basketball ---

const pickAndRoll = board("basketball", "Pick and roll", (b) => {
	const at = on("basketball");
	const pg = createPlayer(...at(17.5, 7.5), "home", { number: 1, label: "PG" });
	const c = createPlayer(...at(22.5, 10.5), "home", { number: 5, label: "C" });
	const x1 = createPlayer(...at(18.7, 7.4), "away", { number: 3, label: "X1" });
	const x5 = createPlayer(...at(23.8, 9.6), "away", {
		number: 15,
		label: "X5",
	});
	const ball = createBall(...at(17.9, 8));
	b.nodes.push(pg, c, x1, x5, ball);
	b.drawings.push(
		arrow("run", at(22, 10), at(19.2, 8.6)),
		arrow("dribble", at(18, 8.5), at(21, 11.3)),
		arrow("run", at(19.5, 9), at(24.8, 7.9)),
		arrow("pass", at(21.3, 11), at(24.6, 8.3)),
	);
	b.steps = [
		step(1, 0.9, [[c, at(19.2, 8.6)]]),
		step(2, 1.1, [
			[pg, at(21, 11.3), [at(18.6, 10.2)]],
			[ball, at(21.4, 11.6)],
			[x1, at(18.8, 8.1)],
			[x5, at(22.2, 10.4)],
		]),
		step(3, 0.9, [
			[c, at(24.8, 7.9), [at(21.5, 8.2)]],
			[x5, at(22.6, 10.8)],
		]),
		step(4, 0.5, [[ball, at(25, 8.4)]]),
	];
	b.meta.type = "play";
	b.meta.tags = ["Half court", "Pick and roll", "Two-man game"];
	notes(b, {
		stage: "Activity",
		category: "Offense",
		ageGroup: "U13 and up",
		duration: "15 min",
		players: "2 v 2",
		area: "Half court",
		description:
			"The center sets a screen on the point guard's defender. The guard uses it, dribbling hard off the center's hip; when the center's defender steps up to stop the ball, the center rolls to the basket and the guard passes to him for the finish.",
		coachingPoints: [
			"Screener: wide stance, still, at the defender's chest",
			"Guard: set up the defender first, then go shoulder to hip",
			"Roll the moment the guard clears the screen",
			"Pass with the hand away from the defender: bounce or lob",
		],
		variations: [
			"The defenders switch: post up the smaller player",
			"The center pops for a jump shot",
		],
	});
});

// ------------------------------------------------------------ Volleyball ---

const sideOut = board("volleyball", "Side-out: pass, set, spike", (b) => {
	const at = on("volleyball");
	const libero = createPlayer(...at(3, 4.5), "home", { number: 7, label: "L" });
	const outside = createPlayer(...at(3.6, 1.6), "home", { number: 4, label: "OH" });
	const opposite = createPlayer(...at(3.6, 7.4), "home", { number: 2, label: "OPP" });
	const setter = createPlayer(...at(7.6, 6.6), "home", { number: 3, label: "S" });
	const middle = createPlayer(...at(7.4, 4.2), "home", { number: 5, label: "MB" });
	const server = createPlayer(...at(19.6, 6.8), "away", { number: 9, label: "S" });
	const blocker = createPlayer(...at(10.2, 4.4), "away", { number: 12, label: "MB" });
	const rightSide = createPlayer(...at(10.2, 1.8), "away", { number: 8, label: "OPP" });
	const digger = createPlayer(...at(15, 6.2), "away", { number: 1, label: "L" });
	const ball = createBall(...at(19.1, 6.9));
	b.nodes.push(libero, outside, opposite, setter, middle, server, blocker, rightSide, digger, ball);
	b.drawings.push(
		arrow("pass", at(18.8, 6.8), at(3.6, 4.6)),
		arrow("pass", at(3.6, 4.4), at(7.4, 6)),
		arrow("pass", at(7.6, 5.8), at(8.4, 1.8)),
		arrow("run", at(4, 1.8), at(8, 1.9)),
		arrow("pass", at(8.6, 1.9), at(15.4, 7)),
	);
	b.steps = [
		// The serve, deep to the libero.
		step(1, 1.1, [
			[ball, at(3.5, 4.7), [at(11, 5.6)]],
			[libero, at(3.1, 4.6)],
			[digger, at(14.8, 5.2)],
		]),
		// The pass up to the setter; the outside hitter backs off to start her run.
		step(2, 1.0, [
			[ball, at(7.7, 5.9), [at(5.8, 5.3)]],
			[setter, at(7.9, 6.1)],
			[outside, at(4.4, 1.2)],
			[middle, at(8.2, 4.4)],
		]),
		// A high set to the left antenna; she approaches, the block comes across.
		step(3, 1.1, [
			[ball, at(8.5, 1.9), [at(8.2, 3.8)]],
			[outside, at(8, 1.9), [at(6, 1.4)]],
			[rightSide, at(9.9, 1.9)],
			[blocker, at(9.9, 2.6)],
			[digger, at(13.8, 3.6)],
		]),
		// The spike, cross-court past the block.
		step(4, 0.5, [[ball, at(15.6, 7.2)]]),
	];
	b.meta.type = "play";
	b.meta.tags = ["Side-out", "Serve receive", "Attack"];
	notes(b, {
		stage: "Activity",
		category: "Serve receive",
		ageGroup: "U14 and up",
		duration: "15 min",
		players: "6 v 4 and a server",
		area: "Full court",
		description:
			"The side-out in three touches. The libero passes the serve up to the setter at the right of the net, the setter sets high to the left antenna, and the outside hitter, who backed off the net to start her run, spikes cross-court past the block.",
		coachingPoints: [
			"Pass high and a step off the net, so the setter can set anything",
			"Hitter: back off early, then a full four-step approach",
			"Setter: face the left antenna before the ball arrives",
			"Hit cross-court when the block closes the line",
		],
		variations: ["Set the middle for a quick attack", "Set the opposite at the right antenna"],
	});
});

// ----------------------------------------------------------------- Files ---

const files: [string, Board][] = [
	["soccer-overlapping-full-back.lineup", overlap],
	["soccer-build-up-split-center-backs.lineup", buildUp],
	["futsal-pass-and-follow.lineup", rotation],
	["handball-crossing-in-the-back-court.lineup", cross],
	["icehockey-breakout-up-the-boards.lineup", breakout],
	["fieldhockey-give-and-go.lineup", giveAndGo],
	["baseball-ground-ball-to-short.lineup", groundBall],
	["americanfootball-slant-flat.lineup", slantFlat],
	["rugby-2v1-draw-and-pass.lineup", twoOnOne],
	["basketball-pick-and-roll.lineup", pickAndRoll],
	["volleyball-side-out.lineup", sideOut],
];
for (const [name, b] of files)
	writeFileSync(`examples/${name}`, encodeBoardFile(b));
console.log(`Wrote ${files.length} example files.`);
