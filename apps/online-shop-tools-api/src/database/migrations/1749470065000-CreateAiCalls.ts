import { MigrationInterface, QueryRunner } from "typeorm";

/** One row per call to the AI provider: request, response, duration, tokens and cost. */
export class CreateAiCalls1749470065000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE ai_calls (
        id uuid CONSTRAINT ai_calls_pkey PRIMARY KEY,
        reference_type varchar(30) NOT NULL,
        reference_id uuid NOT NULL,
        attempt integer NOT NULL,
        deferral integer NOT NULL,
        provider varchar(20) NOT NULL,
        operation varchar(40) NOT NULL,
        model varchar(80),
        prompt_version varchar(40),
        status varchar(20) NOT NULL CONSTRAINT ai_calls_status_check CHECK (status IN (
          'succeeded', 'moderation_blocked', 'rejected', 'rate_limited', 'quota_exceeded',
          'auth_error', 'provider_error', 'network_error', 'timed_out', 'invalid_response', 'error'
        )),
        http_status integer,
        error_type varchar(80),
        error_code varchar(80),
        error_message text,
        request_id varchar(120),
        limiter_wait_ms integer NOT NULL,
        started_at timestamptz NOT NULL,
        finished_at timestamptz NOT NULL,
        duration_ms integer NOT NULL,
        provider_processing_ms integer,
        input_images integer NOT NULL,
        input_bytes integer NOT NULL,
        output_bytes integer,
        input_tokens integer,
        input_text_tokens integer,
        input_image_tokens integer,
        input_cached_tokens integer,
        output_tokens integer,
        output_image_tokens integer,
        output_text_tokens integer,
        total_tokens integer,
        cost_usd numeric(12, 6),
        price jsonb,
        request jsonb NOT NULL,
        response jsonb,
        response_headers jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX ai_calls_reference_idx ON ai_calls (reference_type, reference_id);
      CREATE INDEX ai_calls_created_idx ON ai_calls (created_at DESC, id DESC);
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query("DROP TABLE ai_calls");
  }
}
