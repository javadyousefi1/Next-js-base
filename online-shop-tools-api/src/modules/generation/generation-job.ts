import { Generation } from "../../entities/generation.entity";
import { RowJobs } from "../../jobs/row-jobs";

/** Step 2: generate the final picture of one generation request. */
export const generationJobs = new RowJobs(
  "Generation",
  Generation,
  "generation.create.v1",
  "generation.request",
  "generation",
);
