import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import Loader from "../components/Loader";
import DrillPicker from "../components/session/DrillPicker";
import SessionHeaderForm from "../components/session/SessionHeaderForm";
import SessionSheet from "../components/session/SessionSheet";
import Timeline from "../components/session/Timeline";
import { isTextField } from "../components/ui/ContextMenu";
import { BoardInput } from "../components/ui/fields";
import { Session } from "../model/session";
import { useLibrary } from "../state/LibraryContext";
import { SessionProvider, useSessionEditor } from "../state/SessionContext";
import { SaveStatus, useAutosave } from "../state/useAutosave";

const STATUS_TEXT: Record<SaveStatus, string> = {
	saved: "Saved",
	saving: "Saving…",
	error: "Couldn't save",
};

function SessionLayout() {
	const { state, dispatch, selectedBlock, setSelectedBlock } =
		useSessionEditor();
	const library = useLibrary();
	const navigate = useNavigate();
	// Opened from a plan or the calendar: the back button goes back there.
	const from = (useLocation().state as { from?: string } | null)?.from;
	const { status, flush } = useAutosave(state.session, library.saveSession);
	const { session } = state;
	const editing = !!state.gestureBase && state.gestureBase !== session;
	const canUndo = state.past.length > 0 || editing;
	const canRedo = state.future.length > 0 && !editing;

	const run = (type: "undo" | "redo") => {
		(document.activeElement as HTMLElement | null)?.blur?.();
		dispatch({ type });
	};

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			const mod = e.ctrlKey || e.metaKey;
			const key = e.key.toLowerCase();
			if (mod && key === "s") {
				e.preventDefault();
				void flush();
				return;
			}
			if (mod && key === "p") {
				e.preventDefault();
				window.print();
				return;
			}
			if (isTextField(e.target) || document.querySelector("dialog[open]"))
				return;
			if (mod && (key === "z" || key === "y")) {
				e.preventDefault();
				dispatch({ type: key === "y" || e.shiftKey ? "redo" : "undo" });
			} else if ((key === "delete" || key === "backspace") && selectedBlock) {
				e.preventDefault();
				dispatch({ type: "removeBlock", id: selectedBlock });
				setSelectedBlock(null);
			}
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [flush, dispatch, selectedBlock, setSelectedBlock]);

	return (
		<div className="session-editor">
			<header className="topbar">
				<button
					type="button"
					className="back-button"
					onClick={() =>
						from
							? navigate(from)
							: navigate("/", { state: { view: "sessions" } })
					}
				>
					<Icon name="chevronLeft" size={16} />
					{from?.startsWith("/plan")
						? "Plan"
						: from?.startsWith("/calendar")
						  ? "Calendar"
						  : "Library"}
				</button>
				<span className="topbar__divider" aria-hidden="true" />
				<span className="badge">Session</span>
				<BoardInput
					className="topbar__title"
					label="Session title"
					hideLabel
					maxLength={80}
					value={session.meta.title}
					onValue={(title) => dispatch({ type: "updateMeta", patch: { title } })}
				/>
				{status === "error" ? (
					<button
						type="button"
						className="save-status save-status--error"
						onClick={() => void flush()}
					>
						{STATUS_TEXT.error} · Retry
					</button>
				) : (
					<span className={`save-status save-status--${status}`} role="status">
						<span className="save-status__dot" aria-hidden="true" />
						{STATUS_TEXT[status]}
					</span>
				)}
				<span className="topbar__spacer" />
				<button
					type="button"
					className="icon-button"
					aria-label="Undo"
					title="Undo (Ctrl+Z)"
					disabled={!canUndo}
					onClick={() => run("undo")}
				>
					<Icon name="undo" size={18} />
				</button>
				<button
					type="button"
					className="icon-button"
					aria-label="Redo"
					title="Redo (Ctrl+Y)"
					disabled={!canRedo}
					onClick={() => run("redo")}
				>
					<Icon name="redo" size={18} />
				</button>
				<button
					type="button"
					className="button"
					title="Print the session sheet, or save it as a PDF (Ctrl+P)"
					onClick={() => window.print()}
				>
					<Icon name="print" size={16} />
					Print or PDF
				</button>
			</header>
			<div className="session-editor__body">
				<main className="session-editor__main">
					<SessionHeaderForm />
					<Timeline />
				</main>
				<DrillPicker />
			</div>
			<SessionSheet session={session} getBoard={library.getBoard} />
		</div>
	);
}

export default function SessionEditor() {
	const { id } = useParams();
	const library = useLibrary();
	// Read the session once when the editor opens; after that the editor owns it.
	const [loaded, setLoaded] = useState<Session | undefined>(() =>
		id ? library.getSession(id) : undefined,
	);

	useEffect(() => {
		if (!loaded && library.status === "ready" && id)
			setLoaded(library.getSession(id));
	}, [library.status, id, loaded, library]);

	if (library.status === "loading") return <Loader />;
	if (!loaded) {
		return (
			<main className="not-found">
				<h1>Session not found</h1>
				<p>It may have been deleted or moved out of your library.</p>
				<Link to="/">Back to the library</Link>
			</main>
		);
	}

	return (
		<SessionProvider key={loaded.id} session={loaded}>
			<SessionLayout />
		</SessionProvider>
	);
}
