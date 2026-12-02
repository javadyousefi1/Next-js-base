import { parseAsString } from "nuqs/server";

/** `?item=` is the test being followed, so a refresh (or a shared link) keeps watching it. */
export const catalogTestSearchParams = {
  item: parseAsString,
};
