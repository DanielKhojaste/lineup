/**
 * "Board only": the menus hide so the board takes the whole window, and the
 * arrows on its edges show one menu at a time over the board.
 */
import { expect, test } from "@playwright/test";
import { stressLibrary } from "./stress-library";

const library = stressLibrary();

test.beforeEach(async ({ page }) => {
	await page.addInitScript((storage) => {
		if (sessionStorage.getItem("seeded")) return;
		localStorage.clear();
		for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
		sessionStorage.setItem("seeded", "1");
	}, library.storage);
	await page.setViewportSize({ width: 1280, height: 800 });
});

test("hides the menus, shows them one at a time, and comes back", async ({ page }) => {
	await page.goto(`/board/${library.ids.board}`);
	const board = page.locator(".board__svg");
	await expect(board).toBeVisible();
	const before = (await board.boundingBox())!;
	// Boards open the usual way.
	await expect(page.getByRole("navigation", { name: "Tools" })).toBeVisible();

	await page.getByRole("button", { name: /^Board only/ }).click();
	await expect(page.getByRole("navigation", { name: "Tools" })).toBeHidden();
	await expect(page.getByRole("complementary", { name: "Side panel" })).toBeHidden();
	await expect(page.locator(".topbar")).toBeHidden();
	const bigger = (await board.boundingBox())!;
	expect(bigger.width).toBeGreaterThan(before.width + 200);

	// A menu shows over the board without moving it.
	await page.getByRole("button", { name: "Show the tools" }).click();
	await expect(page.getByRole("navigation", { name: "Tools" })).toBeVisible();
	expect((await board.boundingBox())!.width).toBe(bigger.width);
	// One at a time.
	await page.getByRole("button", { name: "Show the side panel" }).click();
	await expect(page.getByRole("navigation", { name: "Tools" })).toBeHidden();
	await expect(page.getByRole("complementary", { name: "Side panel" })).toBeVisible();
	await page.getByRole("button", { name: "Hide the side panel" }).click();
	await expect(page.getByRole("complementary", { name: "Side panel" })).toBeHidden();
	await page.getByRole("button", { name: "Show the top bar" }).click();
	await expect(page.locator(".topbar")).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page.locator(".topbar")).toBeHidden();

	// Ctrl+B brings the menus back, and hides them again.
	await page.keyboard.press("Control+b");
	await expect(page.getByRole("navigation", { name: "Tools" })).toBeVisible();
	expect((await board.boundingBox())!.width).toBe(before.width);
	await page.keyboard.press("Control+b");
	await expect(page.getByRole("navigation", { name: "Tools" })).toBeHidden();
	await page.getByRole("button", { name: /^Show the menus again/ }).click();
	await expect(page.locator(".topbar")).toBeVisible();
});
