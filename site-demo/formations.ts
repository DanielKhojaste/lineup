// Starting formations for the website's board: both teams lined up for each
// sport, with nothing animated, for visitors to drag around.
import { spot } from "../scripts/example-kit";
import { createBall, createBoard, createPlayer } from "../src/model/board";
import { Sport, YARD } from "../src/model/sports";
import { Board } from "../src/model/types";

type Spot = [number, number, number, string]; // along, across (meters), number, label

function lineup(sport: Sport, title: string, home: Spot[], away: Spot[], ball: [number, number]): Board {
	const b = createBoard(title, { sport, variant: "full" });
	const at = (m: number, w: number) => spot(sport, m, w);
	const keeper = (label: string) => label === "GK" || label === "G";
	for (const [m, w, number, label] of home)
		b.nodes.push(createPlayer(...at(m, w), "home", { number, label, keeper: keeper(label) }));
	for (const [m, w, number, label] of away)
		b.nodes.push(createPlayer(...at(m, w), "away", { number, label, keeper: keeper(label) }));
	b.nodes.push(createBall(...at(...ball)));
	b.meta.type = "lineup";
	return b;
}

/** Mirror a team to the other end: the away side of the same shape. */
const mirror = (length: number, team: Spot[]): Spot[] => team.map(([m, w, n, l]) => [length - m, w, n, l]);

const soccerHome: Spot[] = [
	[5, 34, 1, "GK"],
	[22, 9, 3, "LB"],
	[18, 26, 4, "CB"],
	[18, 42, 5, "CB"],
	[22, 59, 2, "RB"],
	[32, 34, 6, "DM"],
	[40, 21, 8, "CM"],
	[40, 47, 10, "CM"],
	[50, 10, 11, "LW"],
	[51, 34, 9, "ST"],
	[50, 58, 7, "RW"],
];
const soccerAway: Spot[] = mirror(105, [
	[5, 34, 1, "GK"],
	[20, 10, 3, "LB"],
	[18, 27, 4, "CB"],
	[18, 41, 5, "CB"],
	[20, 58, 2, "RB"],
	[35, 10, 11, "LM"],
	[34, 27, 6, "CM"],
	[34, 41, 8, "CM"],
	[35, 58, 7, "RM"],
	[47, 28, 9, "ST"],
	[47, 40, 10, "ST"],
]);

const futsalHome: Spot[] = [
	[2, 10, 1, "GK"],
	[9, 10, 4, "FX"],
	[14, 4, 7, "AL"],
	[14, 16, 8, "AL"],
	[18.5, 10, 9, "PV"],
];
const futsalAway = mirror(40, [
	[2, 10, 1, "GK"],
	[10, 6, 5, "FX"],
	[10, 14, 4, "FX"],
	[15, 5, 7, "AL"],
	[15, 15, 10, "PV"],
]);

// Basketball: five out on offense at the right basket, man-to-man.
const basketballHome: Spot[] = [
	[17, 7.5, 1, "PG"],
	[20.5, 2, 2, "SG"],
	[20.5, 13, 3, "SF"],
	[25.5, 1.5, 4, "PF"],
	[25.5, 13.5, 5, "C"],
];
const basketballAway: Spot[] = [
	[18.5, 7.5, 1, "X1"],
	[21.5, 3, 2, "X2"],
	[21.5, 12, 3, "X3"],
	[25.5, 3.2, 4, "X4"],
	[25.5, 11.8, 5, "X5"],
];

// Volleyball: rotation 1, both teams in base positions.
const volleyballHome: Spot[] = [
	[7.5, 1.5, 4, "OH"],
	[7.5, 4.5, 5, "MB"],
	[7.5, 7.5, 2, "OPP"],
	[2.5, 1.5, 7, "L"],
	[2.5, 4.5, 6, "OH"],
	[1.5, 7.5, 3, "S"],
];
const volleyballAway = mirror(18, volleyballHome).map(([m, w, n, l]) => [m, 9 - w, n + 10, l] as Spot);

const handballHome: Spot[] = [
	[1.5, 10, 1, "GK"],
	[30, 3, 9, "LW"],
	[27, 6.5, 10, "LB"],
	[26, 10, 11, "CB"],
	[27, 13.5, 12, "RB"],
	[30, 17, 13, "RW"],
	[34.5, 10, 14, "P"],
];
const handballAway: Spot[] = [
	[38.5, 10, 1, "GK"],
	[33.6, 2.5, 2, ""],
	[33, 6.5, 3, ""],
	[32.5, 9, 4, ""],
	[32.5, 11, 5, ""],
	[33, 13.5, 6, ""],
	[33.6, 17.5, 7, ""],
];

