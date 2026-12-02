import { randomUUID } from "node:crypto";

import { Injectable, Logger } from "@nestjs/common";
import { DataSource } from "typeorm";

import { AiCall } from "../entities/ai-call.entity";

export type AiCallRecord = Omit<AiCall, "id" | "createdAt">;

/**
 * Writes one ai_calls row per provider call. Never throws: a call that was made
 * (and maybe paid) must not fail its job because the record could not be saved,
 * so a failed insert logs the whole record instead.
 */
@Injectable()
export class AiCallLog {
  private readonly logger = new Logger(AiCallLog.name);

  constructor(private readonly db: DataSource) {}

  async record(call: AiCallRecord): Promise<void> {
    try {
      await this.db.getRepository(AiCall).insert({ id: randomUUID(), ...call });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`Could not save AI call (${reason}): ${JSON.stringify(call)}`);
    }
  }
}
