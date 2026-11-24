import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import Board from "../components/board/Board";
import BoardOnly, { Peek } from "../components/shell/BoardOnly";
import ChangeFieldDialog from "../components/shell/ChangeFieldDialog";
import ProgressionBar from "../components/board/ProgressionBar";
import Loader from "../components/Loader";
import SettingsDialog from "../components/shell/SettingsDialog";
import SidePanel from "../components/shell/SidePanel";
import ToolRail from "../components/shell/ToolRail";
import TopBar from "../components/shell/TopBar";
import { Board as BoardDoc } from "../model/types";
import { canonicalBoard } from "../state/editor";
import { EditorProvider, useEditor } from "../state/EditorContext";
import { useLibrary } from "../state/LibraryContext";
import { useAutosave } from "../state/useAutosave";
import { PlaybackProvider } from "../state/PlaybackContext";
import { isTyping, useShortcuts } from "../state/useShortcuts";

function EditorLayout() {
	const { state, fieldDialogOpen, setFieldDialogOpen } = useEditor();
	const library = useLibrary();
	const navigate = useNavigate();
	// Opened from a session: the back button goes back to it.
	const from = (useLocation().state as { from?: string } | null)?.from;
	const [settingsOpen, setSettingsOpen] = useState(false);
	// (Preview) Saved with the drill's own content on top, whatever tab is open.
	const saved = useMemo(() => canonicalBoard(state), [state.board, state.drill, state.tab]);
	const { status, flush } = useAutosave(saved, library.saveBoard);
	useShortcuts(!settingsOpen && !fieldDialogOpen);
	// "Board only": the menus are hidden and the board takes the whole window;
	// the arrows on its edges show one menu at a time over it. Off whenever a
	// board opens, so boards always open the usual way.
	const [boardOnly, setBoardOnly] = useState(false);
	const [peek, setPeek] = useState<Peek>(null);
	const toggleBoardOnly = useCallback(() => {
		setBoardOnly((on) => !on);
		setPeek(null);
	}, []);

	// Ctrl+S saves straight away (it also works while typing in a field).
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
				e.preventDefault();
				void flush();
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [flush]);

	// Ctrl+B: board only, on and off. Esc hides a menu shown over the board.
	useEffect(() => {
		if (settingsOpen || fieldDialogOpen) return;
		const onKey = (e: KeyboardEvent) => {
			if (isTyping(e.target)) return;
			const key = e.key.toLowerCase();
			if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && key === "b") {
				e.preventDefault();
				toggleBoardOnly();
			} else if (key === "escape" && peek) {
				setPeek(null);
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [settingsOpen, fieldDialogOpen, peek, toggleBoardOnly]);

	return (
		<div
			className={`editor${boardOnly ? " editor--board-only" : ""}`}
			data-peek={boardOnly ? (peek ?? undefined) : undefined}
		>
			<TopBar
				saveStatus={status}
				onRetrySave={() => void flush()}
				backLabel={from ? "Session" : "Library"}
				onBack={() =>
					// Back to the session it came from, at the same place in it.
					from ? navigate(from, { state: { back: true } }) : navigate("/")
				}
				onOpenSettings={() => setSettingsOpen(true)}
				onFocusBoard={boardOnly ? undefined : toggleBoardOnly}
			/>
			<h1 className="visually-hidden">{state.board.meta.title}</h1>
			<div className="editor__body" role="main">
				<ToolRail />
				<div className="editor__center">
					<ProgressionBar />
					<Board />
				</div>
				<SidePanel />
				{boardOnly && (
					<BoardOnly peek={peek} onPeek={setPeek} onExit={toggleBoardOnly} />
				)}
			</div>
			<SettingsDialog
				open={settingsOpen}
				onClose={() => setSettingsOpen(false)}
			/>
			<ChangeFieldDialog
				open={fieldDialogOpen}
				onClose={() => setFieldDialogOpen(false)}
			/>
		</div>
	);
}

export default function Editor() {
	const { id } = useParams();
	const library = useLibrary();
	// Read the board once when the editor opens; after that the editor owns it.
	const [board] = useState<BoardDoc | undefined>(() =>
		id ? library.getBoard(id) : undefined,
	);
	const [loaded, setLoaded] = useState(board);

	useEffect(() => {
		if (!loaded && library.status === "ready" && id)
			setLoaded(library.getBoard(id));
	}, [library.status, id, loaded, library]);

	if (library.status === "loading") return <Loader />;
	if (!loaded) {
		return (
			<main className="not-found">
				<h1>Board not found</h1>
				<p>It may have been deleted or moved out of your library.</p>
				<Link to="/">Back to the library</Link>
			</main>
		);
	}

	return (
		<EditorProvider key={loaded.id} board={loaded}>
			<PlaybackProvider>
				<EditorLayout />
			</PlaybackProvider>
		</EditorProvider>
	);
}
