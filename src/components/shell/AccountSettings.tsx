import { useId, useState } from "react";
import {
	changePassword,
	confirmSignup,
	deleteAccount,
	redeemPromo,
	resendSignupCode,
	resetPassword,
	type PromoResult,
	sendResetCode,
	signIn,
	signOut,
	signUp,
	useAccount,
	type Subscription,
} from "../../cloud/account";
import { MAX_EMAIL, MAX_PASSWORD, MIN_PASSWORD } from "../../cloud/config";
import { friendlyError, looksLikeEmail, passwordProblem } from "../../cloud/messages";
import { syncNow, useSyncStatus, type SyncStatus } from "../../cloud/sync";

function ago(at: number): string {
	const minutes = Math.round((Date.now() - at) / 60000);
	if (minutes < 1) return "just now";
	if (minutes < 60) return `${minutes} min ago`;
	return new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function syncText(sync: SyncStatus): string {
	const copies = sync.copies ? ` · kept ${sync.copies} conflict ${sync.copies === 1 ? "copy" : "copies"}` : "";
	switch (sync.state) {
		case "syncing":
			return "Syncing…";
		case "synced":
			return sync.at ? `Up to date (synced ${ago(sync.at)})${copies}` : "Starting…";
		case "offline":
			return "Offline: syncs when you're back online";
		case "no_subscription":
			return "Off: needs a Lineup Cloud subscription";
		case "error":
			return "Didn't finish: tries again in a few minutes";
		default:
			return "Starting…";
	}
}

type Mode = "signIn" | "signUp" | "confirm" | "forgot" | "reset";

const TITLES: Record<Mode, string> = {
	signIn: "Sign in",
	signUp: "Create an account",
	confirm: "Confirm your email",
	forgot: "Forgot your password?",
	reset: "Set a new password",
};

const longDate = (iso: string) =>
	new Date(iso).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });

function subscriptionText(s: Subscription | null | undefined): string {
	if (s === undefined) return "Checking…";
	if (!s) return "Not subscribed";
	const until = s.current_period_end ? longDate(s.current_period_end) : null;
	if (s.provider === "promo") {
		if (until && new Date(s.current_period_end!) < new Date()) return `Free with a promo code until ${until} (ended)`;
		return until ? `Free with a promo code until ${until}` : "Free with a promo code";
	}
	switch (s.status) {
		case "trialing":
			return until ? `Free trial until ${until}` : "Free trial";
		case "active":
			return until ? `Active, renews ${until}` : "Active";
		case "past_due":
			return "Payment failed: update your payment details";
		case "paused":
			return "Paused";
		default:
			return "Canceled";
	}
}

