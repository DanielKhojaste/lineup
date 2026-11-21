import { SVGProps } from "react";

const CIRCLE = "M5 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0";

/** Stroke icons on a 24 × 24 grid. */
export const ICONS = {
	select: "M6 3l12 7.5-5.5 1.5-2.5 5.5z",
	player: CIRCLE,
	keeper: `${CIRCLE}M9.5 12h5`,
	cone: "M12 4l6 15H6zM4 19h16",
	ball: `${CIRCLE}M12 8.5l3 2.2-1.1 3.6h-3.8L9 10.7z`,
	basketball: `${CIRCLE}M5 12h14M12 5v14M8.2 6.2c2.3 3.2 2.3 8.4 0 11.6M15.8 6.2c-2.3 3.2-2.3 8.4 0 11.6`,
	volleyball: `${CIRCLE}M12 12V5M12 12l6.1 3.5M12 12l-6.1 3.5M8.5 6c1.5 3.5 4.5 5.5 9.9 5M18.6 15.2c-3.3-.3-6.4 1.2-8.6 4.3M6.4 14.9c1.6-3.2 1.4-6.4-.3-9`,
	hockeyBall: "M7.5 12a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0",
	// An oval ball seen from the side: a football with laces, a rugby ball with its bands.
	americanfootball: "M3.5 12c2.5-4.5 5.5-6.5 8.5-6.5s6 2 8.5 6.5c-2.5 4.5-5.5 6.5-8.5 6.5s-6-2-8.5-6.5zM9 12h6M10.2 10.6v2.8M12 10.6v2.8M13.8 10.6v2.8",
	rugby: "M3.5 12c2.5-4.5 5.5-6.5 8.5-6.5s6 2 8.5 6.5c-2.5 4.5-5.5 6.5-8.5 6.5s-6-2-8.5-6.5zM8 6.6c1.4 3.4 1.4 7.4 0 10.8M16 6.6c-1.4 3.4-1.4 7.4 0 10.8",
	baseball: `${CIRCLE}M7.2 5.8c1.9 2.4 1.9 10 0 12.4M16.8 5.8c-1.9 2.4-1.9 10 0 12.4`,
	// A puck seen from the side: a short, wide cylinder.
	puck: "M4 10c0-1.7 3.6-3 8-3s8 1.3 8 3v4c0 1.7-3.6 3-8 3s-8-1.3-8-3zM4 10c0 1.7 3.6 3 8 3s8-1.3 8-3",
	undo: "M9 6L4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3",
	redo: "M15 6l5 5-5 5M20 11H10a5 5 0 0 0 0 10h3",
	settings:
		"M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
	trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
	duplicate: "M8 8h12v12H8zM4 16V4h12",
	front: "M12 20V8M7 13l5-5 5 5M5 4h14",
	back: "M12 4v12M7 11l5 5 5-5M5 20h14",
	plus: "M12 5v14M5 12h14",
	goal: "M3 18V7h18v11M3 7l3 3h12l3-3M6 10v8M18 10v8",
	mannequin: "M12 3a2 2 0 1 0 0.01 0M9 21l1-9-3-3h10l-3 3 1 9",
	pole: "M12 3v18M9 21h6M12 3l5 3-5 3",
	run: "M5 19L18 6M11 6h7v7",
	pass: "M5 19l2.5-2.5M10 14l2.5-2.5M15 9l3-3M11 6h7v7",
	dribble: "M3 15c1.5-3 3 3 4.5 0s3 3 4.5 0 3 3 4.5 0M18 12l3 3-3 3",
	line: "M5 19L19 5",
	zone: "M4 6h16v12H4z",
	pen: "M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3",
	text: "M5 6h14M12 6v13M9 19h6",
	eraser: "M8 20h12M4 15l9-9 6 6-7 7H8z",
	rotate: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
	more: "M3.8 12a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0zM10.8 12a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0zM17.8 12a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0z",
	search: "M5 11a6 6 0 1 0 12 0a6 6 0 1 0-12 0M20 20l-4.5-4.5",
	// Four squares with a clear gap, so the strokes don't run into a thick cross in the middle.
	grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
	folder:
		"M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
	inbox: "M4 13l2-8h12l2 8M4 13v6h16v-6M4 13h5l1 2h4l1-2h5",
	chevronLeft: "M15 5l-7 7 7 7",
	chevronDown: "M6 9l6 6 6-6",
	chevronRight: "M9 5l7 7-7 7",
	download: "M12 4v11M7 10l5 5 5-5M5 20h14",
	upload: "M12 15V4M7 9l5-5 5 5M5 20h14",
	// Two layers: everything in the library.
	stack: "M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4",
	pencil: "M15.5 5.5l3 3M4 20l1-4L16 5a2.1 2.1 0 0 1 3 3L8 19z",
	panelBottom: "M4 5h16v14H4zM4 14h16",
	panelRight: "M4 5h16v14H4zM14 5v14",
	/** Make the board take the whole window. */
	expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
	/** Bring the menus back around the board. */
	collapse: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
	eyeOff: "M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM4 4l16 16",
	eye: "M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
	close: "M6 6l12 12M18 6L6 18",
	check: "M5 12l5 5L20 7",
	minus: "M6 12h12",
	box: "M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z",
	play: "M8 5.5v13l10-6.5z",
	pause: "M8 5v14M16 5v14",
	route: "M5 19a2 2 0 1 0 0.01 0M8 17c3-1 2-6 6-7s4-3 4-5M15 5h3v3",
	grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
	water: "M12 3.5c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-10z",
	print: "M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z",
	clock: "M12 4a8 8 0 1 0 0.01 0M12 8v4l3 2",
	session: "M5 5h14M5 10h14M5 15h9M5 20h6M17 15l3 2.5-3 2.5",
	note: "M6 4h9l3 3v13H6zM9 10h6M9 14h6M9 18h3",
	chevronUp: "M6 15l6-6 6 6",
	calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
	plan: "M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v4H4zM14 15h6v4h-6z",
	/** A match on the calendar. */
	flag: "M6 21V4M6 4h11l-2 4 2 4H6",
	/** Any other event on the calendar. */
	star: "M12 4l2.4 5 5.6.6-4.2 3.8 1.2 5.6L12 16.2 7 19l1.2-5.6L4 9.6 9.6 9z",
};

export type IconName = keyof typeof ICONS;

interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
	name: IconName;
	size?: number;
	/** Fill for closed shapes, e.g. a team color on a player icon. */
	fillColor?: string;
}

export function Icon({ name, size = 20, fillColor, ...rest }: IconProps) {
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={1.8}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
			focusable="false"
			{...rest}
		>
			<path d={ICONS[name]} fill={fillColor ?? "none"} />
		</svg>
	);
}
