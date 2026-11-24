import { useState } from "react";
import { nextProgressionTitle, progressionsOf } from "../../model/progressions";
import { usePreviewChoice } from "../../preview/designs";
import { canonicalBoard } from "../../state/editor";
import { useEditor } from "../../state/EditorContext";
import { Icon } from "../Icon";
import { ConfirmDialog } from "../ui/Dialog";

/**
 * (Preview) Above the field. Design A: a tab for the drill and one for each
 * progression, and "+ Progression" (a copy of the tab on screen). Design B: on
 * a progression only, the way back to the drill.
 */
export default function ProgressionBar() {
	const design = usePreviewChoice("progressions");
	const { state, dispatch, setPanelTab } = useEditor();
	const [removing, setRemoving] = useState<number | null>(null);
	const progressions = progressionsOf(state.board);
	const drillTitle = state.board.meta.title || "Untitled board";

	if (design === "list") {
		if (state.tab < 0) return null;
		return (
			<nav className="progression-crumbs" aria-label="Progression">
				<button type="button" className="progression-crumbs__back" onClick={() => dispatch({ type: "openTab", index: -1 })}>
					<Icon name="chevronLeft" size={14} />
					{drillTitle}
				</button>
				<span className="progression-crumbs__sep" aria-hidden="true">
					/
				</span>
				<span className="progression-crumbs__here">{progressions[state.tab]?.title}</span>
				<span className="muted small">A progression of this drill: same field and teams, its own players and steps.</span>
			</nav>
		);
	}

	const tab = (index: number, label: string) => {
		const on = state.tab === index;
		return (
			<div key={index} className={`progression-tabs__tab${on ? " is-active" : ""}`}>
				<button
					type="button"
					role="tab"
					aria-selected={on}
					className="progression-tabs__button"
					title={index >= 0 ? "Double-click to rename it in Notes" : undefined}
					onClick={() => dispatch({ type: "openTab", index })}
					onDoubleClick={() => index >= 0 && setPanelTab("notes")}
				>
					{label}
				</button>
				{on && index >= 0 && (
					<button
						type="button"
						className="progression-tabs__remove"
						aria-label={`Delete ${label}`}
						title="Delete this progression"
						onClick={() => setRemoving(index)}
					>
						<Icon name="close" size={12} />
					</button>
				)}
			</div>
		);
	};

	return (
		<div className="progression-tabs" role="tablist" aria-label="Drill and progressions">
			{tab(-1, "Drill")}
			{progressions.map((p, i) => tab(i, p.title))}
			<button
				type="button"
				className="progression-tabs__add"
				title="A copy of the tab on screen, to change what's different"
				onClick={() =>
					dispatch({ type: "addProgression", title: nextProgressionTitle(canonicalBoard(state)), from: "tab" })
				}
			>
				+ Progression
			</button>
			<ConfirmDialog
				open={removing !== null}
				title="Delete this progression?"
				message={`“${removing !== null ? progressions[removing]?.title : ""}” and everything drawn on it goes. The drill and its other progressions stay.`}
				confirmLabel="Delete"
				danger
				onConfirm={() => {
					if (removing !== null) dispatch({ type: "removeProgression", index: removing });
					setRemoving(null);
				}}
				onClose={() => setRemoving(null)}
			/>
		</div>
	);
}
