/**
 * Settings › Account against a stand-in for Lineup Cloud: every request to
 * the auth and database endpoints is answered here, so this never touches the
 * real server and needs no internet.
 */
import { expect, Page, Route, test } from "@playwright/test";

const USER = { id: "00000000-0000-4000-8000-00000000000a", email: "coach@club.ca", aud: "authenticated", role: "authenticated" };
const session = () => ({
	access_token: "test-access",
	token_type: "bearer",
	expires_in: 3600,
	expires_at: Math.floor(Date.now() / 1000) + 3600,
	refresh_token: "test-refresh",
	user: USER,
});
const json = (route: Route, body: unknown, status = 200) =>
	route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

interface Call {
	path: string;
	body: Record<string, unknown> | null;
}

async function fakeCloud(page: Page, opts: { subscription?: object | null } = {}) {
	const calls: Call[] = [];
	await page.route("**/auth/v1/**", async (route) => {
		const url = new URL(route.request().url());
		let body: Record<string, unknown> | null = null;
		try {
			body = route.request().postDataJSON();
		} catch {
			body = null;
		}
		calls.push({ path: url.pathname + url.search, body });
		if (url.pathname.endsWith("/token")) {
			if (body?.password === "right-password") return json(route, session());
			return json(route, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" }, 400);
		}
		if (url.pathname.endsWith("/signup")) {
			// With "Confirm email" on: the account is made, but not signed in yet.
			if (body?.email === "confirm@club.ca") return json(route, { ...USER, email: "confirm@club.ca", identities: [{}] });
			if (body?.email === "taken@club.ca")
				return json(route, { code: 422, error_code: "user_already_exists", msg: "User already registered" }, 422);
			return json(route, session());
		}
		if (url.pathname.endsWith("/recover")) return json(route, {});
		if (url.pathname.endsWith("/verify")) {
			if (body?.token === "12345678") return json(route, session());
			return json(route, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" }, 403);
		}
		if (url.pathname.endsWith("/user")) return json(route, USER);
		if (url.pathname.endsWith("/logout")) return route.fulfill({ status: 204 });
		return json(route, {});
	});
	await page.route("**/rest/v1/subscriptions**", (route) => json(route, opts.subscription ? [opts.subscription] : []));
	await page.route("**/rest/v1/rpc/delete_my_account", (route) => {
		calls.push({ path: "/rpc/delete_my_account", body: null });
		return route.fulfill({ status: 204 });
	});
	return calls;
}

async function openAccount(page: Page) {
	await page.goto("/");
	await page.getByRole("button", { name: "Settings and themes" }).click();
	const account = page.getByRole("region", { name: "Account" });
	await expect(account).toBeVisible();
	return account;
}

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => {
		if (sessionStorage.getItem("seeded")) return;
		localStorage.clear();
		sessionStorage.setItem("seeded", "1");
	});
});

test("sign in: wrong password, then right; still signed in after a restart; sign out", async ({ page }) => {
	await fakeCloud(page, { subscription: { status: "active", current_period_end: "2027-01-15T12:00:00Z" } });
	const account = await openAccount(page);
	await account.getByLabel("Email").fill("coach@club.ca");
	await account.getByLabel("Password").fill("wrong-password");
	await account.getByRole("button", { name: "Sign in" }).click();
	await expect(account.getByRole("alert")).toHaveText("That email and password don't match.");

	await account.getByLabel("Password").fill("right-password");
	await account.getByRole("button", { name: "Sign in" }).click();
	await expect(account.getByText("coach@club.ca")).toBeVisible();
	await expect(account.getByText(/Active, renews January 15, 2027/)).toBeVisible();

	await page.reload();
	const again = await openAccount(page);
	await expect(again.getByText("coach@club.ca")).toBeVisible();

	await again.getByRole("button", { name: "Sign out" }).click();
	await expect(again.getByRole("button", { name: "Sign in" })).toBeVisible();
	expect(await page.evaluate(() => localStorage.getItem("lineup.cloud.auth"))).toBeNull();
});

test("create an account: checks first, then the server", async ({ page }) => {
	await fakeCloud(page);
	const account = await openAccount(page);
	await account.getByRole("button", { name: "Create an account" }).click();
	await account.getByLabel("Email").fill("coach");
	await account.getByLabel("Password").fill("short");
	await account.getByRole("button", { name: "Create account" }).click();
	await expect(account.getByRole("alert")).toHaveText("Enter your email address.");

	await account.getByLabel("Email").fill("taken@club.ca");
	await account.getByRole("button", { name: "Create account" }).click();
	await expect(account.getByRole("alert")).toHaveText("Use at least 8 characters.");

	await account.getByLabel("Password").fill("a-good-password");
	await account.getByRole("button", { name: "Create account" }).click();
	await expect(account.getByRole("alert")).toHaveText(/already an account/);

	await account.getByLabel("Email").fill("new@club.ca");
	await account.getByRole("button", { name: "Create account" }).click();
	await expect(account.getByText("Not subscribed")).toBeVisible();
});

test("forgot password: a code by email, then a new password", async ({ page }) => {
	const calls = await fakeCloud(page);
	const account = await openAccount(page);
	await account.getByRole("button", { name: "Forgot password?" }).click();
	await account.getByLabel("Email").fill("coach@club.ca");
	await account.getByRole("button", { name: "Send code" }).click();
	await expect(account.getByRole("status")).toHaveText(/a code is on its way/);
	expect(calls.some((c) => c.path.includes("/recover") && c.body?.email === "coach@club.ca")).toBe(true);

	await account.getByLabel("Code from the email").fill("99999999");
	await account.getByLabel("New password", { exact: true }).fill("a-new-password");
	await account.getByRole("button", { name: "Set new password" }).click();
	await expect(account.getByRole("alert")).toHaveText(/wrong or has expired/);

	await account.getByLabel("Code from the email").fill("12345678");
	await account.getByRole("button", { name: "Set new password" }).click();
	await expect(account.getByText("coach@club.ca")).toBeVisible();
	const update = calls.find((c) => c.path.endsWith("/user") && c.body);
	expect(update?.body?.password).toBe("a-new-password");
});

