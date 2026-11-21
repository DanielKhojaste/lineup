import { useEffect } from "react";
import { checkForUpdate, dismissUpdate, installUpdate, useUpdate } from "../../app/autoUpdate";

/** A small card in the corner when a newer Lineup is out. */
export default function UpdateNotice() {
	const update = useUpdate();

	useEffect(() => {
		// A few seconds after launch, so it never slows opening the app.
		const timer = window.setTimeout(() => void checkForUpdate(), 4000);
		return () => window.clearTimeout(timer);
	}, []);

	if (update.status === "idle") return null;

	return (
		<aside className="update-notice" role="status" aria-label="Update">
			<p className="update-notice__title">
				{update.status === "failed" ? "The update didn't install" : `Lineup ${update.version} is out`}
			</p>
			<p className="update-notice__text">
				{update.status === "available" && "Lineup restarts to finish updating."}
				{update.status === "downloading" &&
					(update.percent === null ? "Downloading…" : `Downloading… ${update.percent}%`)}
				{update.status === "failed" && "Check your internet connection and try again."}
			</p>
			{update.status !== "downloading" && (
				<div className="update-notice__actions">
					<button type="button" className="button button--primary" onClick={() => void installUpdate()}>
						{update.status === "failed" ? "Try again" : "Update and restart"}
					</button>
					<button type="button" className="link-button" onClick={dismissUpdate}>
						Later
					</button>
				</div>
			)}
		</aside>
	);
}
