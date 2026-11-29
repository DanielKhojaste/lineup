// The board on the website: Lineup's own editor (the tools, the board and its
// steps) on one example play, in a page the site shows in a frame. Nothing is
// saved; reloading starts over.
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import Board from "../src/components/board/Board";
import ToolRail from "../src/components/shell/ToolRail";
import { ContextMenuProvider } from "../src/components/ui/ContextMenu";
import { decodeBoardFile } from "../src/model/file";
import { Board as BoardData } from "../src/model/types";
import { EditorProvider } from "../src/state/EditorContext";
import { PlaybackProvider } from "../src/state/PlaybackContext";
import { useShortcuts } from "../src/state/useShortcuts";
import "../src/styles/app.css";
import { ThemeProvider } from "../src/theme/ThemeProvider";
import example from "../examples/soccer-overlapping-full-back.lineup?url";

function Editor() {
	useShortcuts(true);
	return (
		<div className="editor site-demo">
			<div className="editor__body">
				<ToolRail />
				<Board />
			</div>
		</div>
	);
}

function Demo() {
	const [board, setBoard] = useState<BoardData | null>(null);
	useEffect(() => {
		void fetch(example)
			.then((r) => r.arrayBuffer())
			.then((b) => {
				const board = decodeBoardFile(new Uint8Array(b));
				// A small frame on a web page: bigger markers than in the app's window.
				board.display = { ...board.display, playerScale: 1.35, equipmentScale: 1.3 };
				setBoard(board);
			});
	}, []);
	if (!board) return null;
	return (
		<ThemeProvider>
			<ContextMenuProvider>
				<EditorProvider board={board}>
					<PlaybackProvider>
						<Editor />
					</PlaybackProvider>
				</EditorProvider>
			</ContextMenuProvider>
		</ThemeProvider>
	);
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(<Demo />);
