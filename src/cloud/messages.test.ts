import { describe, expect, it } from "vitest";
import { friendlyError, looksLikeEmail, passwordProblem } from "./messages";

describe("account messages", () => {
	it("checks email addresses loosely", () => {
		expect(looksLikeEmail("coach@club.ca")).toBe(true);
		expect(looksLikeEmail("  coach@club.ca ")).toBe(true);
		for (const bad of ["", "coach", "coach@club", "co ach@club.ca", "@club.ca"]) expect(looksLikeEmail(bad)).toBe(false);
	});

	it("asks for 8 to 72 characters", () => {
		expect(passwordProblem("1234567")).toMatch(/at least 8/);
		expect(passwordProblem("12345678")).toBeNull();
		expect(passwordProblem("x".repeat(73))).toMatch(/at most 72/);
	});

	it("turns server errors into plain sentences", () => {
		expect(friendlyError({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe(
			"That email and password don't match.",
		);
		expect(friendlyError({ code: "user_already_exists" })).toMatch(/Sign in instead/);
		expect(friendlyError({ code: "otp_expired" })).toMatch(/Send a new one/);
		expect(friendlyError({ name: "AuthRetryableFetchError" })).toMatch(/internet connection/);
		expect(friendlyError({ status: 429 })).toMatch(/Too many tries/);
		expect(friendlyError({ status: 503 })).toMatch(/isn't answering/);
		expect(friendlyError({ message: "Something odd" })).toBe("Something odd.");
		expect(friendlyError(null)).toMatch(/Try again/);
	});
});
