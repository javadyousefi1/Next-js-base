import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, SelectQueryBuilder } from "typeorm";

import { pageWindow, paginated } from "../../common/helpers/paginated";
import { AiCall } from "../../entities/ai-call.entity";
import { AdminListAiCallsDto, AiCallFiltersDto } from "./dto/admin-ai-calls.dto";

/** Per-reference totals, for showing what one catalog item or generation cost. */
export interface AiCallTotals {
  calls: number;
  costUsd: number;
  durationMs: number;
  totalTokens: number;
}

/** Totals over a filter. Sums are 0 when nothing matched. */
export interface AiUsageSummary {
  calls: number;
  succeeded: number;
  failed: number;
  /** Estimated USD over the calls that have a price. */
  costUsd: number;
  /** OpenAI calls without a cost: unknown model price or no usage in the answer. */
  unpricedCalls: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  avgDurationMs: number;
  p95DurationMs: number;
  maxDurationMs: number;
  byStatus: { status: string; calls: number }[];
  byModel: {
    provider: string;
    model: string | null;
    calls: number;
    costUsd: number;
    avgDurationMs: number;
  }[];
}

/** Read side of ai_calls, for the admin: every call, and totals over any filter. */
@Injectable()
export class AiUsageService {
  constructor(@InjectRepository(AiCall) private readonly calls: Repository<AiCall>) {}

  /** The prompt of the reference's latest AI call, as a text file for its download archive. */
  async latestPromptText(referenceType: string, referenceId: string): Promise<string | null> {
    const call = await this.calls.findOne({
      where: { referenceType, referenceId },
      order: { startedAt: "DESC" },
    });
    const prompt = call?.request?.prompt;
    if (!call || typeof prompt !== "string") return null;
    return `${call.promptVersion ?? ""} · ${call.model ?? call.provider} · ${call.startedAt.toISOString()}\n\n${prompt}\n`;
  }

  /** Newest first, every column. */
  async list({ page, limit, ...filters }: AdminListAiCallsDto) {
    const query = this.filtered(filters)
      .orderBy("call.createdAt", "DESC")
      .addOrderBy("call.id", "DESC");
    const { skip, take } = pageWindow({ page, limit });
    const [data, total] = await query.skip(skip).take(take).getManyAndCount();
    return paginated(data, total, { page, limit });
  }

  /** Totals over the filter: calls by status and by model, cost, tokens and time. */
  async summary(filters: AiCallFiltersDto): Promise<AiUsageSummary> {
    const totalsQuery = this.filtered(filters)
      .select("count(*)::int", "calls")
      .addSelect("count(*) FILTER (WHERE call.status = 'succeeded')::int", "succeeded")
      .addSelect("count(*) FILTER (WHERE call.status <> 'succeeded')::int", "failed")
      .addSelect("coalesce(sum(call.costUsd), 0)::float8", "costUsd")
      .addSelect(
        "count(*) FILTER (WHERE call.costUsd IS NULL AND call.provider = 'openai')::int",
        "unpricedCalls",
      )
      .addSelect("coalesce(sum(call.inputTokens), 0)::bigint", "inputTokens")
      .addSelect("coalesce(sum(call.outputTokens), 0)::bigint", "outputTokens")
      .addSelect("coalesce(sum(call.totalTokens), 0)::bigint", "totalTokens")
      .addSelect("coalesce(round(avg(call.durationMs)), 0)::int", "avgDurationMs")
      .addSelect(
        "coalesce(percentile_cont(0.95) WITHIN GROUP (ORDER BY call.durationMs), 0)::int",
        "p95DurationMs",
      )
      .addSelect("coalesce(max(call.durationMs), 0)::int", "maxDurationMs");

    const byStatusQuery = this.filtered(filters)
      .select("call.status", "status")
      .addSelect("count(*)::int", "calls")
      .groupBy("call.status")
      .orderBy("calls", "DESC");

    const byModelQuery = this.filtered(filters)
      .select("call.provider", "provider")
      .addSelect("call.model", "model")
      .addSelect("count(*)::int", "calls")
      .addSelect("coalesce(sum(call.costUsd), 0)::float8", "costUsd")
      .addSelect("coalesce(round(avg(call.durationMs)), 0)::int", "avgDurationMs")
      .groupBy("call.provider")
      .addGroupBy("call.model")
      .orderBy("calls", "DESC");

    const [totals, byStatus, byModel] = await Promise.all([
      totalsQuery.getRawOne<Record<string, string | number>>(),
      byStatusQuery.getRawMany<AiUsageSummary["byStatus"][number]>(),
      byModelQuery.getRawMany<AiUsageSummary["byModel"][number]>(),
    ]);

    // PostgreSQL sends bigint as a string.
    const number = (key: string) => Number(totals?.[key] ?? 0);
    return {
      calls: number("calls"),
      succeeded: number("succeeded"),
      failed: number("failed"),
      costUsd: number("costUsd"),
      unpricedCalls: number("unpricedCalls"),
      inputTokens: number("inputTokens"),
      outputTokens: number("outputTokens"),
      totalTokens: number("totalTokens"),
      avgDurationMs: number("avgDurationMs"),
      p95DurationMs: number("p95DurationMs"),
      maxDurationMs: number("maxDurationMs"),
      byStatus,
      byModel,
    };
  }

  /** Totals per reference, for a page of catalog items or generations. */
  async totalsFor(referenceType: string, ids: string[]): Promise<Map<string, AiCallTotals>> {
    if (!ids.length) return new Map();
    const rows = await this.calls
      .createQueryBuilder("call")
      .select("call.referenceId", "referenceId")
      .addSelect("count(*)::int", "calls")
      .addSelect("coalesce(sum(call.costUsd), 0)::float8", "costUsd")
      .addSelect("coalesce(sum(call.durationMs), 0)::int", "durationMs")
      .addSelect("coalesce(sum(call.totalTokens), 0)::int", "totalTokens")
      .where("call.referenceType = :referenceType", { referenceType })
      .andWhere("call.referenceId IN (:...ids)", { ids })
      .groupBy("call.referenceId")
      .getRawMany<AiCallTotals & { referenceId: string }>();
    return new Map(rows.map(({ referenceId, ...totals }) => [referenceId, totals]));
  }

  private filtered(filters: AiCallFiltersDto): SelectQueryBuilder<AiCall> {
    const query = this.calls.createQueryBuilder("call");
    const { referenceType, referenceId, status, provider, model, from, to } = filters;
    if (referenceType) query.andWhere("call.referenceType = :referenceType", { referenceType });
    if (referenceId) query.andWhere("call.referenceId = :referenceId", { referenceId });
    if (status) query.andWhere("call.status = :status", { status });
    if (provider) query.andWhere("call.provider = :provider", { provider });
    if (model) query.andWhere("call.model = :model", { model });
    if (from) query.andWhere("call.startedAt >= :from", { from });
    if (to) query.andWhere("call.startedAt < :to", { to });
    return query;
  }
}
