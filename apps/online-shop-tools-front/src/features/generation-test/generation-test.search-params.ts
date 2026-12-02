import { parseAsString } from "nuqs/server";

/** `?item=` is the generation being followed, so a refresh (or a shared link) keeps watching it. */
export const generationTestSearchParams = {
  item: parseAsString,
};
