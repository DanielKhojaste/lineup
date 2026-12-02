import { useEffect, useState } from "react";
import { addedThemesMessage, addThemeFiles, MAX_THEME_BYTES, THEME_EXTENSION } from "../../theme/userThemes";
import { Modal } from "../ui/Dialog";

const THEME_FILE = new RegExp(`\\.${THEME_EXTENSION}$`, "i");

/** Is this one of the files dropped a `.lineup-theme` file? */
export function isThemeFile(file: File): boolean {
	return THEME_FILE.test(file.name);
}

/**
 * `.lineup-theme` files dropped anywhere on the app are added to your themes,
 * then a window says which (other files are left to the library). The theme in
 * use stays as it is.
 */
export default function ThemeDrop() {
	const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);

	useEffect(() => {
		const onDrop = async (e: DragEvent) => {
			const files = [...(e.dataTransfer?.files ?? [])].filter(isThemeFile);
			if (!files.length) return;
			e.preventDefault();
			try {
				// A huge file isn't read: it can't be a theme.
				const big = files.filter((f) => f.size > MAX_THEME_BYTES).map((f) => `${f.name}: too big to be a Lineup theme`);
				const read = await Promise.all(
					files.filter((f) => f.size <= MAX_THEME_BYTES).map(async (f) => ({ name: f.name, text: await f.text() })),
				);
				const result = addThemeFiles(read);
				const added = result.added;
				const problems = [...result.problems, ...big];
				const text = [added.length ? addedThemesMessage(added) : "", ...problems].filter(Boolean).join(" ");
				setNotice({ text, error: problems.length > 0 });
			} catch (error) {
				setNotice({ text: `Couldn't add the theme: ${(error as Error).message}`, error: true });
			}
		};
		window.addEventListener("drop", onDrop);
		return () => window.removeEventListener("drop", onDrop);
	}, []);

	// A window that says what was added (the theme in use doesn't change).
	return (
		<Modal open={notice !== null} title={notice?.error ? "Couldn't add every theme" : "Theme added"} onClose={() => setNotice(null)}>
			<div className="dialog__section">
				<p>{notice?.text}</p>
				<div className="dialog__actions">
					<button type="button" className="button button--primary" data-autofocus onClick={() => setNotice(null)}>
						OK
					</button>
				</div>
			</div>
		</Modal>
	);
}
