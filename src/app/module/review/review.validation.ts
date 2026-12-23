import z from "zod";
import { listQuerySchema } from "../../utils/pagination";

const create = z.object({
    bookingId: z.uuid(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(3).max(500),
});

const update = z.object({
    rating: z.number().int().min(1).max(5).optional(),
    comment: z.string().trim().min(3).max(500).optional(),
});

const listQuery = listQuerySchema.extend({
    turfId: z.uuid(),
    sortBy: z.enum(["createdAt", "rating"]).optional(),
});

export const ReviewValidation = { create, update, listQuery };
