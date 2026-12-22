import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { Role, UserStatus } from "../../generated/prisma/enums";
import { envVars } from "../config/env";
import { prisma } from "./prisma";

export const auth = betterAuth({
    baseURL: envVars.BETTER_AUTH_URL,
    secret: envVars.BETTER_AUTH_SECRET,
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    trustedOrigins: [envVars.FRONTEND_URL],
    emailAndPassword: { enabled: true },
    socialProviders: {
        google: {
            clientId: envVars.GOOGLE_CLIENT_ID,
            clientSecret: envVars.GOOGLE_CLIENT_SECRET,
        },
    },
    user: {
        additionalFields: {
            role: { type: "string", defaultValue: Role.PLAYER, input: false },
            status: { type: "string", defaultValue: UserStatus.ACTIVE, input: false },
            isDeleted: { type: "boolean", defaultValue: false, input: false },
        },
    },
    session: { expiresIn: 60 * 60 * 24 * 7 },
    onAPIError: { errorURL: `${envVars.FRONTEND_URL}/login` },
    advanced: {
        useSecureCookies: false, // keeps the cookie name the same everywhere
        defaultCookieAttributes: {
            httpOnly: true,
            secure: envVars.NODE_ENV === "production",
            sameSite: "lax",
        },
    },
});
