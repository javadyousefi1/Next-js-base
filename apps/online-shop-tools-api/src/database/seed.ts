import { AppDataSource } from "./data-source";

/**
 * Phone numbers that must always be admins. Each run creates the user if needed,
 * or makes the existing one an admin again (and reactivates it if it was
 * soft-deleted). Safe to run any number of times: `pnpm run seed`.
 * The user verifies the number with the normal OTP sign-in; the role stays admin.
 */
const ADMIN_PHONES = ["09126868504"];

async function seed() {
  await AppDataSource.initialize();
  try {
    for (const phone of ADMIN_PHONES) {
      await AppDataSource.query(
        `INSERT INTO users (phone, role) VALUES ($1, 'admin')
         ON CONFLICT (phone) DO UPDATE SET role = 'admin', "deletedAt" = NULL`,
        [phone],
      );
      console.log(`Admin ensured: ${phone}`);
    }
  } finally {
    await AppDataSource.destroy();
  }
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
