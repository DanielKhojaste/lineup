import { Icon } from "../Icon";

/** Which menu is shown over the board while the board has the whole window. */
export type Peek = "top" | "tools" | "panel" | null;

const EDGES: {
	peek: Exclude<Peek, null>;
	name: string;
	open: "chevronDown" | "chevronRight" | "chevronLeft";
	close: "chevronUp" | "chevronLeft" | "chevronRight";
}[] = [
	{ peek: "top", name: "top bar", open: "chevronDown", close: "chevronUp" },
	{ peek: "tools", name: "tools", open: "chevronRight", close: "chevronLeft" },
	{ peek: "panel", name: "side panel", open: "chevronLeft", close: "chevronRight" },
];

/**
 * The arrows on the edges of the board in "board only": each one shows its
 * menu over the board and hides it again. One menu at a time.
 */
export default function BoardOnly({
	peek,
	onPeek,
	onExit,
}: {
	peek: Peek;
	onPeek: (peek: Peek) => void;
	onExit: () => void;
}) {
	return (
		<>
			{EDGES.map((edge) => {
				const shown = peek === edge.peek;
				const label = `${shown ? "Hide" : "Show"} the ${edge.name}`;
				return (
					<button
						key={edge.peek}
						type="button"
						className={`board-only__edge board-only__edge--${edge.peek}${shown ? " is-open" : ""}`}
						aria-label={label}
						aria-expanded={shown}
						title={label}
						onClick={() => onPeek(shown ? null : edge.peek)}
					>
						<Icon name={shown ? edge.close : edge.open} size={16} />
					</button>
				);
			})}
			<button
				type="button"
				className="board-only__exit"
				aria-label="Show the menus again (Ctrl+B)"
				title="Show the menus again (Ctrl+B)"
				onClick={onExit}
			>
				<Icon name="collapse" size={16} />
			</button>
		</>
	);
}
