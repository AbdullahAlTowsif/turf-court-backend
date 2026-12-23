import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/catchAsync";
import { sendResponse } from "../../shared/sendResponse";
import { StatsService } from "./stats.service";

const getPlayerStats = catchAsync(async (req: Request, res: Response) => {
    const stats = await StatsService.getPlayerStats(req.user!.userId);

    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Player stats fetched successfully",
        data: stats,
    });
});

const getOwnerStats = catchAsync(async (req: Request, res: Response) => {
    const stats = await StatsService.getOwnerStats(req.user!.userId);

    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Owner stats fetched successfully",
        data: stats,
    });
});

const getAdminStats = catchAsync(async (req: Request, res: Response) => {
    const stats = await StatsService.getAdminStats();

    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Admin stats fetched successfully",
        data: stats,
    });
});

export const StatsController = { getPlayerStats, getOwnerStats, getAdminStats };
