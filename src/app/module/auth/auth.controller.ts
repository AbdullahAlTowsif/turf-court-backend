import { fromNodeHeaders } from "better-auth/node";
import { Request, Response } from "express";
import status from "http-status";
import { envVars } from "../../config/env";
import { auth } from "../../lib/auth";
import { catchAsync } from "../../shared/catchAsync";
import { sendResponse } from "../../shared/sendResponse";
import { tokenUtils } from "../../utils/token";
import { AuthService } from "./auth.service";

const safePath = (value: unknown) =>
    typeof value === "string" &&
        value.startsWith("/") &&
        !value.startsWith("//") &&
        !value.includes("\\")
        ? value
        : "/dashboard";

const register = catchAsync(async (req: Request, res: Response) => {
    const { user, ...tokens } = await AuthService.register(req.body);
    tokenUtils.setAuthCookies(res, tokens);
    sendResponse(res, {
        httpStatusCode: status.CREATED,
        success: true,
        message: "Registered successfully",
        data: user,
    });
});

const login = catchAsync(async (req: Request, res: Response) => {
    const { user, ...tokens } = await AuthService.login(req.body);
    tokenUtils.setAuthCookies(res, tokens);
    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Logged in successfully",
        data: user,
    });
});

const getMe = catchAsync(async (req: Request, res: Response) => {
    const user = await AuthService.getMe(req.user!.userId);
    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Profile fetched successfully",
        data: user,
    });
});

const refresh = catchAsync(async (req: Request, res: Response) => {
    const tokens = await AuthService.refresh(
        req.cookies.refreshToken,
        req.cookies["better-auth.session_token"],
    );
    tokenUtils.setAuthCookies(res, tokens);
    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Token refreshed",
    });
});

const logout = catchAsync(async (req: Request, res: Response) => {
    await AuthService.logout(req.cookies["better-auth.session_token"]);
    tokenUtils.clearAuthCookies(res);
    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Logged out successfully",
    });
});

const googleLogin = catchAsync(async (req: Request, res: Response) => {
    const redirect = encodeURIComponent(safePath(req.query.redirect));

    const { headers, response } = await auth.api.signInSocial({
        body: {
            provider: "google",
            callbackURL: `${envVars.BETTER_AUTH_URL}/api/v1/auth/google/success?redirect=${redirect}`,
            errorCallbackURL: `${envVars.FRONTEND_URL}/login`,
            disableRedirect: true,
        },
        returnHeaders: true,
    });

    // pass Better Auth's OAuth state cookie on to the browser
    headers.getSetCookie().forEach((cookie) => res.append("Set-Cookie", cookie));
    res.redirect(response.url!);
});

const googleSuccess = catchAsync(async (req: Request, res: Response) => {
    const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
    });

    if (!session) {
        return res.redirect(`${envVars.FRONTEND_URL}/login?error=oauth_failed`);
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { user, ...tokens } = await AuthService.googleSuccess(
        session.user.id,
        session.session.token,
    );
    tokenUtils.setAuthCookies(res, tokens);
    res.redirect(`${envVars.FRONTEND_URL}${safePath(req.query.redirect)}`);
});

export const AuthController = {
    register,
    login,
    getMe,
    refresh,
    logout,
    googleLogin,
    googleSuccess,
};
