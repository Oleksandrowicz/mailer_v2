import { z } from "zod";

/** Shared query-string contract for every listing endpoint (UI, JSON API, CSV export). */
export const listQuerySchema = z.object({
  q: z.string().trim().max(200, "Пошуковий запит — не більше 200 символів").optional().catch(undefined),
  status: z.enum(["sent", "failed"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1_000_000).optional().catch(undefined),
  pageSize: z.coerce.number().int().min(1).max(100).optional().catch(undefined),
  /** Show only one campaign (the "view in journal" link after a send). */
  campaign: z.string().trim().max(64).optional().catch(undefined),
});

export type ListQuery = z.infer<typeof listQuerySchema>;

/** Tolerant parser: invalid individual values fall back to defaults instead of failing the whole request. */
export function parseListQuery(params: Record<string, string | string[] | undefined>): ListQuery {
  const single = (key: string): string | undefined => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  return listQuerySchema.parse({
    q: single("q") || undefined,
    status: single("status") as ListQuery["status"],
    page: single("page"),
    pageSize: single("pageSize"),
    campaign: single("campaign") || undefined,
  });
}

export function buildQueryString(params: ListQuery, overrides: Partial<ListQuery> = {}): string {
  const merged: ListQuery = { ...params, ...overrides };
  const search = new URLSearchParams();
  if (merged.q) search.set("q", merged.q);
  if (merged.status) search.set("status", merged.status);
  if (merged.page && merged.page > 1) search.set("page", String(merged.page));
  if (merged.pageSize && merged.pageSize !== 10) search.set("pageSize", String(merged.pageSize));
  if (merged.campaign) search.set("campaign", merged.campaign);
  const text = search.toString();
  return text ? `?${text}` : "";
}
