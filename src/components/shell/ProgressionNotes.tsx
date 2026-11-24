import { useState } from "react";
import { linesOf, progressionBoard, progressionsOf } from "../../model/progressions";
import { usePreviewChoice } from "../../preview/designs";
import { canonicalBoard } from "../../state/editor";
import { useEditor } from "../../state/EditorContext";
import BoardPreview from "../board/BoardPreview";
import { Icon } from "../Icon";
import { ConfirmDialog } from "../ui/Dialog";
import { BoardInput, BoardTextarea, Section } from "../ui/fields";

/**
 * (Preview) Notes for the progression on screen: its name, what changes and
 * how long it runs. The drill's own notes are on the drill.
 */
export function ProgressionNotes() {
	const design = usePreviewChoice("progressions");
	const { state, dispatch } = useEditor();
	const [removing, setRemoving] = useState(false);
	const index = state.tab;
	const p = progressionsOf(state.board)[index];
	if (!p) return null;
	// In design B a drawn line and its progression share their text.
	const line = state.board.notes.variations.indexOf(p.title);
	const rename = (title: string) =>
		design === "list" && line >= 0
			? dispatch({ type: "editLine", line, text: title })
			: dispatch({ type: "updateProgression", index, patch: { title } });

	return (
		<div className="panel-body">
			<Section title="This progression">
				<BoardInput label="Name" value={p.title} maxLength={80} onValue={rename} />
				<BoardTextarea
					label="What changes"
					rows={3}
					placeholder="e.g., A third defender; two touches max for the four outside"
					value={p.note}
					onValue={(note) => dispatch({ type: "updateProgression", index, patch: { note } })}
				/>
				<BoardInput
					label="Duration"
					placeholder="e.g., 6 min"
					maxLength={60}
					value={p.duration}
					onValue={(duration) => dispatch({ type: "updateProgression", index, patch: { duration } })}
				/>
				<p className="muted small">
					The field, teams and the drill's own notes are shared with the drill
					{design === "tabs" ? " (the Drill tab)" : ""}.
				</p>
				<button type="button" className="link-button link-button--danger" onClick={() => setRemoving(true)}>
					Delete this progression
				</button>
			</Section>
			<ConfirmDialog
				open={removing}
				title="Delete this progression?"
				message={
					design === "list" && line >= 0
						? `“${p.title}” goes from the list, with everything drawn on it.`
						: `“${p.title}” and everything drawn on it goes. The drill stays.`
				}
				confirmLabel="Delete"
				danger
				onConfirm={() => {
					setRemoving(false);
					dispatch(
						design === "list" && line >= 0 ? { type: "removeLine", line } : { type: "removeProgression", index },
					);
				}}
				onClose={() => setRemoving(false)}
			/>
		</div>
	);
}

/**
 * (Preview, design B) The drill's "Progressions and variations": lines of
 * text, as before, and any of them can be drawn ("Draw it") into a board of its
 * own, copied from the drill. A drawn one shows its picture and opens.
 */
export function ProgressionList() {
	const { state, dispatch } = useEditor();
	const [adding, setAdding] = useState("");
	const [removing, setRemoving] = useState<{ line: number; index: number; text: string } | null>(null);
	const saved = canonicalBoard(state);
	const items = linesOf(saved);
	const progressions = progressionsOf(saved);

	return (
		<Section title="Progressions and variations">
			{items.length > 0 && (
				<ol className="progression-list">
					{items.map((item, i) => {
						const p = item.progression >= 0 ? progressions[item.progression] : null;
						return (
							<li key={`${item.line}-${item.progression}-${i}`} className={`progression-list__item${p ? " is-drawn" : ""}`}>
								{p && (
									<button
										type="button"
										className="progression-list__thumb"
										aria-label={`Open “${p.title}”`}
										onClick={() => dispatch({ type: "openTab", index: item.progression })}
									>
										<BoardPreview board={progressionBoard(saved, p)} />
									</button>
								)}
								<div className="progression-list__body">
									{item.line >= 0 ? (
										<BoardInput
											label={`Progression ${i + 1}`}
											hideLabel
											value={item.text}
											maxLength={80}
											onValue={(text) => dispatch({ type: "editLine", line: item.line, text })}
										/>
									) : (
										<span className="progression-list__text">{item.text}</span>
									)}
									<div className="progression-list__actions">
										{p ? (
											<button
												type="button"
												className="link-button"
												onClick={() => dispatch({ type: "openTab", index: item.progression })}
											>
												Open
											</button>
										) : (
											<button
												type="button"
												className="button button--small"
												disabled={!item.text.trim()}
												title="Draw it as a board of its own, starting from the drill"
												onClick={() => dispatch({ type: "addProgression", title: item.text, from: "drill" })}
											>
												Draw it
											</button>
										)}
										<button
											type="button"
											className="icon-button icon-button--small"
											aria-label={`Remove “${item.text}”`}
											onClick={() =>
												p
													? setRemoving({ line: item.line, index: item.progression, text: item.text })
													: dispatch({ type: "removeLine", line: item.line })
											}
										>
											<Icon name="close" size={14} />
										</button>
									</div>
								</div>
							</li>
						);
					})}
				</ol>
			)}
			<form
				className="progression-list__add"
				onSubmit={(e) => {
					e.preventDefault();
					dispatch({ type: "addLine", text: adding });
					setAdding("");
				}}
			>
				<input
					className="field__input"
					aria-label="Add a progression or variation"
					placeholder="+ Add one (e.g., Two touches only)"
					maxLength={80}
					value={adding}
					onChange={(e) => setAdding(e.target.value)}
				/>
			</form>
			<ConfirmDialog
				open={removing !== null}
				title="Remove this progression?"
				message={`“${removing?.text ?? ""}” is drawn: removing it removes its board too.`}
				confirmLabel="Remove"
				danger
				onConfirm={() => {
					if (removing)
						dispatch(
							removing.line >= 0
								? { type: "removeLine", line: removing.line }
								: { type: "removeProgression", index: removing.index },
						);
					setRemoving(null);
				}}
				onClose={() => setRemoving(null)}
			/>
		</Section>
	);
}
