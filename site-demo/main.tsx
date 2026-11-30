// The board on the website: Lineup's own board, without the tools, in a page
// the site shows in a frame. Two kinds:
//   play       an example play for the sport. It plays once on its own and
//              stops; "replay" plays it again. Nothing can be moved.
//   formation  both teams lined up for the sport, nothing animated. Visitors
//              drag the players around; "reset" lines them up again.
// Nothing is saved.
//
// The page talks to it with postMessage:
//   to the board:   { lineup: "sport", sport }  { lineup: "replay" }  { lineup: "reset" }
//                   { lineup: "bg", color: "#2d6a48" }
//   from the board: { lineup: "state", sport, mode, playing }
// The address sets the kind, the first sport and the background:
//   index.html?mode=formation&sport=basketball&bg=%2316191c
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import { useEffect, useRef, useState } from "react";
import ReactDOM from "react-dom/client";
import Board from "../src/components/board/Board";
import { ContextMenuProvider } from "../src/components/ui/ContextMenu";
import { decodeBoardFile } from "../src/model/file";
import { Board as BoardData } from "../src/model/types";
import { EditorProvider } from "../src/state/EditorContext";
import { PlaybackProvider, usePlayback } from "../src/state/PlaybackContext";
import "../src/styles/app.css";
import { ThemeProvider } from "../src/theme/ThemeProvider";
import americanfootball from "../examples/americanfootball-slant-flat.lineup?url";
import baseball from "../examples/baseball-ground-ball-to-short.lineup?url";
import basketball from "../examples/basketball-pick-and-roll.lineup?url";
import fieldhockey from "../examples/fieldhockey-give-and-go.lineup?url";
import futsal from "../examples/futsal-pass-and-follow.lineup?url";
import handball from "../examples/handball-crossing-in-the-back-court.lineup?url";
import icehockey from "../examples/icehockey-breakout-up-the-boards.lineup?url";
import rugby from "../examples/rugby-2v1-draw-and-pass.lineup?url";
import soccer from "../examples/soccer-overlapping-full-back.lineup?url";
import volleyball from "../examples/volleyball-side-out.lineup?url";
import { FORMATIONS } from "./formations";

const PLAYS: Record<string, string> = {
	soccer,
	futsal,
	basketball,
	volleyball,
	handball,
	icehockey,
	fieldhockey,
	baseball,
	americanfootball,
	rugby,
};

type Mode = "play" | "formation";

const params = new URLSearchParams(location.search);
const mode: Mode = params.get("mode") === "formation" ? "formation" : "play";
/** The color around the field: the page's own, so the frame doesn't show. */
function setBackground(color: string | null | undefined) {
	if (color && /^#[0-9a-f]{3,8}$/i.test(color)) document.documentElement.style.setProperty("--site-bg", color);
}
setBackground(params.get("bg"));
// The page can change it later too, when its own background changes.
window.addEventListener("message", (e) => {
	const data = e.data as { lineup?: string; color?: string };
	if (data?.lineup === "bg") setBackground(data.color);
});
document.documentElement.dataset.mode = mode;
// No right-click menu: on the website, the board is for watching and dragging.
window.addEventListener(
	"contextmenu",
	(e) => {
		e.preventDefault();
		e.stopPropagation();
	},
	true,
);

function tell(message: Record<string, unknown>) {
	if (window.parent !== window) window.parent.postMessage({ lineup: "state", mode, ...message }, "*");
}

/** Plays the board once, a moment after it opens, and again on "replay". */
function PlayOnce({ sport }: { sport: string }) {
	const playback = usePlayback();
	const playRef = useRef(playback.play);
	playRef.current = playback.play;
	const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

	useEffect(() => {
		if (still) return;
		const timer = window.setTimeout(() => playRef.current(), 700);
		return () => window.clearTimeout(timer);
	}, [still]);

	useEffect(() => tell({ sport, playing: playback.playing }), [sport, playback.playing]);

	useEffect(() => {
		const onMessage = (e: MessageEvent) => {
			if ((e.data as { lineup?: string })?.lineup === "replay") playRef.current();
		};
		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, []);

	return null;
}

function SiteBoard() {
	const [sport, setSport] = useState(() => {
		const first = params.get("sport") ?? "soccer";
		return first in PLAYS ? first : "soccer";
	});
	// Bumped by "reset", to line the formation up again.
	const [round, setRound] = useState(0);
	const [board, setBoard] = useState<{ key: string; sport: string; data: BoardData } | null>(null);

	useEffect(() => {
		const onMessage = (e: MessageEvent) => {
			const data = e.data as { lineup?: string; sport?: string };
			if (data?.lineup === "sport" && data.sport && data.sport in PLAYS) setSport(data.sport);
			if (data?.lineup === "reset") setRound((r) => r + 1);
		};
		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, []);

	useEffect(() => {
		let gone = false;
		const key = `${sport}-${round}`;
		const show = (data: BoardData) => {
			if (gone) return;
			// A small frame on a web page: bigger markers than in the app's window,
			// except where eleven a side stand close together.
			const crowded = mode === "formation" && (sport === "americanfootball" || sport === "rugby");
			data.display = { ...data.display, playerScale: crowded ? 0.95 : 1.35, equipmentScale: 1.3 };
			setBoard({ key, sport, data });
		};
		if (mode === "formation") {
			show(FORMATIONS[sport]());
			tell({ sport, playing: false });
		} else
			void fetch(PLAYS[sport])
				.then((r) => r.arrayBuffer())
				.then((b) => {
					show(decodeBoardFile(new Uint8Array(b)));
				});
		return () => {
			gone = true;
		};
	}, [sport, round]);

	if (!board) return null;
	return (
		// A fresh editor for each board, so nothing carries over from the last one.
		<EditorProvider key={board.key} board={board.data}>
			<PlaybackProvider>
				<div className={`editor site-board site-board--${mode}`}>
					<div className="editor__body">
						<Board />
					</div>
				</div>
				{mode === "play" && <PlayOnce sport={board.sport} />}
			</PlaybackProvider>
		</EditorProvider>
	);
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
	<ThemeProvider>
		<ContextMenuProvider>
			<SiteBoard />
		</ContextMenuProvider>
	</ThemeProvider>,
);
