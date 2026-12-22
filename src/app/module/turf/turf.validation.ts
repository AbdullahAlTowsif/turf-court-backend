import z from "zod";
import { SportType } from "../../../generated/prisma/enums";
import { listQuerySchema } from "../../utils/pagination";

const fields = z.object({
    name: z.string().trim().min(3).max(100),
    description: z.string().trim().min(10).max(1000),
    location: z.string().trim().min(3).max(200),
    city: z.string().trim().min(2).max(50),
    sportType: z.enum(SportType),
    pricePerHour: z.number().int().min(100).max(100000),
    openHour: z.number().int().min(0).max(23),
    closeHour: z.number().int().min(1).max(24),
    imageUrl: z.url({ protocol: /^https?$/ }).nullable().optional(),
});

const create = fields.refine((data) => data.openHour < data.closeHour, {
    message: "Closing hour must be after opening hour",
    path: ["closeHour"],
});

const update = fields.partial();

const listQuery = listQuerySchema.extend({
    city: z.string().trim().optional(),
    sportType: z.enum(SportType).optional(),
    minPrice: z.coerce.number().int().min(0).optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
    sortBy: z.enum(["createdAt", "pricePerHour", "name"]).optional(),
});

export const TurfValidation = { create, update, listQuery };
