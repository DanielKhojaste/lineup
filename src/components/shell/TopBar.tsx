import { useState } from "react";
import { boardStepsToZip, boardToPng } from "../../export/png";
import { boardAtStep } from "../../model/animation";
import { canonicalBoard } from "../../state/editor";
import { useEditor } from "../../state/EditorContext";
import { SaveStatus } from "../../state/useAutosave";
import { exportBoardFile, exportPng, exportStepPictures } from "../../storage/files";
import { Icon } from "../Icon";
import { BoardInput } from "../ui/fields";
import { Menu } from "../ui/Menu";
import VideoExportDialog from "./VideoExportDialog";

interface TopBarProps {
	saveStatus: SaveStatus;
	onRetrySave: () => void;
	onBack: () => void;
	/** What the back button says ("Library", or "Session" when opened from one). */
	backLabel?: string;
	onOpenSettings: () => void;
	/** Hide the menus so the board takes the whole window. */
	onFocusBoard?: () => void;
}

const STATUS_TEXT: Record<SaveStatus, string> = {
	saved: "Saved",
	saving: "Saving…",
	error: "Couldn't save",
};

export default function TopBar({
	saveStatus,
	onRetrySave,
	onBack,
	backLabel = "Library",
	onOpenSettings,
	onFocusBoard,
}: TopBarProps) {
	const { state, dispatch } = useEditor();
	const [exportError, setExportError] = useState<string | null>(null);
	const [makingVideo, setMakingVideo] = useState(false);
	// While a field is being edited its changes are not in the history yet, but
	// undo should still be offered: leaving the field records them first.
	const editing = !!state.gestureBase && state.gestureBase !== state.board;
	const canUndo = state.past.length > 0 || editing;
	const canRedo = state.future.length > 0 && !editing;
	const run = (type: "undo" | "redo") => {
		(document.activeElement as HTMLElement | null)?.blur?.();
		dispatch({ type });
	};

	const exportWith = (task: () => Promise<unknown>) => async () => {
		setExportError(null);
		try {
			await task();
		} catch (error) {
			setExportError(`Export failed: ${(error as Error).message || error}`);
		}
	};

	return (
		<header className="topbar">
			<button type="button" className="back-button" onClick={onBack}>
				<Icon name="chevronLeft" size={16} />
				{backLabel}
			</button>
			<span className="topbar__divider" aria-hidden="true" />
			<BoardInput
				className="topbar__title"
				label="Board title"
				hideLabel
				maxLength={80}
				value={state.board.meta.title}
				onValue={(title) => dispatch({ type: "updateMeta", patch: { title } })}
			/>
			{saveStatus === "error" ? (
				<button
					type="button"
					className="save-status save-status--error"
					onClick={onRetrySave}
				>
					{STATUS_TEXT.error} · Retry
				</button>
			) : (
				<span
					className={`save-status save-status--${saveStatus}`}
					role="status"
				>
					<span className="save-status__dot" aria-hidden="true" />
					{STATUS_TEXT[saveStatus]}
				</span>
			)}
			{exportError && (
				<span className="save-status save-status--error" role="alert">
					{exportError}
				</span>
			)}
			<span className="topbar__spacer" />
			<button
				type="button"
				className="icon-button"
				aria-label="Undo (Ctrl+Z)"
				title="Undo (Ctrl+Z)"
				disabled={!canUndo}
				onClick={() => run("undo")}
			>
				<Icon name="undo" size={18} />
			</button>
			<button
				type="button"
				className="icon-button"
				aria-label="Redo (Ctrl+Y)"
				title="Redo (Ctrl+Y)"
				disabled={!canRedo}
				onClick={() => run("redo")}
			>
				<Icon name="redo" size={18} />
			</button>
			<Menu
				label="Export"
				button={<Icon name="download" size={18} />}
				items={[
					{
						// A board with steps: the step on screen, as it stands there.
						label:
							state.board.steps.length > 0
								? `Export PNG image (step ${state.step + 1})`
								: "Export PNG image",
						onSelect: exportWith(async () =>
							state.board.steps.length > 0
								? exportPng(
										state.board,
										await boardToPng(boardAtStep(state.board, state.step)),
										state.step + 1,
									)
								: exportPng(state.board, await boardToPng(state.board)),
						),
					},
					...(state.board.steps.length > 0
						? [
								{
									label: "Export as GIF or MP4 video…",
									onSelect: () => setMakingVideo(true),
								},
								{
									label: "Export each step as a PNG (.zip)",
									onSelect: exportWith(async () =>
										exportStepPictures(state.board, await boardStepsToZip(state.board)),
									),
								},
							]
						: []),
					{
						label: "Export .lineup file",
						// (Preview) The whole drill, with its progressions, whatever tab is open.
						onSelect: exportWith(() => exportBoardFile(canonicalBoard(state))),
					},
				]}
			/>
			{onFocusBoard && (
				<button
					type="button"
					className="icon-button"
					aria-label="Board only: hide the menus (Ctrl+B)"
					title="Board only: hide the menus (Ctrl+B)"
					onClick={onFocusBoard}
				>
					<Icon name="expand" size={18} />
				</button>
			)}
			<button
				type="button"
				className="icon-button"
				aria-label="Settings and themes"
				title="Settings and themes"
				onClick={onOpenSettings}
			>
				<Icon name="settings" size={18} />
			</button>
			<VideoExportDialog board={state.board} open={makingVideo} onClose={() => setMakingVideo(false)} />
		</header>
	);
}
