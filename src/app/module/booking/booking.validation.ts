import z from "zod";
import { BookingStatus } from "../../../generated/prisma/enums";
import { listQuerySchema } from "../../utils/pagination";

const create = z.object({
    turfId: z.uuid(),
    date: z.iso.date(), // YYYY-MM-DD
    startHour: z.number().int().min(0).max(23),
});

const slots = create.pick({ turfId: true, date: true });

const listQuery = listQuerySchema.extend({
    status: z.enum(BookingStatus).optional(),
    sortBy: z.enum(["createdAt", "date"]).optional(),
});

export const BookingValidation = { create, slots, listQuery };