/** Settings › Account: Lineup Cloud sign-in. Everything else works without it. */
export default function AccountSettings() {
	const account = useAccount();
	const id = useId();
	const [mode, setMode] = useState<Mode>("signIn");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [code, setCode] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const go = (next: Mode) => {
		setMode(next);
		setError(null);
		setNotice(null);
		setPassword("");
		setCode("");
	};

	const run = async (work: () => Promise<void>) => {
		setBusy(true);
		setError(null);
		setNotice(null);
		try {
			await work();
		} catch (e) {
			setError(friendlyError(e));
		} finally {
			setBusy(false);
		}
	};

	if (account.status === "signedIn") return <SignedIn email={account.email ?? ""} subscription={account.subscription} />;

	const emailOk = looksLikeEmail(email);
	const newPasswordProblem = mode === "signUp" || mode === "reset" ? passwordProblem(password) : null;

	const submit = () => {
		if (!emailOk) {
			setError("Enter your email address.");
			return;
		}
		if (mode === "signIn") {
			if (!password) return setError("Enter your password.");
			void run(async () => {
				try {
					await signIn(email, password);
				} catch (e) {
					if ((e as { code?: string }).code !== "email_not_confirmed") throw e;
					// Signed up but never confirmed: send a code and ask for it here.
					await resendSignupCode(email).catch(() => undefined);
					go("confirm");
					setNotice(`Your email isn't confirmed yet. We sent a new code to ${email.trim()}.`);
				}
			});
		} else if (mode === "signUp") {
			if (newPasswordProblem) return setError(newPasswordProblem);
			void run(async () => {
				const { needsConfirmation } = await signUp(email, password);
				if (needsConfirmation) {
					go("confirm");
					setNotice(`We sent a code to ${email.trim()}. Type it here to finish.`);
				}
			});
		} else if (mode === "forgot") {
			void run(async () => {
				await sendResetCode(email);
				go("reset");
				setNotice(`If there's an account for ${email.trim()}, a code is on its way.`);
			});
		} else if (mode === "confirm") {
			if (!/^\d{6,10}$/.test(code.trim())) return setError("Enter the code from the email.");
			void run(() => confirmSignup(email, code));
		} else {
			if (!/^\d{6,10}$/.test(code.trim())) return setError("Enter the code from the email.");
			if (newPasswordProblem) return setError(newPasswordProblem);
			void run(() => resetPassword(email, code, password));
		}
	};

	const label = {
		signIn: busy ? "Signing in…" : "Sign in",
		signUp: busy ? "Creating…" : "Create account",
		confirm: busy ? "Checking…" : "Confirm",
		forgot: busy ? "Sending…" : "Send code",
		reset: busy ? "Saving…" : "Set new password",
	}[mode];

	return (
		<section className="dialog__section account" aria-labelledby="account-title">
			<h3 id="account-title">Account</h3>
			<p className="muted small">
				An account is for Lineup Cloud: backups, your library on every computer, and share links.
				Everything else works without one.
			</p>
			<form
				className="account__form"
				aria-label={TITLES[mode]}
				noValidate
				onSubmit={(e) => {
					e.preventDefault();
					submit();
				}}
			>
				<h4 className="account__title">{TITLES[mode]}</h4>
				{notice && (
					<p className="account__notice" role="status">
						{notice}
					</p>
				)}
				<label className="field">
					<span className="field__label">Email</span>
					<input
						className="field__input"
						type="email"
						autoComplete="email"
						maxLength={MAX_EMAIL}
						value={email}
						disabled={mode === "reset" || mode === "confirm" || busy}
						onChange={(e) => setEmail(e.target.value)}
					/>
				</label>
				{(mode === "reset" || mode === "confirm") && (
					<label className="field">
						<span className="field__label">Code from the email</span>
						<input
							className="field__input account__code"
							inputMode="numeric"
							autoComplete="one-time-code"
							maxLength={10}
							value={code}
							disabled={busy}
							onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
						/>
					</label>
				)}
				{mode !== "forgot" && mode !== "confirm" && (
					<div className="field">
						<label className="field__label" htmlFor={`${id}-password`}>
							{mode === "reset" ? "New password" : "Password"}
						</label>
						<input
							id={`${id}-password`}
							aria-describedby={mode === "signUp" || mode === "reset" ? `${id}-password-hint` : undefined}
							className="field__input"
							type="password"
							autoComplete={mode === "signIn" ? "current-password" : "new-password"}
							maxLength={MAX_PASSWORD}
							value={password}
							disabled={busy}
							onChange={(e) => setPassword(e.target.value)}
						/>
						{(mode === "signUp" || mode === "reset") && (
							<span id={`${id}-password-hint`} className="muted small">
								At least {MIN_PASSWORD} characters.
							</span>
						)}
					</div>
				)}
				{error && (
					<p className="field__error" role="alert">
						{error}
					</p>
				)}
				<div className="account__actions">
					<button type="submit" className="button button--primary" disabled={busy}>
						{label}
					</button>
					{mode === "signIn" && (
						<>
							<button type="button" className="link-button" onClick={() => go("forgot")}>
								Forgot password?
							</button>
							<button type="button" className="link-button" onClick={() => go("signUp")}>
								Create an account
							</button>
						</>
					)}
					{mode === "reset" && (
						<button type="button" className="link-button" disabled={busy} onClick={() => go("forgot")}>
							Send a new code
						</button>
					)}
					{mode === "confirm" && (
						<button
							type="button"
							className="link-button"
							disabled={busy}
							onClick={() =>
								void run(async () => {
									await resendSignupCode(email);
									setNotice(`A new code is on its way to ${email.trim()}.`);
								})
							}
						>
							Send a new code
						</button>
					)}
					{mode !== "signIn" && (
						<button type="button" className="link-button" onClick={() => go("signIn")}>
							{mode === "signUp" ? "I have an account" : "Back to sign in"}
						</button>
					)}
				</div>
			</form>
		</section>
	);
}

/** What a promo code did, in a sentence. */
export function promoText(r: PromoResult): string {
	switch (r.status) {
		case "ok":
			if (r.kind === "discount") return `${r.percent_off}% off is saved for your account. It applies when you subscribe.`;
			return r.until ? `Lineup Cloud is free for you until ${longDate(r.until)}.` : "Lineup Cloud is now free for you.";
		case "expired":
			return "That code has expired.";
		case "used_up":
			return "That code has been used up.";
		case "already_used":
			return "You've already used that code.";
		case "already_subscribed":
			return "You already have Lineup Cloud, so the code wasn't used.";
		case "too_many_tries":
			return "Too many tries. Wait an hour, then try again.";
		default:
			return "That code doesn't work. Check it and try again.";
	}
}

