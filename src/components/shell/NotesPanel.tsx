import { useState } from "react";
import { BOARD_TYPE_LABELS } from "../../model/board";
import { BOARD_TYPES, BoardType, DrillNotes } from "../../model/types";
import { useEditor } from "../../state/EditorContext";
import { allFolders, useLibrary } from "../../state/LibraryContext";
import { Icon } from "../Icon";
import { BoardInput, BoardTextarea, Section } from "../ui/fields";
import StagePicker from "../ui/StagePicker";
import { usePreviewChoice } from "../../preview/designs";
import { ProgressionList, ProgressionNotes } from "./ProgressionNotes";
import { truncate } from "../../utils/text";

const DETAIL_FIELDS: {
	key: keyof DrillNotes;
	label: string;
	placeholder: string;
}[] = [
	{ key: "category", label: "Category", placeholder: "Finishing" },
	{ key: "ageGroup", label: "Age group", placeholder: "U16" },
	{ key: "duration", label: "Duration", placeholder: "15 min" },
	{ key: "players", label: "Players", placeholder: "5 v 4 + GK" },
	{ key: "area", label: "Area", placeholder: "30 × 20 m" },
	{ key: "equipment", label: "Equipment", placeholder: "Cones, balls" },
];

function TypeField() {
	const { state, dispatch } = useEditor();
	return (
		<div className="field">
			<label className="field__label" htmlFor="board-type">
				Type
			</label>
			<select
				id="board-type"
				className="field__input"
				value={state.board.meta.type}
				onChange={(e) =>
					dispatch({
						type: "updateMeta",
						patch: { type: e.target.value as BoardType },
					})
				}
			>
				{BOARD_TYPES.map((t) => (
					<option key={t} value={t}>
						{BOARD_TYPE_LABELS[t].one}
					</option>
				))}
			</select>
		</div>
	);
}

/** The folders a board is in: it can be in several, so each one is a chip to tick. */
function FolderField() {
	const { state, dispatch } = useEditor();
	const library = useLibrary();
	const current = state.board.meta.folders;
	const folders = allFolders(library.folders, [
		...library.boards,
		...library.sessions,
		state.board,
	]);
	const toggle = (folder: string) =>
		dispatch({
			type: "updateMeta",
			patch: {
				folders: current.includes(folder)
					? current.filter((f) => f !== folder)
					: [...current, folder],
			},
		});

	return (
		<div className="field">
			<span className="field__label" id="board-folders">
				Folders
			</span>
			{folders.length ? (
				<div className="filter-chips" role="group" aria-labelledby="board-folders">
					{folders.map((f) => (
						<button
							key={f}
							type="button"
							className={`filter-chip${current.includes(f) ? " is-active" : ""}`}
							aria-pressed={current.includes(f)}
							onClick={() => toggle(f)}
						>
							{truncate(f, 30)}
						</button>
					))}
				</div>
			) : (
				<p className="muted small">No folders yet. Make one in the library.</p>
			)}
		</div>
	);
}

function Tags() {
	const { state, dispatch } = useEditor();
	const tags = state.board.meta.tags;
	const [draft, setDraft] = useState("");

	const add = () => {
		const tag = draft.trim();
		setDraft("");
		if (!tag || tags.some((t) => t.toLowerCase() === tag.toLowerCase())) return;
		dispatch({ type: "updateMeta", patch: { tags: [...tags, tag] } });
	};

	return (
		<div className="field">
			<label className="field__label" htmlFor="new-tag">
				Tags
			</label>
			<div className="chips">
				{tags.map((tag) => (
					<span key={tag} className="chip">
						{tag}
						<button
							type="button"
							className="chip__remove"
							aria-label={`Remove tag ${tag}`}
							onClick={() =>
								dispatch({
									type: "updateMeta",
									patch: { tags: tags.filter((t) => t !== tag) },
								})
							}
						>
							<Icon name="close" size={12} />
						</button>
					</span>
				))}
				<input
					id="new-tag"
					className="chip-input"
					placeholder="+ Add tag"
					value={draft}
					maxLength={30}
					onChange={(e) => setDraft(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter" || e.key === ",") {
							e.preventDefault();
							add();
						}
					}}
					onBlur={add}
				/>
			</div>
		</div>
	);
}

/** An editable numbered list in the notes: coaching points, variations. */
function NoteList({
	field,
	title,
	itemLabel,
	addLabel,
	placeholder,
}: {
	field: "coachingPoints" | "variations";
	title: string;
	itemLabel: string;
	addLabel: string;
	placeholder?: string;
}) {
	const { state, dispatch } = useEditor();
	const points = state.board.notes[field];
	const set = (list: string[]) =>
		dispatch({ type: "updateNotes", patch: { [field]: list } });

	return (
		<Section title={title}>
			{points.length > 0 && (
				<ol className="points">
					{points.map((point, i) => (
						<li key={i} className="points__item">
							<span className="points__index" aria-hidden="true">
								{i + 1}.
							</span>
							<BoardInput
								label={`${itemLabel} ${i + 1}`}
								hideLabel
								value={point}
								maxLength={300}
								placeholder={placeholder}
								autoFocus={point === "" && i === points.length - 1}
								onValue={(v) => set(points.map((p, j) => (j === i ? v : p)))}
							/>
							<button
								type="button"
								className="icon-button icon-button--small"
								aria-label={`Remove ${itemLabel.toLowerCase()} ${i + 1}`}
								onClick={() => set(points.filter((_, j) => j !== i))}
							>
								<Icon name="close" size={14} />
							</button>
						</li>
					))}
				</ol>
			)}
			<button
				type="button"
				className="link-button"
				onClick={() => set([...points, ""])}
			>
				{addLabel}
			</button>
		</Section>
	);
}

export default function NotesPanel() {
	const { state, dispatch } = useEditor();
	const design = usePreviewChoice("progressions");
	const notes = state.board.notes;
	const update = (patch: Partial<DrillNotes>) =>
		dispatch({ type: "updateNotes", patch });
	// (Preview) On a progression, its own notes.
	if (state.tab >= 0) return <ProgressionNotes />;

	return (
		<div className="panel-body">
			<Section title="Details">
				<StagePicker
					value={notes.stage}
					onChange={(stage) => update({ stage })}
				/>
				<div className="field-grid">
					<TypeField />
					<FolderField />
				</div>
				<div className="field-grid">
					{DETAIL_FIELDS.map((f) => (
						<BoardInput
							key={f.key}
							label={f.label}
							placeholder={f.placeholder}
							maxLength={60}
							value={notes[f.key] as string}
							onValue={(v) => update({ [f.key]: v })}
						/>
					))}
				</div>
				<BoardTextarea
					label="Description"
					rows={4}
					placeholder="How the drill is set up and runs: organization, rotations, scoring…"
					value={notes.description}
					onValue={(description) => update({ description })}
				/>
				<Tags />
			</Section>
			<NoteList
				field="coachingPoints"
				title="Coaching points"
				itemLabel="Coaching point"
				addLabel="+ Add point"
			/>
			{design === "list" ? (
				<ProgressionList />
			) : (
				<NoteList
					field="variations"
					title="Other variations (text only)"
					itemLabel="Variation"
					addLabel="+ Add a variation"
					placeholder="e.g., Two touches only; add a second defender"
				/>
			)}
		</div>
	);
}
