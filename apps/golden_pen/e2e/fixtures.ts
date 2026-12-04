import { expect, type Page } from "@playwright/test";

/** Demo admin served by the MSW mock API (src/mocks/db.ts). */
export const DEMO_USER = { phoneNumber: "09120000000", password: "admin123" } as const;

/** Seeded lawyer of the mock API. */
export const LAWYER_USER = { phoneNumber: "09121111111", password: "lawyer123" } as const;

/** The SMS code the mock API accepts for every phone number. */
export const OTP_CODE = "123456";

/** Signs in through the real password form (BFF → mocked upstream → httpOnly cookie); the demo admin unless `user` is given. */
export async function signIn(
  page: Page,
  path = "/dashboard",
  user: { phoneNumber: string; password: string } = DEMO_USER,
) {
  await page.goto(path);
  await expect(page).toHaveURL(/\/login/);
  await waitForHydration(page);
  await page.getByRole("textbox", { name: "شماره موبایل" }).fill(user.phoneNumber);
  await page.getByRole("textbox", { name: "رمز عبور" }).fill(user.password);
  await page.getByRole("button", { name: "ورود" }).click();
}

/** A random mobile number no seeded account or client uses (`0936…`). */
export function randomPhone() {
  return `0936${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;
}

/**
 * Waits until React has hydrated the page's form. Filling a form before that races with
 * hydration (the values can be dropped), which only shows under load.
 */
export async function waitForHydration(page: Page) {
  await page.waitForFunction(() => {
    const form = document.querySelector("form");
    return form !== null && Object.keys(form).some((key) => key.startsWith("__reactProps"));
  });
}

/**
 * Registers a fresh user through the BFF and signs them in (the cookie lands in the page's
 * context), so a test can change data without touching the shared demo admin that other specs
 * read. The new user is a lawyer, not a super-admin. Registration signs in by itself.
 */
export async function registerNewUser(page: Page) {
  const phoneNumber = `0912${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;
  const register = await page.request.post("/api/auth/register", {
    data: { firstName: "سارا", lastName: "محمدی", phoneNumber, password: "secret123" },
  });
  expect(register.ok()).toBe(true);
}

/** `registerNewUser`, then opens a page that has a form (hydrated before the test goes on). */
export async function signInAsNewUser(page: Page, path = "/profile") {
  await registerNewUser(page);
  await page.goto(path);
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  await waitForHydration(page);
}

let sequence = 0;

/** A name no seeded or other test's client or link uses (the specs share one mock server and run in parallel). */
export function uniqueName(prefix: string) {
  sequence += 1;
  return `${prefix} ${Date.now().toString(36)}${sequence}`;
}

/** Creates a client of the signed-in lawyer through the BFF (not the UI) and returns its id. */
export async function createClientViaApi(page: Page, displayName: string) {
  const response = await page.request.post("/api/proxy/users", {
    data: {
      type: 1,
      displayName,
      nationalId: "0072458813",
      phoneNumber: randomPhone(),
      email: null,
      address: null,
      referralSource: null,
      intakeSubject: null,
    },
  });
  expect(response.ok()).toBe(true);
  return (await response.json()) as string;
}

/** Creates an invite link of the signed-in lawyer through the BFF; `cancel` revokes it at once. Returns its id. */
export async function createInviteViaApi(page: Page, note: string, { cancel = false } = {}) {
  const response = await page.request.post("/api/proxy/user-invite-links", { data: { note } });
  expect(response.ok()).toBe(true);
  const { id } = (await response.json()) as { id: string };
  if (cancel) {
    const manage = await page.request.put(`/api/proxy/user-invite-links/${id}/manage`, {
      data: { rqType: 1 },
    });
    expect(manage.ok()).toBe(true);
  }
  return id;
}
