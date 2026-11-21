import { useEffect, useState } from "react";
import { boardToVideo, canMakeMp4, VIDEO_SIZES, VideoFormat } from "../../export/video";
import { Board } from "../../model/types";
import { exportVideo } from "../../storage/files";
import { Segmented } from "../ui/controls";
import { Modal } from "../ui/Dialog";

const SPEEDS = [
	{ value: "0.5", label: "0.5×" },
	{ value: "1", label: "1×" },
	{ value: "2", label: "2×" },
];

/** Export a play as an animated GIF or an MP4 video. */
export default function VideoExportDialog({ board, open, onClose }: { board: Board; open: boolean; onClose: () => void }) {
	const [format, setFormat] = useState<VideoFormat>("gif");
	const [size, setSize] = useState("1080");
	const [speed, setSpeed] = useState("1");
	const [loop, setLoop] = useState(true);
	const [mp4, setMp4] = useState<boolean | null>(null);
	const [progress, setProgress] = useState<number | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (open) void canMakeMp4().then(setMp4);
	}, [open]);

	const make = async () => {
		setError(null);
		setProgress(0);
		try {
			const bytes = await boardToVideo(board, { format, width: Number(size), speed: Number(speed), loop }, setProgress);
			setProgress(null);
			if (await exportVideo(board, bytes, format)) onClose();
		} catch (e) {
			setProgress(null);
			setError((e as Error).message || "Couldn't make the video.");
		}
	};

	const busy = progress !== null;
	return (
		<Modal open={open} title="Export the play" onClose={() => !busy && onClose()}>
			<div className="dialog__section video-export">
				<Segmented
					label="Format"
					value={format}
					options={[
						{ value: "gif", label: "GIF" },
						...(mp4 ? [{ value: "mp4", label: "MP4 video" }] : []),
					]}
					onChange={(v) => setFormat(v as VideoFormat)}
					hint={
						format === "gif"
							? "Plays anywhere: messages, slides, websites."
							: "Smaller and sharper; plays in video players and on phones."
					}
				/>
				<Segmented label="Size" value={size} options={VIDEO_SIZES.map((s) => ({ ...s }))} onChange={setSize} />
				<Segmented label="Speed" value={speed} options={SPEEDS} onChange={setSpeed} />
				{format === "gif" && (
					<label className="check">
						<input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
						Play on a loop
					</label>
				)}
				{mp4 === false && (
					<p className="muted small">MP4 videos can't be made on this computer; GIFs can.</p>
				)}
				{error && (
					<p className="field__error" role="alert">
						{error}
					</p>
				)}
				<div className="dialog__actions">
					<button type="button" className="button" disabled={busy} onClick={onClose}>
						Cancel
					</button>
					<button type="button" className="button button--primary" disabled={busy} onClick={() => void make()} data-autofocus="">
						{busy ? `Making it… ${Math.round(progress * 100)}%` : `Export ${format === "gif" ? "GIF" : "MP4"}`}
					</button>
				</div>
			</div>
		</Modal>
	);
}
