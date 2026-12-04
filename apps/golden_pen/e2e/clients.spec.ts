import { expect, test } from "@playwright/test";

import { LAWYER_USER, randomPhone, signIn } from "./fixtures";

// 22 active + 3 removed clients are seeded for the lawyer (src/mocks/clients-data.ts); the specs
// share one mock server and run in parallel, so each test works on its own client and searches
// for it instead of counting the whole list.
const NATIONAL_ID = "۰۰۷۲۴۵۸۸۱۳";

test.describe("clients (lawyer)", () => {
  test("the sidebar shows the clients group, not the user management group", async ({ page }) => {
    await signIn(page, "/dashboard", LAWYER_USER);
    await expect(page).toHaveURL(/\/dashboard$/);

    await expect(page.getByRole("button", { name: "موکلین" })).toBeVisible();
    await expect(page.getByRole("button", { name: "مدیریت کاربران" })).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: "نمایش به‌عنوان" })).toHaveCount(0);

    await page.getByRole("button", { name: "موکلین" }).click();
    await page.getByRole("link", { name: "لینک‌های دعوت", exact: true }).click();
    await expect(page).toHaveURL(/\/clients\/invites$/);
    await page.getByRole("link", { name: "موکلین", exact: true }).first().click();
    await expect(page).toHaveURL(/\/clients$/);
    await expect(page.getByRole("heading", { name: "موکلین", level: 1 })).toBeVisible();
  });

  test.describe("list", () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page, "/clients", LAWYER_USER);
      await expect(page).toHaveURL(/\/clients$/);
    });

    test("lists the clients with the summary cards", async ({ page }) => {
      await expect(page.getByRole("columnheader", { name: "موکل", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "تست موکل جواد", exact: true })).toBeVisible();
      await expect(page.getByTestId("clients-summary").getByText("کل موکلین")).toBeVisible();
      await expect(page.getByRole("button", { name: /اشخاص حقیقی/ })).toBeVisible();
      // Another lawyer's clients are never listed.
      await expect(page.getByText("موکل وکیل دیگر")).toHaveCount(0);
    });

    test("searches and keeps the search in the URL", async ({ page }) => {
      await page.getByRole("searchbox").fill("مریم احمدی");
      await expect(page).toHaveURL(/q=/);
      await expect(page.getByText("۱ نتیجه")).toBeVisible();
      await expect(page.getByRole("button", { name: "مریم احمدی", exact: true })).toBeVisible();
    });

    test("filters by type through the summary card", async ({ page }) => {
      await page.getByRole("button", { name: /اشخاص حقوقی/ }).click();
      await expect(page).toHaveURL(/type=2/);
      await expect(
        page.getByRole("button", { name: "شرکت پارس تجارت آریا", exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: "علی رضایی", exact: true })).toHaveCount(0);
    });

    test("opens the sheet from a row and saves an edit", async ({ page }) => {
      await page.getByRole("searchbox").fill("رضا جعفری");
      await page.getByRole("button", { name: "رضا جعفری", exact: true }).click();

      const sheet = page.getByRole("dialog", { name: "جزئیات موکل" });
      await expect(sheet.getByRole("textbox", { name: "نام و نام خانوادگی" })).toHaveValue(
        "رضا جعفری",
      );
      await expect(sheet.getByRole("button", { name: "ذخیره تغییرات" })).toBeDisabled();

      await sheet.getByRole("textbox", { name: "آدرس (اختیاری)" }).fill("تهران، خیابان ولیعصر");
      await sheet.getByRole("button", { name: "ذخیره تغییرات" }).click();
      await expect(page.getByText("تغییرات ذخیره شد.")).toBeVisible();
      await expect(sheet.getByRole("button", { name: "ذخیره تغییرات" })).toBeDisabled();
    });

    test("creates a client and validates the form", async ({ page }) => {
      await page.getByRole("button", { name: "موکل جدید" }).click();
      const dialog = page.getByRole("dialog", { name: "موکل جدید" });

      await dialog.getByRole("button", { name: "ثبت موکل" }).click();
      await expect(dialog.getByText("نام را وارد کنید.")).toBeVisible();
      await expect(dialog.getByText("کد ملی باید ۱۰ رقم باشد.")).toBeVisible();
      await expect(dialog.getByText(/شماره موبایل معتبر نیست/)).toBeVisible();

      // A legal entity needs an 11 digit id.
      await dialog.getByRole("radio", { name: /حقوقی/ }).check({ force: true });
      await expect(dialog.getByRole("textbox", { name: "شناسه ملی" })).toBeVisible();
      await dialog.getByRole("radio", { name: /حقیقی/ }).check({ force: true });

      await dialog.getByRole("textbox", { name: "نام و نام خانوادگی" }).fill("پگاه ایزدی");
      await dialog.getByRole("textbox", { name: "کد ملی" }).fill(NATIONAL_ID);
      await dialog.getByRole("textbox", { name: "شماره تماس" }).fill(randomPhone());
      await dialog.getByRole("button", { name: "ثبت موکل" }).click();

      await expect(page.getByText("«پگاه ایزدی» ثبت شد.")).toBeVisible();
      await expect(dialog).toHaveCount(0);
      await page.getByRole("searchbox").fill("پگاه ایزدی");
      await expect(page.getByRole("button", { name: "پگاه ایزدی", exact: true })).toBeVisible();
    });

    test("a phone that already has an account leads to an invite link", async ({ page }) => {
      await page.getByRole("button", { name: "موکل جدید" }).click();
      const dialog = page.getByRole("dialog", { name: "موکل جدید" });

      await dialog.getByRole("textbox", { name: "نام و نام خانوادگی" }).fill("مهمان آزمایشی");
      await dialog.getByRole("textbox", { name: "کد ملی" }).fill(NATIONAL_ID);
      await dialog.getByRole("textbox", { name: "شماره تماس" }).fill(LAWYER_USER.phoneNumber);
      await dialog.getByRole("button", { name: "ثبت موکل" }).click();

      await expect(dialog.getByRole("alert")).toContainText("قبلاً حساب کاربری دارد");
      await dialog.getByRole("button", { name: "ساخت لینک دعوت" }).click();

      // The invite dialog replaces it, prefilled with the name and the phone.
      const invite = page.getByRole("dialog", { name: "لینک دعوت جدید" });
      await expect(invite.getByRole("textbox", { name: "نام", exact: true })).toHaveValue("مهمان");
      await expect(invite.getByRole("textbox", { name: "شماره موبایل" })).toHaveValue(
        LAWYER_USER.phoneNumber,
      );
      await invite.getByRole("button", { name: "ساخت لینک", exact: true }).click();
      await expect(invite.getByTestId("created-invite-url")).toContainText(
        "https://goldenpenai.com/join/",
      );
    });

    test("removes a client after a confirm", async ({ page }) => {
      await page.getByRole("searchbox").fill("سعید عباسی");
      await page.getByRole("button", { name: "عملیات برای سعید عباسی" }).click();
      await page.getByRole("menuitem", { name: "حذف موکل" }).click();

      const confirm = page.getByRole("alertdialog");
      await expect(confirm).toContainText("«سعید عباسی» از لیست موکلین شما حذف می‌شود.");
      await confirm.getByRole("button", { name: "حذف", exact: true }).click();

      await expect(page.getByText("«سعید عباسی» حذف شد.")).toBeVisible();
      await expect(page.getByRole("button", { name: "سعید عباسی", exact: true })).toHaveCount(0);
    });

    test("restores a removed client from the removed view", async ({ page }) => {
      await page.goto("/clients?view=removed");
      await expect(page.getByRole("button", { name: "داود پاکزاد", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "عملیات برای داود پاکزاد" }).click();
      await page.getByRole("menuitem", { name: "بازگردانی موکل" }).click();

      await expect(page.getByText("«داود پاکزاد» بازگردانی شد.")).toBeVisible();
      await expect(page.getByRole("button", { name: "داود پاکزاد", exact: true })).toHaveCount(0);
    });
  });
});
