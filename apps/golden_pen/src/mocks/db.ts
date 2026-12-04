/**
 * In-memory fake database for MSW (development + e2e only): the users and refresh tokens of the API.
 * Restarting the server resets it.
 */
import { seededIdentity, type MockIdentity } from "./profile-data";

export type MockUser = {
  id: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  /** `null`: registered with a phone only (signs in with an SMS code). */
  password: string | null;
  isPhoneNumberVerified: boolean;
  roles: string[];
  email: string | null;
  username: string | null;
  avatarUrl: string | null;
  /** `null`: no identity yet (created on the first identity update or document upload). */
  identity: MockIdentity | null;
};

/** Demo logins (password): the seeded super-admin and the seeded lawyer. */
export const DEMO_ACCOUNT = { phoneNumber: "09120000000", password: "admin123" } as const;

export const LAWYER_ACCOUNT = { phoneNumber: "09121111111", password: "lawyer123" } as const;

/** The SMS code of every phone number in the mock. */
export const MOCK_OTP_CODE = "123456";

export const db = {
  /** Refresh tokens that are still valid → their user id (they rotate on every refresh). */
  refreshTokens: new Map<string, string>(),
  users: [
    {
      id: "00000000-0000-4000-8000-000000000001",
      firstName: "مدیر",
      lastName: "سیستم",
      phoneNumber: DEMO_ACCOUNT.phoneNumber,
      password: DEMO_ACCOUNT.password,
      isPhoneNumberVerified: true,
      roles: ["super-admin"],
      email: null,
      username: null,
      avatarUrl: null,
      identity: seededIdentity(),
    },
    {
      id: "00000000-0000-4000-8000-000000000002",
      firstName: "وکیل",
      lastName: "نمونه",
      phoneNumber: LAWYER_ACCOUNT.phoneNumber,
      password: LAWYER_ACCOUNT.password,
      isPhoneNumberVerified: true,
      roles: ["lawyer"],
      email: null,
      username: null,
      avatarUrl: null,
      identity: null,
    },
  ] as MockUser[],
};
