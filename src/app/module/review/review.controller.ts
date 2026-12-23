import { Request, Response } from "express";
import status from "http-status";
import { catchAsync } from "../../shared/catchAsync";
import { sendResponse } from "../../shared/sendResponse";
import { paginationFields } from "../../utils/pagination";
import pick from "../../utils/pick";
import { ReviewService } from "./review.service";
import { ReviewValidation } from "./review.validation";

const create = catchAsync(async (req: Request, res: Response) => {
    const review = await ReviewService.create(req.user!.userId, req.body);

    sendResponse(res, {
        httpStatusCode: status.CREATED,
        success: true,
        message: "Review added successfully",
        data: review,
    });
});

const getByTurf = catchAsync(async (req: Request, res: Response) => {
    const query = ReviewValidation.listQuery.parse(req.query);
    const options = pick(query, paginationFields);

    const result = await ReviewService.getByTurf(query.turfId, options);

    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Reviews fetched successfully",
        data: result.reviews,
        meta: result.meta,
    });
});

const getMine = catchAsync(async (req: Request, res: Response) => {
    const reviews = await ReviewService.getMine(req.user!.userId);

    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Your reviews fetched successfully",
        data: reviews,
    });
});

const update = catchAsync(async (req: Request, res: Response) => {
    const reviewId = String(req.params.id);

    const review = await ReviewService.update(reviewId, req.user!.userId, req.body);

    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Review updated successfully",
        data: review,
    });
});

const remove = catchAsync(async (req: Request, res: Response) => {
    const reviewId = String(req.params.id);

    await ReviewService.remove(reviewId, req.user!);

    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Review deleted successfully",
    });
});

export const ReviewController = { create, getByTurf, getMine, update, remove };