/** Signed in: who, the subscription, sign out, change password, delete the account. */
function SignedIn({ email, subscription }: { email: string; subscription: Subscription | null | undefined }) {
	const id = useId();
	const [panel, setPanel] = useState<"none" | "password" | "delete" | "promo">("none");
	const [current, setCurrent] = useState("");
	const [next, setNext] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const sync = useSyncStatus();

	const open = (p: typeof panel) => {
		setPanel(p);
		setCurrent("");
		setNext("");
		setError(null);
		setNotice(null);
	};

	const run = async (work: () => Promise<void>) => {
		setBusy(true);
		setError(null);
		setNotice(null);
		try {
			await work();
		} catch (e) {
			setError(friendlyError(e));
		} finally {
			setBusy(false);
		}
	};

	const submit = () => {
		if (panel === "promo") {
			if (current.trim().length < 4) return setError("Enter the code.");
			void run(async () => {
				const result = await redeemPromo(current);
				if (result.status === "ok") {
					open("none");
					setNotice(promoText(result));
				} else setError(promoText(result));
			});
			return;
		}
		if (!current) return setError(panel === "delete" ? "Enter your password." : "Enter your current password.");
		if (panel === "password") {
			const problem = passwordProblem(next);
			if (problem) return setError(problem);
			void run(async () => {
				await changePassword(current, next);
				open("none");
				setNotice("Password changed.");
			});
		} else {
			void run(() => deleteAccount(current));
		}
	};

	return (
		<section className="dialog__section account" aria-labelledby="account-title">
			<h3 id="account-title">Account</h3>
			<dl className="account__facts">
				<dt>Signed in as</dt>
				<dd className="account__email" title={email}>
					{email}
				</dd>
				<dt>Lineup Cloud</dt>
				<dd>{subscriptionText(subscription)}</dd>
				<dt>Sync</dt>
				<dd className="account__sync">
					<span>{syncText(sync)}</span>
					{sync.state !== "syncing" && (
						<button type="button" className="link-button" onClick={() => void syncNow()}>
							Sync now
						</button>
					)}
				</dd>
			</dl>
			{notice && (
				<p className="account__notice" role="status">
					{notice}
				</p>
			)}
			{panel === "none" ? (
				<>
					{error && (
						<p className="field__error" role="alert">
							{error}
						</p>
					)}
					<div className="account__actions">
						<button type="button" className="button" disabled={busy} onClick={() => void run(signOut)}>
							{busy ? "Signing out…" : "Sign out"}
						</button>
						<button type="button" className="link-button" onClick={() => open("password")}>
							Change password
						</button>
						<button type="button" className="link-button" onClick={() => open("promo")}>
							Promo code
						</button>
						<button type="button" className="link-button account__danger" onClick={() => open("delete")}>
							Delete account…
						</button>
					</div>
				</>
			) : (
				<form
					className="account__form"
					aria-label={panel === "password" ? "Change password" : panel === "promo" ? "Promo code" : "Delete account"}
					noValidate
					onSubmit={(e) => {
						e.preventDefault();
						submit();
					}}
				>
					<h4 className="account__title">
						{panel === "password" ? "Change password" : panel === "promo" ? "Promo code" : "Delete your account?"}
					</h4>
					{panel === "delete" && (
						<p className="account__notice">
							This deletes your Lineup Cloud account and everything of it in the cloud: backups, synced
							copies and share links. The boards, sessions and plans on this computer stay. It can't be undone.
						</p>
					)}
					<div className="field">
						<label className="field__label" htmlFor={`${id}-current`}>
							{panel === "password" ? "Current password" : panel === "promo" ? "Code" : "Password"}
						</label>
						<input
							id={`${id}-current`}
							className={`field__input${panel === "promo" ? " account__promo" : ""}`}
							type={panel === "promo" ? "text" : "password"}
							autoComplete={panel === "promo" ? "off" : "current-password"}
							spellCheck={false}
							maxLength={panel === "promo" ? 40 : MAX_PASSWORD}
							value={current}
							disabled={busy}
							onChange={(e) => setCurrent(e.target.value)}
						/>
					</div>
					{panel === "password" && (
						<div className="field">
							<label className="field__label" htmlFor={`${id}-next`}>
								New password
							</label>
							<input
								id={`${id}-next`}
								aria-describedby={`${id}-next-hint`}
								className="field__input"
								type="password"
								autoComplete="new-password"
								maxLength={MAX_PASSWORD}
								value={next}
								disabled={busy}
								onChange={(e) => setNext(e.target.value)}
							/>
							<span id={`${id}-next-hint`} className="muted small">
								At least {MIN_PASSWORD} characters.
							</span>
						</div>
					)}
					{error && (
						<p className="field__error" role="alert">
							{error}
						</p>
					)}
					<div className="account__actions">
						<button
							type="submit"
							className={`button ${panel === "delete" ? "button--danger" : "button--primary"}`}
							disabled={busy}
						>
							{panel === "password"
								? busy
									? "Saving…"
									: "Change password"
								: panel === "promo"
									? busy
										? "Checking…"
										: "Use code"
									: busy
										? "Deleting…"
										: "Delete account"}
						</button>
						<button type="button" className="link-button" disabled={busy} onClick={() => open("none")}>
							Cancel
						</button>
					</div>
				</form>
			)}
		</section>
	);
}
