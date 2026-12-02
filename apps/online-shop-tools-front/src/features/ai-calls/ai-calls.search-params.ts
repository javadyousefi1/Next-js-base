import { filterParams, tableSearchParams } from "@repo/table/search-params";
import { createLoader } from "nuqs/server";

import { AI_CALL_STATUSES, AI_PROVIDERS, AI_REFERENCE_TYPES } from "./schemas/ai-call.schema";

/** URL state of the AI calls page: no text search, four filters shared by table and summary. */
export const aiCallsSearchParams = {
  ...tableSearchParams,
  status: filterParams.select(AI_CALL_STATUSES),
  referenceType: filterParams.select(AI_REFERENCE_TYPES),
  provider: filterParams.select(AI_PROVIDERS),
  referenceId: filterParams.text(),
};

export const loadAiCallsSearchParams = createLoader(aiCallsSearchParams);
