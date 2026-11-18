import { describe, expect, it } from "vitest";
import { SPORTS } from "../../model/sports";
import { sportLetters } from "./TeamField";

describe("sport letters", () => {
	it("uses one letter unless another sport starts with it", () => {
		expect(sportLetters("soccer")).toBe("S");
		// B is shared with baseball since it joined: BK and BS.
		expect(sportLetters("basketball")).toBe("BK");
		expect(sportLetters("baseball")).toBe("BS");
		expect(sportLetters("volleyball")).toBe("V");
		expect(sportLetters("handball")).toBe("H");
		expect(sportLetters("futsal")).toBe("FU");
		expect(sportLetters("hockey")).toBe("FH");
		expect(sportLetters("icehockey")).toBe("I");
	});
	it("gives every sport different letters", () => {
		const all = SPORTS.map(sportLetters);
		expect(new Set(all).size).toBe(all.length);
	});
});
