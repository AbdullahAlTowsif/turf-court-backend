import { NextFunction, Request, Response } from "express";
import status from "http-status";
import { Role, UserStatus } from "../../generated/prisma/enums";
import { envVars } from "../config/env";
import AppError from "../errorHelpers/AppError";
import { prisma } from "../lib/prisma";
import { CookieUtils } from "../utils/cookie";
import { jwtUtils } from "../utils/jwt";

export const checkAuth =
    (...authRoles: Role[]) =>
        async (req: Request, res: Response, next: NextFunction) => {
            const sessionToken = CookieUtils.getCookie(req, "better-auth.session_token");
            const accessToken = CookieUtils.getCookie(req, "accessToken");

            if (!sessionToken || !accessToken) {
                throw new AppError(status.UNAUTHORIZED, "Please log in to continue");
            }

            const verified = jwtUtils.verifyToken(accessToken, envVars.ACCESS_TOKEN_SECRET);
            if (!verified.success) {
                throw new AppError(status.UNAUTHORIZED, "Invalid or expired access token");
            }

            const session = await prisma.session.findFirst({
                where: { token: sessionToken, expiresAt: { gt: new Date() } },
                include: { user: true },
            });

            if (!session || session.userId !== verified.data!.userId) {
                throw new AppError(status.UNAUTHORIZED, "Session expired, please log in again");
            }

            const { user } = session;

            if (user.status !== UserStatus.ACTIVE || user.isDeleted) {
                throw new AppError(status.FORBIDDEN, "Your account is not active");
            }

            // role comes from the database, so a role change applies immediately
            if (authRoles.length > 0 && !authRoles.includes(user.role)) {
                throw new AppError(status.FORBIDDEN, "You do not have permission to do this");
            }

            req.user = { userId: user.id, role: user.role, email: user.email };
            next();
        };
