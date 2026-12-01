import { z } from "zod";

/**
 * online-shop-tools-api wraps every response in `{ statusCode, data, timestamp }`
 * (`ResponseInterceptor`). Every schema that validates a backend response — server-side
 * (`upstream.*`) or browser-side through `/api/proxy` — must unwrap this envelope first.
 */
export function envelope<T extends z.ZodTypeAny>(data: T) {
  return z.preprocess((raw) => {
    // The envelope itself is untyped on purpose: `data` (zod's `preprocess` schema) validates
    // whatever comes out of it, including a raw value that isn't the `{ data }` shape at all.
    // eslint-disable-next-line typescript/no-unsafe-type-assertion -- see above
    return (raw as { data?: unknown } | undefined)?.data;
  }, data);
}

/** Its `paginated()` helper: `{ data, total, page, limit, totalPages }`, shared by every list. */
export function paginatedResponse<T extends z.ZodTypeAny>(item: T) {
  return envelope(
    z
      .object({ data: z.array(item), total: z.number().int().nonnegative() })
      .transform((page: { data: z.output<T>[]; total: number }) => ({
        items: page.data,
        total: page.total,
      })),
  );
}

/** `page`/`limit` query params every list endpoint accepts (1-based page). */
export function toBackendPage({ page, pageSize }: { page: number; pageSize: number }) {
  return { page, limit: pageSize };
}
