/**
 * Sync in the app, against a stand-in for Lineup Cloud's push_item and
 * pull_changes (the rules themselves are tested in src/cloud/syncEngine.test.ts).
 */
import { expect, Page, Route, test } from "@playwright/test";

const USER = { id: "00000000-0000-4000-8000-00000000000a", email: "coach@club.ca", aud: "authenticated", role: "authenticated" };
const json = (route: Route, body: unknown, status = 200) =>
	route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

/** A board made "on another computer", as the server would send it. */
const REMOTE_BOARD = {
	schemaVersion: 2,
	id: "7b7b7b7b-1111-4222-8333-444444444444",
	meta: { title: "From the laptop", type: "drill", folders: [], tags: [], createdAt: "2026-11-20T10:00:00.000Z", updatedAt: "2026-11-20T10:00:00.000Z" },
	notes: {},
	pitch: { sport: "soccer", variant: "full" },
	nodes: [{ id: "n1", kind: "player", x: 0.5, y: 0.5, team: "home", number: 9 }],
	drawings: [],
	steps: [],
};

async function cloud(page: Page, opts: { subscribed: boolean; remote?: object[] }) {
	const pushed: { id: string; kind: string }[] = [];
	let pulls = 0;
	await page.route("**/auth/v1/**", (route) => {
		const url = new URL(route.request().url());
		if (url.pathname.endsWith("/token"))
			return json(route, { access_token: "a", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "r", user: USER });
		if (url.pathname.endsWith("/logout")) return route.fulfill({ status: 204 });
		return json(route, USER);
	});
	await page.route("**/rest/v1/subscriptions**", (route) =>
		json(route, opts.subscribed ? [{ status: "active", current_period_end: null }] : []),
	);
	await page.route("**/rest/v1/rpc/push_item", (route) => {
		const body = route.request().postDataJSON();
		if (!opts.subscribed) return json(route, { status: "no_subscription" });
		pushed.push({ id: body.p_id, kind: body.p_kind });
		return json(route, { status: "ok", version: 1 });
	});
	await page.route("**/rest/v1/rpc/push_items", (route) => {
		const body = route.request().postDataJSON();
		if (!opts.subscribed) return json(route, body.p_items.map(() => ({ status: "no_subscription" })));
		for (const i of body.p_items) pushed.push({ id: i.id, kind: i.kind });
		return json(route, body.p_items.map(() => ({ status: "ok", version: 1 })));
	});
	await page.route("**/rest/v1/rpc/pull_changes", (route) => {
		pulls++;
		const items = pulls === 1 ? (opts.remote ?? []) : [];
		return json(route, { items, cursor: "2026-11-20T10:00:05.000Z" });
	});
	return { pushed, pulls: () => pulls };
}

async function signIn(page: Page) {
	await page.goto("/");
	await page.getByRole("button", { name: "Settings and themes" }).click();
	const account = page.getByRole("region", { name: "Account" });
	await account.getByLabel("Email").fill("coach@club.ca");
	await account.getByLabel("Password").fill("right-password");
	await account.getByRole("button", { name: "Sign in" }).click();
	await expect(account.getByText("coach@club.ca")).toBeVisible();
	return account;
}

test.beforeEach(async ({ page }) => {
	await page.addInitScript(() => {
		if (sessionStorage.getItem("seeded")) return;
		localStorage.clear();
		sessionStorage.setItem("seeded", "1");
	});
});

test("signing in sends the library, then brings in what's new from the cloud", async ({ page }) => {
	const server = await cloud(page, { subscribed: true, remote: [{ id: REMOTE_BOARD.id, kind: "board", data: REMOTE_BOARD, deleted: false, version: 3, updated_at: "2026-11-20T10:00:01Z" }] });
	const account = await signIn(page);
	await expect(account.getByText(/Up to date/)).toBeVisible({ timeout: 15000 });
	expect(server.pushed.some((p) => p.kind === "library_index")).toBe(true);

	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: /^Boards/ }).first().click();
	await expect(page.locator(".board-card", { hasText: "From the laptop" })).toBeVisible();
});

test("a change is sent a few seconds later", async ({ page }) => {
	const server = await cloud(page, { subscribed: true });
	const account = await signIn(page);
	await expect(account.getByText(/Up to date/)).toBeVisible({ timeout: 15000 });
	const before = server.pushed.length;

	// Adding a team changes the library index.
	await page.getByLabel("New team").fill("U12 Girls");
	await page.getByRole("button", { name: "Add team" }).click();
	await expect.poll(() => server.pushed.slice(before).some((p) => p.kind === "library_index"), { timeout: 15000 }).toBe(true);
});

test("without a subscription: nothing is sent, and the account says why", async ({ page }) => {
	const server = await cloud(page, { subscribed: false });
	const account = await signIn(page);
	await expect(account.getByText("Off: needs a Lineup Cloud subscription")).toBeVisible();
	await page.waitForTimeout(1500);
	expect(server.pushed).toEqual([]);
});

test("signing out stops syncing and forgets the account on this computer", async ({ page }) => {
	await cloud(page, { subscribed: true });
	const account = await signIn(page);
	await expect(account.getByText(/Up to date/)).toBeVisible({ timeout: 15000 });
	await account.getByRole("button", { name: "Sign out" }).click();
	await expect(account.getByRole("button", { name: "Sign in" })).toBeVisible();
	const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("lineup.cloud.")));
	expect(keys).toEqual([]);
});
