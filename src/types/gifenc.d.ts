// gifenc (MIT) ships no types: the parts Lineup uses.
declare module "gifenc" {
	export interface GifEncoder {
		writeFrame(
			index: Uint8Array,
			width: number,
			height: number,
			options?: { palette?: number[][]; delay?: number; repeat?: number; transparent?: boolean },
		): void;
		finish(): void;
		bytes(): Uint8Array;
	}
	export function GIFEncoder(): GifEncoder;
	export function quantize(rgba: Uint8ClampedArray | Uint8Array, maxColors: number, options?: object): number[][];
	export function applyPalette(rgba: Uint8ClampedArray | Uint8Array, palette: number[][], format?: string): Uint8Array;
}
