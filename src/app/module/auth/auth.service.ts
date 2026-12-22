import status from "http-status";
import { User } from "../../../generated/prisma/client";
import { UserStatus } from "../../../generated/prisma/enums";
import { envVars } from "../../config/env";
import AppError from "../../errorHelpers/AppError";
import { auth } from "../../lib/auth";
import { prisma } from "../../lib/prisma";
import { jwtUtils } from "../../utils/jwt";
import { tokenUtils } from "../../utils/token";
import { ILoginPayload, IRegisterPayload } from "./auth.interface";

const issueTokens = (user: User) => {
    const payload = { userId: user.id, role: user.role, email: user.email };
    return {
        accessToken: tokenUtils.getAccessToken(payload),
        refreshToken: tokenUtils.getRefreshToken(payload),
    };
};

const assertActive = async (user: User, sessionToken: string) => {
    if (user.status !== UserStatus.ACTIVE || user.isDeleted) {
        await prisma.session.deleteMany({ where: { token: sessionToken } });
        throw new AppError(status.FORBIDDEN, "Your account is not active");
    }
};

const register = async ({ name, email, password, role }: IRegisterPayload) => {
    const data = await auth.api.signUpEmail({ body: { name, email, password } });

    const user = await prisma.user.update({
        where: { id: data.user.id },
        data: { role },
    });

    return { user, sessionToken: data.token!, ...issueTokens(user) };
};

const login = async ({ email, password }: ILoginPayload) => {
    const data = await auth.api.signInEmail({ body: { email, password } });
    const user = await prisma.user.findUniqueOrThrow({ where: { id: data.user.id } });
    await assertActive(user, data.token);

    return { user, sessionToken: data.token, ...issueTokens(user) };
};

const googleSuccess = async (userId: string, sessionToken: string) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    await assertActive(user, sessionToken);

    return { user, sessionToken, ...issueTokens(user) };
};

const getMe = (userId: string) =>
    prisma.user.findUniqueOrThrow({ where: { id: userId } });

const refresh = async (refreshToken?: string, sessionToken?: string) => {
    if (!refreshToken || !sessionToken) {
        throw new AppError(status.UNAUTHORIZED, "Please log in again");
    }

    const verified = jwtUtils.verifyToken(refreshToken, envVars.REFRESH_TOKEN_SECRET);
    const session = await prisma.session.findFirst({
        where: { token: sessionToken, expiresAt: { gt: new Date() } },
        include: { user: true },
    });

    if (!verified.success || !session || session.userId !== verified.data!.userId) {
        throw new AppError(status.UNAUTHORIZED, "Please log in again");
    }

    await assertActive(session.user, sessionToken);

    await prisma.session.update({
        where: { token: sessionToken },
        data: { expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) },
    });

    return { sessionToken, ...issueTokens(session.user) };
};

const logout = async (sessionToken?: string) => {
    const result = await auth.api.signOut({
        headers: new Headers({
            Authorization: `Bearer ${sessionToken}`
        })
    })

    return result;
};

// const logout = async (sessionToken?: string) => {
//     if (sessionToken) {
//         await prisma.session.deleteMany({ where: { token: sessionToken } });
//     }
// };

export const AuthService = { register, login, googleSuccess, getMe, refresh, logout };
