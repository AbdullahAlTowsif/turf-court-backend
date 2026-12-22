import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/catchAsync";
import { sendResponse } from "../../shared/sendResponse";
import { paginationFields } from "../../utils/pagination";
import pick from "../../utils/pick";
import { TurfService } from "./turf.service";
import { TurfValidation } from "./turf.validation";

const parseListQuery = (req: Request) => {
    const query = TurfValidation.listQuery.parse(req.query);
    return {
        filters: pick(query, ["search", "city", "sportType", "minPrice", "maxPrice"]),
        options: pick(query, paginationFields),
    };
};

const getAllTurfs = catchAsync(async (req: Request, res: Response) => {
    const { filters, options } = parseListQuery(req);
    const { turfs, meta } = await TurfService.getAllTurfs(filters, options);
    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Turfs fetched successfully",
        data: turfs,
        meta,
    });
});

const getMine = catchAsync(async (req: Request, res: Response) => {
    const { filters, options } = parseListQuery(req);
    const { turfs, meta } = await TurfService.getMine(req.user!.userId, filters, options);
    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Your turfs fetched successfully",
        data: turfs,
        meta,
    });
});

const getById = catchAsync(async (req: Request, res: Response) => {
    const turf = await TurfService.getById(String(req.params.id));
    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Turf fetched successfully",
        data: turf,
    });
});

const createTurf = catchAsync(async (req: Request, res: Response) => {
    const turf = await TurfService.createTurf(req.user!.userId, req.body);
    sendResponse(res, {
        httpStatusCode: status.CREATED,
        success: true,
        message: "Turf created successfully",
        data: turf,
    });
});

const updateTurf = catchAsync(async (req: Request, res: Response) => {
    const turf = await TurfService.updateTurf(String(req.params.id), req.user!.userId, req.body);
    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Turf updated successfully",
        data: turf,
    });
});

const removeTurf = catchAsync(async (req: Request, res: Response) => {
    await TurfService.removeTurf(String(req.params.id), req.user!);
    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Turf deleted successfully",
    });
});

export const TurfController = { getAllTurfs, getMine, getById, createTurf, updateTurf, removeTurf };
