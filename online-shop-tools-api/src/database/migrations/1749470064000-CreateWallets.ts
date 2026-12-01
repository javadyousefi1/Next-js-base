import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Credits: wallets, the ledger, packages, ZarinPal payments and admin settings
 * (costs and the signup bonus). Catalog items and generations record the credits
 * they took and why they failed. Existing verified users get the signup bonus,
 * like new users do on their first sign-in.
 */
export class CreateWallets1749470064000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE wallets (
        user_id uuid CONSTRAINT wallets_pkey PRIMARY KEY
          CONSTRAINT wallets_user_id_fkey REFERENCES users(id) ON DELETE RESTRICT,
        balance integer NOT NULL DEFAULT 0 CONSTRAINT wallets_balance_check CHECK (balance >= 0),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE wallet_transactions (
        id uuid CONSTRAINT wallet_transactions_pkey PRIMARY KEY,
        user_id uuid NOT NULL
          CONSTRAINT wallet_transactions_user_id_fkey REFERENCES users(id) ON DELETE RESTRICT,
        amount integer NOT NULL CONSTRAINT wallet_transactions_amount_check CHECK (amount <> 0),
        balance_after integer NOT NULL,
        type varchar(20) NOT NULL CONSTRAINT wallet_transactions_type_check
          CHECK (type IN ('signup_bonus', 'purchase', 'charge', 'refund', 'admin_adjustment')),
        reference_type varchar(30),
        reference_id uuid,
        note text,
        created_by uuid,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      -- One charge, one refund, one purchase credit per reference: never applied twice.
      CREATE UNIQUE INDEX wallet_transactions_reference_key
        ON wallet_transactions (type, reference_type, reference_id) WHERE reference_id IS NOT NULL;
      CREATE INDEX wallet_transactions_user_created_idx
        ON wallet_transactions (user_id, created_at DESC, id DESC);

      CREATE TABLE credit_packages (
        id uuid CONSTRAINT credit_packages_pkey PRIMARY KEY,
        name varchar(100) NOT NULL,
        credits integer NOT NULL CONSTRAINT credit_packages_credits_check CHECK (credits > 0),
        price_toman integer NOT NULL CONSTRAINT credit_packages_price_check CHECK (price_toman > 0),
        active boolean NOT NULL DEFAULT true,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE credit_payments (
        id uuid CONSTRAINT credit_payments_pkey PRIMARY KEY,
        user_id uuid NOT NULL
          CONSTRAINT credit_payments_user_id_fkey REFERENCES users(id) ON DELETE RESTRICT,
        package_id uuid NOT NULL
          CONSTRAINT credit_payments_package_id_fkey REFERENCES credit_packages(id) ON DELETE RESTRICT,
        credits integer NOT NULL,
        amount_toman integer NOT NULL,
        status varchar(10) NOT NULL DEFAULT 'initiated' CONSTRAINT credit_payments_status_check
          CHECK (status IN ('initiated', 'paid', 'failed', 'expired')),
        authority varchar(64),
        ref_id varchar(64),
        card_pan varchar(32),
        failure_reason text,
        created_at timestamptz NOT NULL DEFAULT now(),
        paid_at timestamptz
      );
      CREATE UNIQUE INDEX credit_payments_authority_key ON credit_payments (authority);
      CREATE INDEX credit_payments_initiated_idx ON credit_payments (created_at) WHERE status = 'initiated';

      CREATE TABLE settings (
        key varchar(50) CONSTRAINT settings_pkey PRIMARY KEY,
        value jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      INSERT INTO settings (key, value) VALUES
        ('credits.catalogCost', '5'), ('credits.generationCost', '10'), ('credits.signupBonus', '100');

      ALTER TABLE catalog_items
        ADD COLUMN failure_reason text,
        ADD COLUMN credits_charged integer NOT NULL DEFAULT 0;
      ALTER TABLE generations
        ADD COLUMN failure_reason text,
        ADD COLUMN credits_charged integer NOT NULL DEFAULT 0;

      INSERT INTO wallets (user_id, balance)
        SELECT id, 100 FROM users WHERE "isVerified" AND "deletedAt" IS NULL;
      INSERT INTO wallet_transactions (id, user_id, amount, balance_after, type, reference_type, reference_id)
        SELECT gen_random_uuid(), user_id, 100, 100, 'signup_bonus', 'user', user_id FROM wallets;
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query(`
      ALTER TABLE generations DROP COLUMN credits_charged, DROP COLUMN failure_reason;
      ALTER TABLE catalog_items DROP COLUMN credits_charged, DROP COLUMN failure_reason;
      DROP TABLE settings, credit_payments, credit_packages, wallet_transactions, wallets;
    `);
  }
}
