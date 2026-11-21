/**
 * A play as a moving picture: an animated GIF, or an MP4 video where the
 * system can make one (WebCodecs with H.264: Windows and macOS; not every
 * Linux). The `.lineup` file stays the editable format.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import BoardPreview from "../components/board/BoardPreview";
import { boardAtStep, nodesDuringStep, stepAtTime, totalDuration } from "../model/animation";
import { fieldView } from "../model/sports";
import { Board } from "../model/types";
import { EXPORT_CSS } from "./png";

export type VideoFormat = "gif" | "mp4";

export interface VideoOptions {
	format: VideoFormat;
	/** Width in pixels (height follows the field). */
	width: number;
	/** 0.5 is half speed. */
	speed: number;
	/** GIF only: play over and over. */
	loop: boolean;
}

export const VIDEO_SIZES = [
	{ value: "640", label: "Small" },
	{ value: "1080", label: "Medium" },
	{ value: "1600", label: "Large" },
] as const;

/** Frames per second: smooth enough, and a GIF stays a sensible size. */
const FPS = { gif: 20, mp4: 30 };
/** Time on the starting position before it moves, and on the end before it stops or loops. */
const HOLD_START = 0.8;
const HOLD_END = 1.2;

/** Whether this system can make MP4 videos. */
export async function canMakeMp4(): Promise<boolean> {
	if (typeof window === "undefined" || !("VideoEncoder" in window)) return false;
	try {
		const { canEncodeVideo } = await import("mediabunny");
		return await canEncodeVideo("avc");
	} catch {
		return false;
	}
}

/** The board with its markers where they are `time` seconds into the play. */
export function boardAtTime(board: Board, time: number): Board {
	if (time <= 0 || board.steps.length === 0) return board;
	if (time >= totalDuration(board)) return boardAtStep(board, board.steps.length);
	const { step, t } = stepAtTime(board, time);
	return { ...board, nodes: nodesDuringStep(board, step, t) };
}

/** Even sizes: video encoders need them. */
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

/** Draws one frame of the play onto the canvas. */
async function drawFrame(board: Board, context: CanvasRenderingContext2D, width: number, height: number) {
	const svg = renderToStaticMarkup(createElement(BoardPreview, { board, width, height }, createElement("style", null, EXPORT_CSS)));
	const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
	try {
		const image = new Image();
		image.decoding = "async";
		image.src = url;
		await image.decode();
		context.fillStyle = "#ffffff";
		context.fillRect(0, 0, width, height);
		context.drawImage(image, 0, 0, width, height);
	} finally {
		URL.revokeObjectURL(url);
	}
}

/**
 * Makes the GIF or MP4. onProgress gets 0 to 1. Throws if the system can't
 * make the format asked for.
 */
export async function boardToVideo(
	board: Board,
	options: VideoOptions,
	onProgress: (done: number) => void = () => {},
): Promise<Uint8Array> {
	const view = fieldView(board.pitch);
	const width = even(options.width);
	const height = even((options.width * view.height) / view.width);
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d", { willReadFrequently: options.format === "gif" });
	if (!context) throw new Error("Couldn't draw the video.");

	const fps = FPS[options.format];
	const playing = totalDuration(board) / options.speed;
	const length = HOLD_START + playing + HOLD_END;
	const frames = Math.max(2, Math.round(length * fps));
	const timeOf = (frame: number) => Math.min(Math.max(frame / fps - HOLD_START, 0) * options.speed, totalDuration(board));

	if (options.format === "gif") {
		const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
		const gif = GIFEncoder();
		let palette: number[][] | null = null;
		for (let f = 0; f < frames; f++) {
			await drawFrame(boardAtTime(board, timeOf(f)), context, width, height);
			const { data } = context.getImageData(0, 0, width, height);
			// One palette for the whole play (the colors don't change), so frames don't flicker.
			palette ??= quantize(data, 256);
			const index = applyPalette(data, palette);
			gif.writeFrame(index, width, height, {
				palette: f === 0 ? palette : undefined,
				delay: Math.round(1000 / fps),
				repeat: f === 0 ? (options.loop ? 0 : -1) : undefined,
			});
			onProgress((f + 1) / frames);
			// Let the window breathe between frames.
			if (f % 5 === 4) await new Promise((r) => setTimeout(r, 0));
		}
		gif.finish();
		return gif.bytes();
	}

	if (!(await canMakeMp4())) throw new Error("This computer can't make MP4 videos. Try a GIF.");
	const { Output, Mp4OutputFormat, BufferTarget, CanvasSource, QUALITY_HIGH } = await import("mediabunny");
	const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
	const source = new CanvasSource(canvas, { codec: "avc", bitrate: QUALITY_HIGH });
	output.addVideoTrack(source, { frameRate: fps });
	await output.start();
	for (let f = 0; f < frames; f++) {
		await drawFrame(boardAtTime(board, timeOf(f)), context, width, height);
		await source.add(f / fps, 1 / fps);
		onProgress((f + 1) / frames);
	}
	await output.finalize();
	const buffer = (output.target as InstanceType<typeof BufferTarget>).buffer;
	if (!buffer) throw new Error("Couldn't make the video.");
	return new Uint8Array(buffer);
}
