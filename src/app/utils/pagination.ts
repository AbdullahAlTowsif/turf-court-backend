import z from "zod";

export const listQuerySchema = z.object({
    page: z.coerce.number().int().optional(),
    limit: z.coerce.number().int().optional(),
    search: z.string().trim().max(100).optional(),
    sortOrder: z.enum(["asc", "desc"]).optional(),
});

export const getMeta = (page: number, limit: number, total: number) => ({
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
});

export const paginationFields: ("page" | "limit" | "sortBy" | "sortOrder")[] = [
  "page",
  "limit",
  "sortBy",
  "sortOrder",
];