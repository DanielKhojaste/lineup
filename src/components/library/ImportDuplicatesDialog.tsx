import { useState } from "react";
import { SPORT_INFO } from "../../model/sports";
import { Board } from "../../model/types";
import BoardPreview from "../board/BoardPreview";
import { Modal } from "../ui/Dialog";

/** A board being imported that has the same name and sport as one already in the library. */
export interface Duplicate {
	existing: Board;
	incoming: Board;
}

/** What happens to each: keep the library's, use the imported one in its place, or keep both. */
export type DuplicateChoice = "mine" | "theirs" | "both";

const CHOICES: { value: DuplicateChoice; label: string }[] = [
	{ value: "mine", label: "Keep mine" },
	{ value: "theirs", label: "Use the imported one" },
	{ value: "both", label: "Keep both" },
];

const SHORT_DATE: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" };

function changed(board: Board): string {
	const date = new Date(board.meta.updatedAt);
	return Number.isNaN(date.getTime()) ? "" : `Changed ${date.toLocaleDateString(undefined, SHORT_DATE)}`;
}

/**
 * Asked during an import: for each board with the same name and sport as one
 * already in the library, which to keep. Pictures of both, side by side.
 * Closing the window cancels the whole import.
 */
export default function ImportDuplicatesDialog({
	items,
	onDone,
}: {
	items: Duplicate[];
	/** The choices, in the order of `items`; null when the import is cancelled. */
	onDone: (choices: DuplicateChoice[] | null) => void;
}) {
	const [choices, setChoices] = useState<DuplicateChoice[]>(() => items.map(() => "mine"));
	const setOne = (i: number, choice: DuplicateChoice) =>
		setChoices((prev) => prev.map((c, j) => (j === i ? choice : c)));
	const allAre = (choice: DuplicateChoice) => choices.every((c) => c === choice);
	const one = items.length === 1;

	return (
		<Modal
			open
			title={one ? "Already in your library" : `${items.length} boards are already in your library`}
			onClose={() => onDone(null)}
			className="dialog--duplicates"
		>
			<form
				className="dialog__section duplicates"
				onSubmit={(e) => {
					e.preventDefault();
					onDone(choices);
				}}
			>
				<p className="muted">
					{one
						? "You already have a board with this name and sport, and it's not the same. Which do you want to keep?"
						: "You already have boards with these names and sports, and they're not the same. Pick which to keep."}
				</p>

				{!one && (
					<div className="duplicates__all" role="group" aria-label="For all of them">
						<span className="muted small">For all:</span>
						{CHOICES.map((c) => (
							<button
								key={c.value}
								type="button"
								className={`filter-chip${allAre(c.value) ? " is-active" : ""}`}
								aria-pressed={allAre(c.value)}
								onClick={() => setChoices(items.map(() => c.value))}
							>
								{c.label}
							</button>
						))}
					</div>
				)}

				<ul className="duplicates__list">
					{items.map(({ existing, incoming }, i) => {
						const choice = choices[i];
						const keepsMine = choice !== "theirs";
						const keepsTheirs = choice !== "mine";
						return (
							<li key={incoming.id + i} className="duplicates__item">
								<div className="duplicates__head">
									<h3>{existing.meta.title || "Untitled"}</h3>
									<span className="muted small">{SPORT_INFO[existing.pitch.sport].name}</span>
								</div>
								<div className="duplicates__pair">
									<button
										type="button"
										className={`duplicates__side${keepsMine ? " is-kept" : ""}`}
										aria-pressed={keepsMine}
										onClick={() => setOne(i, keepsTheirs ? (keepsMine ? "theirs" : "both") : "mine")}
									>
										<BoardPreview board={existing} className="duplicates__thumb" />
										<span className="duplicates__label">In your library</span>
										<span className="muted small">{changed(existing)}</span>
									</button>
									<button
										type="button"
										className={`duplicates__side${keepsTheirs ? " is-kept" : ""}`}
										aria-pressed={keepsTheirs}
										onClick={() => setOne(i, keepsMine ? (keepsTheirs ? "mine" : "both") : "theirs")}
									>
										<BoardPreview board={incoming} className="duplicates__thumb" />
										<span className="duplicates__label">Importing</span>
										<span className="muted small">{changed(incoming)}</span>
									</button>
								</div>
								<div
									className="segmented segmented--small duplicates__choice"
									role="radiogroup"
									aria-label={`Which “${existing.meta.title || "Untitled"}” to keep`}
								>
									{CHOICES.map((c) => (
										<button
											key={c.value}
											type="button"
											role="radio"
											aria-checked={choice === c.value}
											className={`segmented__item${choice === c.value ? " is-active" : ""}`}
											onClick={() => setOne(i, c.value)}
										>
											{c.label}
										</button>
									))}
								</div>
							</li>
						);
					})}
				</ul>

				<div className="dialog__actions">
					<button type="button" className="button" onClick={() => onDone(null)}>
						Cancel import
					</button>
					<button type="submit" className="button button--primary" data-autofocus="">
						Import
					</button>
				</div>
			</form>
		</Modal>
	);
}
