import { describe, expect, it } from "vitest";
import { serialWrites } from "./serialWrites";

describe("writes to one file", () => {
	it("run one at a time, and skip ones a newer write replaced", async () => {
		let running = 0;
		let most = 0;
		const written: string[] = [];
		const write = serialWrites<string>(async (path, data) => {
			running++;
			most = Math.max(most, running);
			await new Promise((r) => setTimeout(r, 5));
			written.push(`${path}=${data}`);
			running--;
		});
		// Like dragging through a colour picker: many saves at once.
		await Promise.all([write("a", "1"), write("a", "2"), write("a", "3"), write("b", "x"), write("a", "4")]);
		expect(most).toBeLessThanOrEqual(2); // a and b may overlap; a never with itself
		// All five arrived together: only the newest is written.
		expect(written.filter((w) => w.startsWith("a="))).toEqual(["a=4"]);
		expect(written).toContain("b=x");
	});

	it("keeps going after a failed write", async () => {
		const written: string[] = [];
		const write = serialWrites<string>(async (_p, data) => {
			if (data === "bad") throw new Error("disk full");
			written.push(data);
		});
		await expect(write("a", "bad")).rejects.toThrow("disk full");
		await write("a", "good");
		expect(written).toEqual(["good"]);
	});
});
