/**
 * The Lineup Cloud account: sign up, sign in, sign out and reset a password.
 *
 * The Supabase library is only loaded once it's needed (someone opens the
 * account form, or a session was saved last time), so the free, local app
 * never pays for it. Nothing here decides who has premium: the server does.
 */
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { CLOUD, CLOUD_IN_APP } from "./config";

export interface Subscription {
	status: "trialing" | "active" | "past_due" | "paused" | "canceled";
	current_period_end: string | null;
	/** "promo": from a promo code, not paid. */
	provider?: string;
}

export type PromoResult =
	| { status: "ok"; kind: "free" | "discount"; percent_off: number | null; until: string | null }
	| { status: "invalid" | "expired" | "used_up" | "already_used" | "already_subscribed" | "too_many_tries" };

export interface AccountState {
	/** unknown: still checking a saved session. */
	status: "unknown" | "signedOut" | "signedIn";
	email?: string;
	/** The account's id (its library on this computer is synced with it). */
	userId?: string;
	/** null: signed in without a subscription; undefined: not loaded yet. */
	subscription?: Subscription | null;
}

let state: AccountState = { status: "unknown" };
const listeners = new Set<() => void>();

function set(next: AccountState) {
	state = next;
	for (const l of listeners) l();
}

let clientPromise: Promise<SupabaseClient> | null = null;

/** The Supabase client, created on first use. */
export function cloudClient(): Promise<SupabaseClient> {
	clientPromise ??= import("@supabase/supabase-js").then(({ createClient }) => {
		const client = createClient(CLOUD.url, CLOUD.publishableKey, {
			auth: {
				persistSession: true,
				autoRefreshToken: true,
				// A desktop app has no address bar for sign-in links to land in.
				detectSessionInUrl: false,
				storageKey: CLOUD.storageKey,
			},
		});
		client.auth.onAuthStateChange((_event, session) => {
			// Supabase asks for no awaiting inside this callback.
			setTimeout(() => void apply(session), 0);
		});
		return client;
	});
	return clientPromise;
}

async function apply(session: Session | null) {
	if (!session) {
		set({ status: "signedOut" });
		return;
	}
	const email = session.user.email ?? "";
	const userId = session.user.id;
	if (state.status !== "signedIn" || state.email !== email || state.userId !== userId) set({ status: "signedIn", email, userId });
	await refreshSubscription();
}

/** Reads the subscription the server has on file (the payment webhooks write it). */
export async function refreshSubscription(): Promise<void> {
	const client = await cloudClient();
	const { data, error } = await client.from("subscriptions").select("status, current_period_end, provider").maybeSingle();
	if (state.status !== "signedIn") return;
	if (error) return; // Offline or not set up yet: keep what we had.
	set({ ...state, subscription: (data as Subscription | null) ?? null });
}

let started = false;

/** Looks for a session saved last time; loads nothing when there isn't one. */
function start() {
	if (started) return;
	started = true;
	// Lineup Cloud not in this build: nobody is signed in, nothing is loaded.
	if (!CLOUD_IN_APP) {
		set({ status: "signedOut" });
		return;
	}
	let saved = false;
	try {
		saved = localStorage.getItem(CLOUD.storageKey) !== null;
	} catch {
		saved = false;
	}
	if (!saved) {
		set({ status: "signedOut" });
		return;
	}
	void cloudClient()
		.then((c) => c.auth.getSession())
		.then(({ data }) => apply(data.session))
		.catch(() => set({ status: "signedOut" }));
}

export function useAccount(): AccountState {
	return useSyncExternalStore(
		(listener) => {
			start();
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		() => state,
	);
}

/** Creates an account. needsConfirmation: the server wants the email confirmed first. */
export async function signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
	const client = await cloudClient();
	const { data, error } = await client.auth.signUp({ email: email.trim(), password });
	if (error) throw error;
	// With "Confirm email" on, an address that already has an account comes back
	// with no identities (so nobody can find out who has an account).
	return { needsConfirmation: !data.session };
}

export async function signIn(email: string, password: string): Promise<void> {
	const client = await cloudClient();
	const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
	if (error) throw error;
}

export async function signOut(): Promise<void> {
	const client = await cloudClient();
	// "local": only this computer; other devices stay signed in.
	const { error } = await client.auth.signOut({ scope: "local" });
	if (error) throw error;
	set({ status: "signedOut" });
}

/** Confirms a new account with the code from its email (and signs in). */
export async function confirmSignup(email: string, code: string): Promise<void> {
	const client = await cloudClient();
	const { error } = await client.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "signup" });
	if (error) throw error;
}

/** Sends a new account's confirmation code again. */
export async function resendSignupCode(email: string): Promise<void> {
	const client = await cloudClient();
	const { error } = await client.auth.resend({ type: "signup", email: email.trim() });
	if (error) throw error;
}

/** Emails a code for setting a new password (the email template carries {{ .Token }}). */
export async function sendResetCode(email: string): Promise<void> {
	const client = await cloudClient();
	const { error } = await client.auth.resetPasswordForEmail(email.trim());
	if (error) throw error;
}

/** Checks the emailed code, then sets the new password (and signs in). */
export async function resetPassword(email: string, code: string, password: string): Promise<void> {
	const client = await cloudClient();
	const { error } = await client.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "recovery" });
	if (error) throw error;
	const updated = await client.auth.updateUser({ password });
	if (updated.error) throw updated.error;
}

/** Checks the password again before something that can't be undone. */
async function confirmPassword(client: SupabaseClient, password: string) {
	const email = state.email;
	if (!email) throw new Error("Not signed in");
	const { error } = await client.auth.signInWithPassword({ email, password });
	if (error) {
		if ((error as { code?: string }).code === "invalid_credentials") {
			throw Object.assign(new Error("wrong password"), { code: "wrong_current_password" });
		}
		throw error;
	}
}

/** Changes the password after checking the current one. */
export async function changePassword(current: string, next: string): Promise<void> {
	const client = await cloudClient();
	await confirmPassword(client, current);
	const { error } = await client.auth.updateUser({ password: next });
	if (error) throw error;
}

/**
 * Deletes the account and everything of it in the cloud, after checking the
 * password. Boards, sessions and plans on this computer stay.
 */
export async function deleteAccount(password: string): Promise<void> {
	const client = await cloudClient();
	await confirmPassword(client, password);
	const { error } = await client.rpc("delete_my_account");
	if (error) throw error;
	// The session belongs to an account that no longer exists: forget it here.
	await client.auth.signOut({ scope: "local" }).catch(() => undefined);
	set({ status: "signedOut" });
}

/** Redeems a promo code; a free one turns Lineup Cloud on straight away. */
export async function redeemPromo(code: string): Promise<PromoResult> {
	const client = await cloudClient();
	const { data, error } = await client.rpc("redeem_promo", { p_code: code });
	if (error) throw error;
	const result = data as PromoResult;
	if (result.status === "ok" && result.kind === "free") await refreshSubscription();
	return result;
}

/** For tests: forget everything. */
export function resetAccountForTests() {
	state = { status: "unknown" };
	started = false;
	clientPromise = null;
	listeners.clear();
}
