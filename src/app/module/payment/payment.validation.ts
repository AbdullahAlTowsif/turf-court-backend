import z from "zod";
import { PaymentStatus } from "../../../generated/prisma/enums";
import { listQuerySchema } from "../../utils/pagination";

const checkout = z.object({
    bookingId: z.uuid(),
});

const listQuery = listQuerySchema.extend({
    status: z.enum(PaymentStatus).optional(),
    sortBy: z.enum(["createdAt", "amount"]).optional(),
});

export const PaymentValidation = { checkout, listQuery };
