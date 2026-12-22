import { CookieOptions, Response } from "express";
import { JwtPayload, SignOptions } from "jsonwebtoken";
import ms, { StringValue } from "ms";
import { envVars } from "../config/env";
import { CookieUtils } from "./cookie";
import { jwtUtils } from "./jwt";

export const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: envVars.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
};

const getAccessToken = (payload: JwtPayload) =>
    jwtUtils.createToken(payload, envVars.ACCESS_TOKEN_SECRET, {
        expiresIn: envVars.ACCESS_TOKEN_EXPIRES_IN,
    } as SignOptions);

const getRefreshToken = (payload: JwtPayload) =>
    jwtUtils.createToken(payload, envVars.REFRESH_TOKEN_SECRET, {
        expiresIn: envVars.REFRESH_TOKEN_EXPIRES_IN,
    } as SignOptions);

const setAuthCookies = (
    res: Response,
    tokens: { accessToken: string; refreshToken: string; sessionToken: string },
) => {
    const refreshAge = ms(envVars.REFRESH_TOKEN_EXPIRES_IN as StringValue);

    CookieUtils.setCookie(res, "accessToken", tokens.accessToken, {
        ...cookieOptions,
        maxAge: ms(envVars.ACCESS_TOKEN_EXPIRES_IN as StringValue),
    });
    CookieUtils.setCookie(res, "refreshToken", tokens.refreshToken, {
        ...cookieOptions,
        maxAge: refreshAge,
    });
    CookieUtils.setCookie(res, "better-auth.session_token", tokens.sessionToken, {
        ...cookieOptions,
        maxAge: refreshAge,
    });
};

const clearAuthCookies = (res: Response) => {
    ["accessToken", "refreshToken", "better-auth.session_token"].forEach((name) =>
        CookieUtils.clearCookie(res, name, cookieOptions),
    );
};

export const tokenUtils = {
    getAccessToken,
    getRefreshToken,
    setAuthCookies,
    clearAuthCookies,
};
