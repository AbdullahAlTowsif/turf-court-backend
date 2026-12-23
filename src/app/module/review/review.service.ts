import status from "http-status";
import z from "zod";
import { Prisma } from "../../../generated/prisma/client";
import { BookingStatus, Role } from "../../../generated/prisma/enums";
import AppError from "../../errorHelpers/AppError";
import { IRequestUser } from "../../interfaces/requestUser.interface";
import { prisma } from "../../lib/prisma";
import { getMeta } from "../../utils/pagination";
import { IOptions, paginationHelper } from "../../utils/paginationHelper";
import { ReviewValidation } from "./review.validation";

type CreatePayload = z.infer<typeof ReviewValidation.create>;
type UpdatePayload = z.infer<typeof ReviewValidation.update>;

const create = async (playerId: string, data: CreatePayload) => {
    const booking = await prisma.booking.findFirst({
        where: { id: data.bookingId, playerId: playerId },
        include: { review: true },
    });

    if (!booking) {
        throw new AppError(status.NOT_FOUND, "Booking not found");
    }

    if (booking.status !== BookingStatus.COMPLETED) {
        throw new AppError(status.BAD_REQUEST, "You can review only after playing");
    }

    if (booking.review) {
        throw new AppError(status.CONFLICT, "You already reviewed this booking");
    }

    const review = await prisma.review.create({
        data: {
            bookingId: booking.id,
            playerId: playerId,
            turfId: booking.turfId,
            rating: data.rating,
            comment: data.comment,
        },
    });

    return review;
};

const getByTurf = async (turfId: string, options: IOptions) => {
    const { page, limit, skip, sortBy, sortOrder } =
        paginationHelper.calculatePagination(options);

    const reviews = await prisma.review.findMany({
        where: { turfId: turfId },
        include: { player: { select: { name: true, image: true } } },
        orderBy: { [sortBy]: sortOrder as Prisma.SortOrder },
        skip: skip,
        take: limit,
    });

    const total = await prisma.review.count({ where: { turfId: turfId } });

    return { reviews: reviews, meta: getMeta(page, limit, total) };
};

const getMine = async (playerId: string) => {
    const reviews = await prisma.review.findMany({
        where: { playerId: playerId },
        include: { turf: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
    });

    return reviews;
};

const update = async (id: string, playerId: string, data: UpdatePayload) => {
    const review = await prisma.review.findUnique({ where: { id: id } });

    if (!review) {
        throw new AppError(status.NOT_FOUND, "Review not found");
    }

    if (review.playerId !== playerId) {
        throw new AppError(status.FORBIDDEN, "You can only edit your own review");
    }

    const updated = await prisma.review.update({
        where: { id: id },
        data: data,
    });

    return updated;
};

const remove = async (id: string, user: IRequestUser) => {
    const review = await prisma.review.findUnique({ where: { id: id } });

    if (!review) {
        throw new AppError(status.NOT_FOUND, "Review not found");
    }

    if (user.role !== Role.ADMIN && review.playerId !== user.userId) {
        throw new AppError(status.FORBIDDEN, "You can only delete your own review");
    }

    await prisma.review.delete({ where: { id: id } });
};

export const ReviewService = { create, getByTurf, getMine, update, remove };
