import { expect, test, type Page } from "@playwright/test";

import { createInviteViaApi, LAWYER_USER, signIn, uniqueName } from "./fixtures";

// Four links of the design are seeded for the lawyer (src/mocks/clients-data.ts: two active, one
// used, one expired) plus a deleted one and another lawyer's. The specs share one mock server and
// run in parallel: a test that changes a link works on its own (created through the API), and the
// page size is 50 so a created link never pushes a seeded one off the page.
const rowOf = (page: Page, text: string) => page.getByRole("row", { name: new RegExp(text) });

test.describe("client invite links (lawyer)", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, "/clients/invites?pageSize=50", LAWYER_USER);
    await expect(page).toHaveURL(/\/clients\/invites/);
  });

  test("lists the links with the guide, the search box and no status tabs", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "لینک‌های دعوت", level: 1 })).toBeVisible();
    await expect(page.getByRole("tab")).toHaveCount(0);
    await expect(page.getByRole("searchbox")).toBeVisible();
    await expect(page.getByText("دعوت موکل در سه قدم")).toBeVisible();

    await expect(rowOf(page, "k7m2p9qa")).toContainText("آقای محمدی — معرفی از دفتر");
    await expect(rowOf(page, "k7m2p9qa")).toContainText("فعال");
    await expect(rowOf(page, "x3n8r1tz")).toContainText("بدون یادداشت");
    await expect(rowOf(page, "q9w4e7ty")).toContainText("استفاده‌شده");
    await expect(rowOf(page, "q9w4e7ty")).toContainText("مریم احمدی");
    await expect(rowOf(page, "b5v2c8xn")).toContainText("منقضی");
    await expect(page.getByText(/^\d+ لینک · \d+ فعال$|^[۰-۹]+ لینک · [۰-۹]+ فعال$/)).toBeVisible();
    // Another lawyer's link and the deleted one are not listed.
    await expect(page.getByText("لینک وکیل دیگر")).toHaveCount(0);
    await expect(page.getByText("لینک حذف‌شده")).toHaveCount(0);
  });

  test("the guide can be dismissed and stays dismissed", async ({ page }) => {
    await page.getByRole("button", { name: "بستن راهنما" }).click();
    await expect(page.getByText("دعوت موکل در سه قدم")).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole("heading", { name: "لینک‌های دعوت", level: 1 })).toBeVisible();
    await expect(page.getByRole("searchbox")).toBeVisible();
    await expect(page.getByText("دعوت موکل در سه قدم")).toHaveCount(0);
  });

  test("the guide opens the create dialog and links to the clients", async ({ page }) => {
    await page
      .getByRole("region", { name: "روند دعوت" })
      .getByRole("button", { name: "ساخت لینک" })
      .click();
    await expect(page.getByRole("dialog", { name: "لینک دعوت جدید" })).toBeVisible();
    await page.keyboard.press("Escape");

    await page
      .getByRole("region", { name: "روند دعوت" })
      .getByRole("link", { name: "لیست موکلین" })
      .click();
    await expect(page).toHaveURL(/\/clients$/);
  });

  test("searches the note and the client name, and keeps the search in the URL", async ({
    page,
  }) => {
    await page.getByRole("searchbox").fill("احمدی");
    await expect(page).toHaveURL(/q=/);
    await expect(rowOf(page, "q9w4e7ty")).toBeVisible();
    await expect(rowOf(page, "k7m2p9qa")).toHaveCount(0);

    await page.getByRole("searchbox").fill("پیگیری");
    await expect(rowOf(page, "b5v2c8xn")).toBeVisible();
    await expect(rowOf(page, "q9w4e7ty")).toHaveCount(0);
  });

  test("the Filters drawer filters by status and keeps it in the URL", async ({ page }) => {
    await page.getByRole("button", { name: "فیلترها", exact: true }).click();
    await page.getByRole("combobox", { name: "وضعیت لینک" }).click();
    await page.getByRole("option", { name: "استفاده‌شده" }).click();
    await expect(page).toHaveURL(/status=used/);
    await page.keyboard.press("Escape");

    await expect(rowOf(page, "q9w4e7ty")).toBeVisible();
    await expect(rowOf(page, "k7m2p9qa")).toHaveCount(0);
  });

  test("shows the deleted links with a restore action when asked", async ({ page }) => {
    await page.getByRole("button", { name: "فیلترها", exact: true }).click();
    await page.getByRole("combobox", { name: "لینک‌های حذف‌شده" }).click();
    await page.getByRole("option", { name: "نمایش همراه با حذف‌شده‌ها" }).click();
    await expect(page).toHaveURL(/deleted=included/);
    await page.keyboard.press("Escape");

    const row = rowOf(page, "لینک حذف‌شده");
    await expect(row).toContainText("حذف‌شده");
    await row.getByRole("button", { name: "عملیات لینک" }).click();
    await expect(page.getByRole("menuitem")).toHaveText(["بازگردانی"]);
  });

  test("creates a link with the chosen validity and a note", async ({ page }) => {
    await page.getByRole("button", { name: "لینک دعوت جدید" }).click();
    const dialog = page.getByRole("dialog", { name: "لینک دعوت جدید" });

    // 7 days is the default; the segmented control picks another.
    await expect(dialog.getByRole("button", { name: "۷ روز" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(dialog.getByText("لینک بعد از ۷ روز خودبه‌خود منقضی می‌شود.")).toBeVisible();
    await dialog.getByRole("button", { name: "۳۰ روز" }).click();
    await expect(dialog.getByText("لینک بعد از ۳۰ روز خودبه‌خود منقضی می‌شود.")).toBeVisible();
    await expect(dialog.getByText("یک‌بار مصرف")).toBeVisible();

    const note = uniqueName("دعوت آزمایشی");
    await dialog.getByRole("textbox", { name: /یادداشت/ }).fill(note);
    await dialog.getByRole("button", { name: "ساخت لینک", exact: true }).click();

    // The result step is a dialog of its own name.
    const ready = page.getByRole("dialog", { name: "لینک آماده است" });
    await expect(ready.getByText("این لینک تا ۳۰ روز و فقط برای یک موکل معتبر است.")).toBeVisible();
    await expect(ready.getByTestId("created-invite-url")).toHaveValue(
      /^https:\/\/goldenpenai\.com\/join\//,
    );

    // «ساخت لینک دیگر» goes back to an empty form.
    await ready.getByRole("button", { name: "ساخت لینک دیگر" }).click();
    await expect(dialog.getByRole("button", { name: "۷ روز" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await dialog.getByRole("button", { name: "انصراف" }).click();
    await expect(dialog).toHaveCount(0);
    await page.reload();
    await expect(rowOf(page, note)).toContainText("فعال");
  });

  test("cancels an active link and offers the undo and renew actions", async ({ page }) => {
    const note = uniqueName("لینک ابطالی");
    await createInviteViaApi(page, note);
    await page.reload();

    const row = rowOf(page, note);
    await expect(row).toContainText("فعال");
    await row.getByRole("button", { name: "عملیات لینک" }).click();
    await expect(page.getByRole("menuitem")).toHaveText(["کپی لینک", "باطل کردن", "حذف"]);
    await page.getByRole("menuitem", { name: "باطل کردن" }).click();

    await expect(page.getByText("لینک باطل شد.")).toBeVisible();
    await expect(row).toContainText("باطل‌شده");
    await row.getByRole("button", { name: "عملیات لینک" }).click();
    await expect(page.getByRole("menuitem")).toHaveText(["لغو ابطال", "تمدید", "حذف"]);
  });

  test("renews a revoked link", async ({ page }) => {
    const note = uniqueName("لینک تمدیدی");
    await createInviteViaApi(page, note, { cancel: true });
    await page.reload();

    const row = rowOf(page, note);
    await expect(row).toContainText("باطل‌شده");
    await row.getByRole("button", { name: "عملیات لینک" }).click();
    await page.getByRole("menuitem", { name: "تمدید" }).click();

    await expect(page.getByText("لینک تمدید شد.")).toBeVisible();
    await expect(row).toContainText("فعال");
    await expect(row).toContainText("روز مانده");
  });

  test("deletes a link after a confirm", async ({ page }) => {
    const note = uniqueName("لینک حذفی");
    await createInviteViaApi(page, note);
    await page.reload();

    const row = rowOf(page, note);
    await row.getByRole("button", { name: "عملیات لینک" }).click();
    await page.getByRole("menuitem", { name: "حذف" }).click();

    await page.getByRole("alertdialog").getByRole("button", { name: "حذف", exact: true }).click();
    await expect(page.getByText("لینک حذف شد.")).toBeVisible();
    await expect(page.getByText(note)).toHaveCount(0);
  });
});
