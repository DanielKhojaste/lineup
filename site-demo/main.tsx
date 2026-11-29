// The board on the website: Lineup's own board, without the tools, running an
// example play for each sport. It plays on its own and starts over; the page
// around it (in a frame) picks the sport and pauses it. Pausing or grabbing a
// player stops it, so the visitor can move things around. Nothing is saved.
//
// The page talks to it with postMessage:
//   to the board:   { lineup: "sport", sport }  { lineup: "play" }  { lineup: "pause" }
//   from the board: { lineup: "state", sport, playing }
// The first sport and the background can also be set in the address:
//   index.html?sport=basketball&bg=%2316191c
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
import { EditorProvider, useEditor } from "../src/state/EditorContext";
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
import volleyball from "../examples/volleyball-serve-receive.lineup?url";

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

/** How long the finished play stays on the board before it starts over. */
const HOLD_MS = 1400;

const params = new URLSearchParams(location.search);
const background = params.get("bg");
if (background && /^#[0-9a-f]{3,8}$/i.test(background))
	document.documentElement.style.setProperty("--site-bg", background);

function tell(message: Record<string, unknown>) {
	if (window.parent !== window) window.parent.postMessage({ lineup: "state", ...message }, "*");
}

/** Plays the board on its own, over and over, until the visitor takes over. */
function Autoplay({ sport }: { sport: string }) {
	const { state } = useEditor();
	const playback = usePlayback();
	// The visitor paused or grabbed something: no more starting over by itself.
	const [held, setHeld] = useState(false);
	const playRef = useRef(playback.play);
	playRef.current = playback.play;
	const pauseRef = useRef(playback.pause);
	pauseRef.current = playback.pause;

	// Start, and start over after each run, unless held.
	useEffect(() => {
		if (held || playback.playing) return;
		const wait = playback.time === null && state.step >= state.board.steps.length ? HOLD_MS : 500;
		const timer = window.setTimeout(() => playRef.current(), wait);
		return () => window.clearTimeout(timer);
	}, [held, playback.playing, playback.time, state.step, state.board.steps.length]);

	useEffect(() => tell({ sport, playing: !held }), [sport, held]);

	useEffect(() => {
		const onMessage = (e: MessageEvent) => {
			const data = e.data as { lineup?: string };
			if (data?.lineup === "pause") {
				setHeld(true);
				pauseRef.current();
			} else if (data?.lineup === "play") {
				setHeld(false);
				playRef.current();
			}
		};
		window.addEventListener("message", onMessage);
		// Grabbing anything on the board takes over from the autoplay.
		const onPointer = () => setHeld(true);
		const board = document.querySelector(".site-board");
		board?.addEventListener("pointerdown", onPointer, { capture: true });
		return () => {
			window.removeEventListener("message", onMessage);
			board?.removeEventListener("pointerdown", onPointer, { capture: true });
		};
	}, []);

	return null;
}

function SiteBoard() {
	const [sport, setSport] = useState(() => {
		const first = params.get("sport") ?? "soccer";
		return first in PLAYS ? first : "soccer";
	});
	const [board, setBoard] = useState<{ sport: string; data: BoardData } | null>(null);

	useEffect(() => {
		const onMessage = (e: MessageEvent) => {
			const data = e.data as { lineup?: string; sport?: string };
			if (data?.lineup === "sport" && data.sport && data.sport in PLAYS) setSport(data.sport);
		};
		window.addEventListener("message", onMessage);
		return () => window.removeEventListener("message", onMessage);
	}, []);

	useEffect(() => {
		let gone = false;
		void fetch(PLAYS[sport])
			.then((r) => r.arrayBuffer())
			.then((b) => {
				if (gone) return;
				const data = decodeBoardFile(new Uint8Array(b));
				// A small frame on a web page: bigger markers than in the app's window.
				data.display = { ...data.display, playerScale: 1.35, equipmentScale: 1.3 };
				setBoard({ sport, data });
			});
		return () => {
			gone = true;
		};
	}, [sport]);

	if (!board) return null;
	return (
		// A fresh editor for each sport, so nothing carries over from the last one.
		<EditorProvider key={board.sport} board={board.data}>
			<PlaybackProvider>
				<div className="editor site-board">
					<div className="editor__body">
						<Board />
					</div>
				</div>
				<Autoplay sport={board.sport} />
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
