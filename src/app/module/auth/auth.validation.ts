import z from "zod";
import { Role } from "../../../generated/prisma/enums";

const register = z.object({
    name: z.string().trim().min(2).max(50),
    email: z.email("Email is required"),
    password: z.string().min(8).max(128),
    role: z.enum([Role.PLAYER, Role.OWNER]).default(Role.PLAYER),
});

const login = z.object({
    email: z.email(),
    password: z.string().min(1),
});

export const AuthValidation = { register, login };