// Ice hockey: lined up for the opening face-off.
const iceHome: Spot[] = [
	[4.5, 12.95, 30, "G"],
	[22, 7, 4, "D"],
	[22, 19, 2, "D"],
	[28.9, 12.95, 19, "C"],
	[28.5, 4, 17, "LW"],
	[28.5, 22, 21, "RW"],
];
const iceAway = mirror(60.96, iceHome).map(([m, w, n, l]) => [m, w, n + 50, l] as Spot);

const fieldHockeyHome: Spot[] = [
	[4, 27.5, 1, "GK"],
	[16, 12, 2, "D"],
	[14, 27.5, 3, "D"],
	[16, 43, 4, "D"],
	[25, 27.5, 5, "M"],
	[29, 9, 6, "M"],
	[29, 46, 7, "M"],
	[33, 27.5, 8, "M"],
	[39, 8, 9, "F"],
	[40, 27.5, 10, "F"],
	[39, 47, 11, "F"],
];
const fieldHockeyAway = mirror(91.4, fieldHockeyHome);

// Baseball: the defense in the field, a batter at the plate.
const baseballHome: Spot[] = [
	[70, 103.6, 1, "P"],
	[70, 125, 2, "C"],
	[87.5, 99, 3, "1B"],
	[79, 86, 4, "2B"],
	[60, 87, 6, "SS"],
	[52.5, 99, 5, "3B"],
	[38, 58, 7, "LF"],
	[70, 46, 8, "CF"],
	[102, 58, 9, "RF"],
];
const baseballAway: Spot[] = [[68.5, 122.5, 24, "B"]];

// Football: an I-formation against a 4-3, the ball on the 50.
const los = 60 * YARD;
const footballHome: Spot[] = [
	[los - 0.8, 24.4, 55, "C"],
	[los - 0.8, 22, 66, "G"],
	[los - 0.8, 26.8, 62, "G"],
	[los - 0.8, 19.6, 74, "T"],
	[los - 0.8, 29.2, 71, "T"],
	[los - 0.8, 31.8, 88, "TE"],
	[los - 0.8, 5, 80, "WR"],
	[los - 2.4, 44, 11, "WR"],
	[los - 2.6, 24.4, 12, "QB"],
	[los - 6, 24.4, 44, "FB"],
	[los - 9.2, 24.4, 28, "RB"],
];
const footballAway: Spot[] = [
	[los + 1.4, 22.2, 90, "DT"],
	[los + 1.4, 26.8, 93, "DT"],
	[los + 1.4, 17.8, 97, "DE"],
	[los + 1.4, 31.4, 91, "DE"],
	[los + 6, 19, 52, "LB"],
	[los + 6, 24.4, 54, "LB"],
	[los + 6, 30, 56, "LB"],
	[los + 7, 5, 24, "CB"],
	[los + 7, 44, 21, "CB"],
	[los + 14, 15, 33, "S"],
	[los + 14, 34, 31, "S"],
];

// Rugby: a backline off a ruck, the defense flat across.
const rugbyHome: Spot[] = [
	[59.5, 19, 1, ""],
	[60.5, 22.5, 4, ""],
	[59.5, 26, 7, ""],
	[56.5, 28, 9, "SH"],
	[52.5, 34, 10, "FH"],
	[50, 41, 12, "C"],
	[47.5, 48, 13, "C"],
	[45, 56, 14, "W"],
	[39, 44, 15, "FB"],
];
const rugbyAway: Spot[] = [
	[63.5, 19, 1, ""],
	[63.5, 24.5, 3, ""],
	[64.5, 31, 9, ""],
	[64.5, 37.5, 10, ""],
	[64.5, 44, 12, ""],
	[64.5, 50.5, 13, ""],
	[64.5, 57, 11, ""],
	[79, 42, 15, ""],
];

export const FORMATIONS: Record<string, () => Board> = {
	soccer: () => lineup("soccer", "4-3-3 against 4-4-2", soccerHome, soccerAway, [52.5, 34]),
	futsal: () => lineup("futsal", "1-2-1 against 2-2", futsalHome, futsalAway, [20, 10]),
	basketball: () => lineup("basketball", "Five out", basketballHome, basketballAway, [17.5, 8]),
	volleyball: () => lineup("volleyball", "Rotation 1", volleyballHome, volleyballAway, [1.2, 7.8]),
	handball: () => lineup("handball", "3-3 against 6-0", handballHome, handballAway, [26.5, 10.6]),
	icehockey: () => lineup("icehockey", "Opening face-off", iceHome, iceAway, [30.48, 12.95]),
	fieldhockey: () => lineup("hockey", "3-4-3", fieldHockeyHome, fieldHockeyAway, [45.7, 27.5]),
	baseball: () => lineup("baseball", "The defense", baseballHome, baseballAway, [70.4, 103.2]),
	americanfootball: () => lineup("americanfootball", "I-formation against a 4-3", footballHome, footballAway, [los, 24.4]),
	rugby: () => lineup("rugby", "Backline off a ruck", rugbyHome, rugbyAway, [60.8, 24.6]),
};
