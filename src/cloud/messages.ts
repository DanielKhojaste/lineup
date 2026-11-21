import { MAX_PASSWORD, MIN_PASSWORD } from "./config";

/** A light check before asking the server; the server has the final word. */
export function looksLikeEmail(email: string): boolean {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** What's wrong with a new password, or null when it's fine. */
export function passwordProblem(password: string): string | null {
	if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
	if (password.length > MAX_PASSWORD) return `Use at most ${MAX_PASSWORD} characters.`;
	return null;
}

const BY_CODE: Record<string, string> = {
	invalid_credentials: "That email and password don't match.",
	wrong_current_password: "That isn't your current password.",
	user_already_exists: "There's already an account with that email. Sign in instead.",
	email_exists: "There's already an account with that email. Sign in instead.",
	weak_password: `That password is too easy to guess. Use at least ${MIN_PASSWORD} characters.`,
	same_password: "That's your current password. Pick a new one.",
	email_not_confirmed: "Confirm your email first: there's a link in your inbox.",
	email_address_invalid: "That email address doesn't look right.",
	validation_failed: "Check the email address and password.",
	otp_expired: "That code is wrong or has expired. Send a new one.",
	over_email_send_rate_limit: "Too many emails sent. Wait a while, then try again.",
	over_request_rate_limit: "Too many tries. Wait a minute, then try again.",
	signup_disabled: "New accounts are turned off for now.",
	user_banned: "This account is suspended.",
};

/**
 * A plain sentence for anything that went wrong while signing in, signing up
 * or resetting a password.
 */
export function friendlyError(error: unknown): string {
	if (!error) return "Something went wrong. Try again.";
	const e = error as { code?: string; name?: string; status?: number; message?: string };
	if (e.code && BY_CODE[e.code]) return BY_CODE[e.code];
	if (e.name === "AuthRetryableFetchError" || e.name === "TypeError" || e.status === 0) {
		return "Can't reach Lineup Cloud. Check your internet connection.";
	}
	if (e.status === 429) return BY_CODE.over_request_rate_limit;
	if (e.status && e.status >= 500) return "Lineup Cloud isn't answering right now. Try again in a few minutes.";
	return e.message ? `${e.message.replace(/\.$/, "")}.` : "Something went wrong. Try again.";
}
