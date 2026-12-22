import z from "zod";
import { Role, UserStatus } from "../../../generated/prisma/enums";
import { listQuerySchema } from "../../utils/pagination";

const listQuery = listQuerySchema.extend({
    role: z.enum(Role).optional(),
    status: z.enum(UserStatus).optional(),
    sortBy: z.enum(["createdAt", "name", "email"]).optional(),
});

const changeRole = z.object({ role: z.enum(Role) });

const changeStatus = z.object({
    status: z.enum([UserStatus.ACTIVE, UserStatus.BLOCKED]),
});

export const UserValidation = { listQuery, changeRole, changeStatus };