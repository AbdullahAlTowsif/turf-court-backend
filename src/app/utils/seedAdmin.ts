import { Role } from "../../generated/prisma/enums";
import { envVars } from "../config/env";
import { auth } from "../lib/auth";
import { prisma } from "../lib/prisma";

export const seedAdmin = async () => {
    const email = envVars.ADMIN_EMAIL.toLowerCase();

    if (await prisma.user.findUnique({ where: { email } })) {
        console.log("Admin already exists");
        return;
    }

    await auth.api.signUpEmail({
        body: { name: "Admin", email, password: envVars.ADMIN_PASSWORD },
    });
    await prisma.user.update({
        where: { email },
        data: { role: Role.ADMIN, emailVerified: true },
    });
    console.log("Admin created");
};
