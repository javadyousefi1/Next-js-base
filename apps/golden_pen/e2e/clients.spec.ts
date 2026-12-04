import { expect, test } from "@playwright/test";

import { createClientViaApi, LAWYER_USER, randomPhone, signIn, uniqueName } from "./fixtures";

// Six clients of the design are seeded for the lawyer (src/mocks/clients-data.ts) plus removed ones
// and two of another lawyer. The specs share one mock server and run in parallel, so a test that
// changes a client works on its own (created through the API) and searches for it instead of
// counting the whole list.
const NATIONAL_ID = "۰۰۷۲۴۵۸۸۱۳";

test.describe("clients (lawyer)", () => {
  test("the sidebar shows the clients group, not the user management group", async ({ page }) => {
    await signIn(page, "/dashboard", LAWYER_USER);
    await expect(page).toHaveURL(/\/dashboard$/);

    await expect(page.getByText("پرونده و موکل", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "موکلین" })).toBeVisible();
    await expect(page.getByRole("button", { name: "مدیریت کاربران" })).toHaveCount(0);
    await expect(page.getByRole("combobox", { name: "نمایش به‌عنوان" })).toHaveCount(0);

    await page.getByRole("button", { name: "موکلین" }).click();
    await page.getByRole("link", { name: "لینک‌های دعوت", exact: true }).click();
    await expect(page).toHaveURL(/\/clients\/invites$/);
    // «پرونده و موکل» is a label, «موکلین» links back to the list.
    const trail = page.getByRole("navigation", { name: "مسیر صفحه" });
    await expect(trail).toContainText("پرونده و موکل");
    await expect(trail.getByRole("link", { name: "پرونده و موکل" })).toHaveCount(0);
    // (The guide card has a link of that name too: the sidebar one comes first.)
    await page.getByRole("link", { name: "لیست موکلین", exact: true }).first().click();
    await expect(page).toHaveURL(/\/clients$/);
    await expect(page.getByRole("heading", { name: "موکلین", level: 1 })).toBeVisible();
    // The count badge of the active sub-item.
    await expect(
      page.getByRole("link", { name: /^لیست موکلین \d|^لیست موکلین [۰-۹]/ }),
    ).toBeVisible();
  });

  test.describe("list", () => {
    test.beforeEach(async ({ page }) => {
      await signIn(page, "/clients", LAWYER_USER);
      await expect(page).toHaveURL(/\/clients$/);
    });

    test("lists the clients with the summary cards and the header actions", async ({ page }) => {
      await expect(page.getByRole("columnheader", { name: "موکل", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "تست موکل جواد", exact: true })).toBeVisible();
      await expect(
        page.getByRole("button", { name: "شرکت پارس تجارت آریا", exact: true }),
      ).toBeVisible();
      await expect(page.getByTestId("clients-summary").getByText("کل موکلین")).toBeVisible();
      // «کل موکلین» is the active card by default.
      await expect(page.getByRole("button", { name: /کل موکلین/ })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(page.getByRole("button", { name: /اشخاص حقیقی/ })).toBeVisible();
      await expect(page.getByRole("button", { name: "موکل جدید" })).toBeVisible();
      await expect(page.getByRole("link", { name: "لینک‌های دعوت" }).first()).toHaveAttribute(
        "href",
        "/clients/invites",
      );
      await expect(page.getByText(/^نمایش ۱ تا [۰-۹]+ از [۰-۹]+ موکل$/)).toBeVisible();
      // Another lawyer's clients are never listed.
      await expect(page.getByText("موکل وکیل دیگر")).toHaveCount(0);
    });

    test("the header button leads to the invite links", async ({ page }) => {
      await page.getByRole("link", { name: "لینک‌های دعوت" }).first().click();
      await expect(page).toHaveURL(/\/clients\/invites$/);
    });

    test("searches and keeps the search in the URL", async ({ page }) => {
      await page.getByRole("searchbox").fill("مریم احمدی");
      await expect(page).toHaveURL(/q=/);
      await expect(page.getByText("نمایش ۱ تا ۱ از ۱ موکل")).toBeVisible();
      await expect(page.getByRole("button", { name: "مریم احمدی", exact: true })).toBeVisible();
    });

    test("filters by type through the summary cards", async ({ page }) => {
      await page.getByRole("button", { name: /اشخاص حقوقی/ }).click();
      await expect(page).toHaveURL(/type=2/);
      await expect(page.getByRole("button", { name: /اشخاص حقوقی/ })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(
        page.getByRole("button", { name: "شرکت پارس تجارت آریا", exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: "علی رضایی", exact: true })).toHaveCount(0);

      await page.getByRole("button", { name: /کل موکلین/ }).click();
      await expect(page).not.toHaveURL(/type=/);
      await expect(page.getByRole("button", { name: "علی رضایی", exact: true })).toBeVisible();
    });

    test("«جدید این ماه» shows the recent clients only", async ({ page }) => {
      await page.getByRole("button", { name: /جدید این ماه/ }).click();
      await expect(page).toHaveURL(/period=30/);
      await expect(page.getByRole("button", { name: "تست موکل جواد", exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: "سارا کریمی", exact: true })).toHaveCount(0);
    });

    test("opens the sheet from a row and saves an edit", async ({ page }) => {
      const name = uniqueName("موکل ویرایشی");
      await createClientViaApi(page, name);
      await page.getByRole("searchbox").fill(name);
      await page.getByRole("button", { name, exact: true }).click();

      const sheet = page.getByRole("dialog", { name: "جزئیات موکل" });
      await expect(sheet.getByRole("textbox", { name: "نام و نام خانوادگی" })).toHaveValue(name);
      await expect(sheet.getByRole("button", { name: "ذخیره تغییرات" })).toBeDisabled();
      // The quick actions the API has no endpoint for are shown, but disabled.
      await expect(sheet.getByRole("link", { name: "تماس" })).toBeVisible();
      await expect(sheet.getByText("پرونده جدید")).toHaveAttribute("aria-disabled", "true");
      await expect(sheet.getByText("ثبت جلسه")).toHaveAttribute("title", "به‌زودی");

      await sheet.getByRole("textbox", { name: "آدرس" }).fill("تهران، خیابان ولیعصر");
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
      await expect(dialog.getByText(/شماره باید ۱۱ رقم/)).toBeVisible();

      // A legal entity needs an 11 digit id.
      await dialog.getByRole("radio", { name: /حقوقی/ }).check({ force: true });
      await expect(dialog.getByRole("textbox", { name: "شناسه ملی" })).toBeVisible();
      await dialog.getByRole("radio", { name: /حقیقی/ }).check({ force: true });

      // The address stays behind a button.
      await expect(dialog.getByRole("textbox", { name: /^آدرس/ })).toHaveCount(0);
      await dialog.getByRole("button", { name: "افزودن آدرس" }).click();
      await expect(dialog.getByRole("textbox", { name: /^آدرس/ })).toBeVisible();

      const name = uniqueName("پگاه ایزدی");
      await dialog.getByRole("textbox", { name: "نام و نام خانوادگی" }).fill(name);
      await dialog.getByRole("textbox", { name: "کد ملی" }).fill(NATIONAL_ID);
      await dialog.getByRole("textbox", { name: "شماره تماس" }).fill(randomPhone());
      await dialog.getByRole("button", { name: "ثبت موکل" }).click();

      await expect(page.getByText(`«${name}» ثبت شد.`)).toBeVisible();
      await expect(dialog).toHaveCount(0);
      await page.getByRole("searchbox").fill(name);
      await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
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
      await expect(page.getByTestId("created-invite-url")).toHaveValue(
        /^https:\/\/goldenpenai\.com\/join\//,
      );
    });

    test("removes a client after a confirm", async ({ page }) => {
      const name = uniqueName("موکل حذفی");
      await createClientViaApi(page, name);
      await page.getByRole("searchbox").fill(name);
      await page.getByRole("button", { name: `عملیات برای ${name}` }).click();
      await page.getByRole("menuitem", { name: "حذف موکل" }).click();

      const confirm = page.getByRole("alertdialog");
      await expect(confirm).toContainText(`«${name}» از لیست موکلین شما حذف می‌شود.`);
      await confirm.getByRole("button", { name: "حذف", exact: true }).click();

      await expect(page.getByText(`«${name}» حذف شد.`)).toBeVisible();
      await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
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