test("no internet: a plain message", async ({ page }) => {
	await page.route("**/auth/v1/**", (route) => route.abort("internetdisconnected"));
	const account = await openAccount(page);
	await account.getByLabel("Email").fill("coach@club.ca");
	await account.getByLabel("Password").fill("right-password");
	await account.getByRole("button", { name: "Sign in" }).click();
	await expect(account.getByRole("alert")).toHaveText(/Can't reach Lineup Cloud/);
});

test("nothing is sent to the cloud for people who never sign in", async ({ page }) => {
	const requests: string[] = [];
	page.on("request", (r) => requests.push(r.url()));
	await page.goto("/");
	await page.getByRole("button", { name: "Settings and themes" }).click();
	await page.waitForTimeout(1000);
	expect(requests.filter((u) => u.includes("supabase.co"))).toEqual([]);
});

async function signedIn(page: Page) {
	const calls = await fakeCloud(page);
	const account = await openAccount(page);
	await account.getByLabel("Email").fill("coach@club.ca");
	await account.getByLabel("Password").fill("right-password");
	await account.getByRole("button", { name: "Sign in" }).click();
	await expect(account.getByText("coach@club.ca")).toBeVisible();
	return { account, calls };
}

test("change password: checks the current one first", async ({ page }) => {
	const { account, calls } = await signedIn(page);
	await account.getByRole("button", { name: "Change password" }).click();
	await account.getByLabel("Current password").fill("wrong-password");
	await account.getByLabel("New password", { exact: true }).fill("a-new-password");
	await account.getByRole("button", { name: "Change password" }).click();
	await expect(account.getByRole("alert")).toHaveText("That isn't your current password.");

	await account.getByLabel("Current password").fill("right-password");
	await account.getByRole("button", { name: "Change password" }).click();
	await expect(account.getByRole("status")).toHaveText("Password changed.");
	expect(calls.find((c) => c.path.endsWith("/user") && c.body)?.body?.password).toBe("a-new-password");
});

test("account removal: asks for the password, then signs out", async ({ page }) => {
	const { account, calls } = await signedIn(page);
	const opener = account.getByRole("button", { name: "Delete account…" });
	await opener.click();
	await expect(account.getByText(/can't be undone/)).toBeVisible();
	await account.getByRole("button", { name: "Cancel" }).click();
	expect(calls.some((c) => c.path.includes("delete_my_account"))).toBe(false);

	await opener.click();
	await account.getByLabel("Password").fill("right-password");
	await account.getByRole("button", { name: "Delete account", exact: true }).click();
	await expect(account.getByRole("button", { name: "Sign in" })).toBeVisible();
	expect(calls.some((c) => c.path.includes("delete_my_account"))).toBe(true);
});

test("promo code: a wrong one says so, a free one turns Lineup Cloud on", async ({ page }) => {
	let redeemed = false;
	await page.route("**/rest/v1/rpc/redeem_promo", (route) => {
		const code = String(route.request().postDataJSON().p_code).trim().toUpperCase();
		if (code !== "COACHJOHN") return json(route, { status: "invalid" });
		redeemed = true;
		return json(route, { status: "ok", kind: "free", percent_off: null, until: null });
	});
	const { account } = await signedIn(page);
	await page.unroute("**/rest/v1/subscriptions**");
	await page.route("**/rest/v1/subscriptions**", (route) =>
		json(route, redeemed ? [{ status: "active", current_period_end: null, provider: "promo" }] : []),
	);
	await account.getByRole("button", { name: "Promo code" }).click();
	await account.getByLabel("Code", { exact: true }).fill("nope");
	await account.getByRole("button", { name: "Use code" }).click();
	await expect(account.getByRole("alert")).toHaveText("That code doesn't work. Check it and try again.");
	await account.getByLabel("Code", { exact: true }).fill("coachjohn");
	await account.getByRole("button", { name: "Use code" }).click();
	await expect(account.getByRole("status").first()).toHaveText("Lineup Cloud is now free for you.");
	await expect(account.getByText("Free with a promo code")).toBeVisible();
});

test("confirming a new account with the emailed code", async ({ page }) => {
	const calls = await fakeCloud(page);
	const account = await openAccount(page);
	await account.getByRole("button", { name: "Create an account" }).click();
	await account.getByLabel("Email").fill("confirm@club.ca");
	await account.getByLabel("Password").fill("a-good-password");
	await account.getByRole("button", { name: "Create account" }).click();
	await expect(account.getByRole("status")).toHaveText(/We sent a code to confirm@club.ca/);

	await account.getByLabel("Code from the email").fill("99999999");
	await account.getByRole("button", { name: "Confirm", exact: true }).click();
	await expect(account.getByRole("alert")).toHaveText(/wrong or has expired/);

	await account.getByRole("button", { name: "Send a new code" }).click();
	await expect(account.getByRole("status")).toHaveText(/A new code is on its way/);
	expect(calls.some((c) => c.path.includes("/resend"))).toBe(true);

	await account.getByLabel("Code from the email").fill("12345678");
	await account.getByRole("button", { name: "Confirm", exact: true }).click();
	await expect(account.getByText("Signed in as")).toBeVisible();
	expect(calls.find((c) => c.path.includes("/verify") && c.body?.token === "12345678")?.body?.type).toBe("signup");
});
