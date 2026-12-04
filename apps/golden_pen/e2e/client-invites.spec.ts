import { expect, test, type Page } from "@playwright/test";

import { LAWYER_USER, randomPhone, signIn } from "./fixtures";

// 12 links are seeded for the lawyer (src/mocks/clients-data.ts): 4 active, 3 used, 2 expired,
// 2 revoked, 1 deleted. The specs share one mock server and run in parallel: each test works on
// its own row, and the page size is 50 so a created link never pushes a seeded one off the page.
const rowOf = (page: Page, name: string) => page.getByRole("row", { name: new RegExp(name) });

test.describe("client invite links (lawyer)", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, "/clients/invites?pageSize=50", LAWYER_USER);
    await expect(page).toHaveURL(/\/clients\/invites/);
  });

  test("lists the links with the status tabs and no search box", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "لینک‌های دعوت", level: 1 })).toBeVisible();
    await expect(page.getByRole("tab", { name: /^فعال/ })).toBeVisible();
    await expect(page.getByRole("searchbox")).toHaveCount(0);
    await expect(rowOf(page, "بهاره نظری")).toContainText("فعال");
    await expect(rowOf(page, "نرگس باقری")).toContainText("باطل‌شده");
    await expect(rowOf(page, "مریم احمدی")).toContainText("استفاده‌شده");
    // Another lawyer's link and the deleted one are not listed.
    await expect(page.getByText("غریبه مهمان")).toHaveCount(0);
    await expect(page.getByText("الهام فرهادی")).toHaveCount(0);
  });

  test("the tabs filter by status and keep it in the URL", async ({ page }) => {
    await page.getByRole("tab", { name: /^استفاده‌شده/ }).click();
    await expect(page).toHaveURL(/status=used/);
    await expect(rowOf(page, "داود طاهری")).toBeVisible();
    await expect(page.getByText("بهاره نظری")).toHaveCount(0);

    await page.getByRole("tab", { name: /^منقضی و باطل/ }).click();
    await expect(page).toHaveURL(/status=closed/);
    await expect(rowOf(page, "نرگس باقری")).toBeVisible();
    await expect(page.getByText("بهاره نظری")).toHaveCount(0);
  });

  test("shows the deleted links with a restore action when asked", async ({ page }) => {
    await page.getByRole("button", { name: "فیلترها", exact: true }).click();
    await page.getByRole("combobox", { name: "لینک‌های حذف‌شده" }).click();
    await page.getByRole("option", { name: "نمایش همراه با حذف‌شده‌ها" }).click();
    await expect(page).toHaveURL(/deleted=included/);
    await page.keyboard.press("Escape");

    const row = rowOf(page, "الهام فرهادی");
    await expect(row).toContainText("حذف‌شده");
    await row.getByRole("button", { name: "عملیات لینک" }).click();
    await expect(page.getByRole("menuitem")).toHaveText(["بازگردانی"]);
  });

  test("creates a generic link, then a named one, and lists the named one", async ({ page }) => {
    await page.getByRole("button", { name: "لینک دعوت جدید" }).click();
    const dialog = page.getByRole("dialog", { name: "لینک دعوت جدید" });

    // A phone without a first name is refused.
    await dialog.getByRole("textbox", { name: "شماره موبایل" }).fill(randomPhone());
    await dialog.getByRole("button", { name: "ساخت لینک", exact: true }).click();
    await expect(dialog.getByText("برای لینک اختصاصی، نام را وارد کنید.")).toBeVisible();

    // Everything empty = a generic link.
    await dialog.getByRole("textbox", { name: "شماره موبایل" }).fill("");
    await dialog.getByRole("button", { name: "ساخت لینک", exact: true }).click();
    await expect(dialog.getByText("لینک آماده است")).toBeVisible();
    await expect(dialog.getByTestId("created-invite-url")).toContainText(
      "https://goldenpenai.com/join/",
    );

    await dialog.getByRole("button", { name: "ساخت لینک دیگر" }).click();
    await dialog.getByRole("textbox", { name: "نام", exact: true }).fill("پوریا");
    await dialog.getByRole("textbox", { name: "نام خانوادگی" }).fill("آزادی");
    await dialog.getByRole("textbox", { name: "شماره موبایل" }).fill(randomPhone());
    await dialog.getByRole("textbox", { name: "یادداشت" }).fill("دعوت آزمایشی");
    await dialog.getByRole("button", { name: "ساخت لینک", exact: true }).click();
    await expect(dialog.getByTestId("created-invite-url")).toContainText("/join/");

    await dialog.getByRole("button", { name: "تمام" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(rowOf(page, "پوریا آزادی")).toContainText("دعوت آزمایشی");
  });

  test("cancels an active link and offers the undo and renew actions", async ({ page }) => {
    const row = rowOf(page, "رضا نوری");
    await expect(row).toContainText("فعال");
    await row.getByRole("button", { name: "عملیات لینک" }).click();
    await expect(page.getByRole("menuitem")).toHaveText(["کپی لینک", "باطل کردن", "حذف"]);
    await page.getByRole("menuitem", { name: "باطل کردن" }).click();

    await expect(page.getByText("لینک باطل شد.")).toBeVisible();
    await expect(row).toContainText("باطل‌شده");
    await row.getByRole("button", { name: "عملیات لینک" }).click();
    await expect(page.getByRole("menuitem")).toHaveText(["لغو ابطال", "تمدید", "حذف"]);
  });

  test("renews an expired link", async ({ page }) => {
    const row = rowOf(page, "امیر قاسمی");
    await expect(row).toContainText("منقضی");
    await row.getByRole("button", { name: "عملیات لینک" }).click();
    await page.getByRole("menuitem", { name: "تمدید" }).click();

    await expect(page.getByText("لینک تمدید شد.")).toBeVisible();
    await expect(row).toContainText("فعال");
    await expect(row).toContainText("روز مانده");
  });

  test("deletes a link after a confirm", async ({ page }) => {
    const row = rowOf(page, "حسین موسوی");
    await row.getByRole("button", { name: "عملیات لینک" }).click();
    await expect(page.getByRole("menuitem")).toHaveText(["حذف"]);
    await page.getByRole("menuitem", { name: "حذف" }).click();

    await page.getByRole("alertdialog").getByRole("button", { name: "حذف", exact: true }).click();
    await expect(page.getByText("لینک حذف شد.")).toBeVisible();
    await expect(page.getByText("حسین موسوی")).toHaveCount(0);
  });
});
