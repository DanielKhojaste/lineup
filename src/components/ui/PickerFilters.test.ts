import { describe, expect, it } from "vitest";
import { activeSport } from "./PickerFilters";

describe("activeSport", () => {
	it("keeps the sport picked when the list has some of it", () => {
		expect(activeSport("soccer", ["soccer", "basketball"])).toBe("soccer");
	});

	it("shows everything when the list has none of the sport picked", () => {
		expect(activeSport("rugby", ["soccer", "basketball"])).toBe("all");
		expect(activeSport("rugby", [])).toBe("all");
	});

	it("leaves All sports alone", () => {
		expect(activeSport("all", ["soccer"])).toBe("all");
	});
});
