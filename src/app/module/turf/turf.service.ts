import status from "http-status";
import z from "zod";
import { Prisma } from "../../../generated/prisma/client";
import { BookingStatus, Role, UserStatus } from "../../../generated/prisma/enums";
import AppError from "../../errorHelpers/AppError";
import { IRequestUser } from "../../interfaces/requestUser.interface";
import { prisma } from "../../lib/prisma";
import { todayInDhaka } from "../../utils/date";
import { getMeta } from "../../utils/pagination";
import { IOptions, paginationHelper } from "../../utils/paginationHelper";
import { TurfValidation } from "./turf.validation";

type CreatePayload = z.infer<typeof TurfValidation.create>;
type UpdatePayload = z.infer<typeof TurfValidation.update>;
type ListQuery = z.infer<typeof TurfValidation.listQuery>;
type Filters = Partial<
    Pick<ListQuery, "search" | "city" | "sportType" | "minPrice" | "maxPrice">
>;

const findTurfs = async (baseWhere: Prisma.TurfWhereInput, filters: Filters, options: IOptions) => {
    const { page, limit, skip, sortBy, sortOrder } = paginationHelper.calculatePagination(options);
    const { search, city, sportType, minPrice, maxPrice } = filters;

    const where: Prisma.TurfWhereInput = {
        ...baseWhere,
        isDeleted: false,
        sportType,
        city: city ? { equals: city, mode: "insensitive" } : undefined,
        pricePerHour: { gte: minPrice, lte: maxPrice },
        ...(search
            ? {
                OR: [
                    { name: { contains: search, mode: "insensitive" } },
                    { location: { contains: search, mode: "insensitive" } },
                    { city: { contains: search, mode: "insensitive" } },
                ],
            }
            : {}),
    };

    // const [turfs, total] = await prisma.$transaction([
    //     prisma.turf.findMany({
    //         where,
    //         // id breaks ties, so pages don't overlap
    //         orderBy: [{ [sortBy]: sortOrder as Prisma.SortOrder }, { id: "asc" }],
    //         skip,
    //         take: limit,
    //     }),
    //     prisma.turf.count({ where }),
    // ]);
    const [turfs, total] = await Promise.all([
        prisma.turf.findMany({
            where,
            // id breaks ties, so pages don't overlap
            orderBy: [{ [sortBy]: sortOrder as Prisma.SortOrder }, { id: "asc" }],
            skip,
            take: limit,
        }),
        prisma.turf.count({ where }),
    ]);

    return { turfs, meta: getMeta(page, limit, total) };
};

const activeOwner: Prisma.UserWhereInput = {
    status: UserStatus.ACTIVE,
    isDeleted: false,
};

const getAllTurfs = (filters: Filters, options: IOptions) =>
    findTurfs({ owner: activeOwner }, filters, options);

const getMine = (ownerId: string, filters: Filters, options: IOptions) =>
    findTurfs({ ownerId }, filters, options);

const getById = async (id: string) => {
    const turf = await prisma.turf.findFirst({
        where: { id, isDeleted: false, owner: activeOwner },
        include: { owner: { select: { id: true, name: true } } },
    });

    if (!turf) {
        throw new AppError(status.NOT_FOUND, "Turf not found");
    }

    const rating = await prisma.review.aggregate({
        where: { turfId: id },
        _avg: { rating: true },
        _count: true,
    });

    return { ...turf, averageRating: rating._avg.rating, reviewCount: rating._count };
};

const createTurf = (ownerId: string, data: CreatePayload) =>
    prisma.turf.create({ data: { ...data, ownerId } });

const findExisting = async (id: string) => {
    const turf = await prisma.turf.findFirst({ where: { id, isDeleted: false } });
    if (!turf) {
        throw new AppError(status.NOT_FOUND, "Turf not found");
    }
    return turf;
};

const updateTurf = async (id: string, userId: string, data: UpdatePayload) => {
    const turf = await findExisting(id);

    if (turf.ownerId !== userId) {
        throw new AppError(status.FORBIDDEN, "You can only edit your own turf");
    }

    if ((data.openHour ?? turf.openHour) >= (data.closeHour ?? turf.closeHour)) {
        throw new AppError(status.BAD_REQUEST, "Closing hour must be after opening hour");
    }

    return prisma.turf.update({ where: { id }, data });
};

const removeTurf = async (id: string, user: IRequestUser) => {
    const turf = await findExisting(id);

    if (user.role !== Role.ADMIN && turf.ownerId !== user.userId) {
        throw new AppError(status.FORBIDDEN, "You can only delete your own turf");
    }

    const activeBookings = await prisma.booking.count({
        where: {
            turfId: id,
            OR: [
                {
                    status: { in: [BookingStatus.PAID, BookingStatus.APPROVED] },
                    date: { gte: todayInDhaka() },
                },
                { status: BookingStatus.PENDING, expiresAt: { gt: new Date() } },
            ],
        },
    });

    if (activeBookings > 0) {
        throw new AppError(status.CONFLICT, "This turf has upcoming bookings");
    }

    await prisma.turf.update({ where: { id }, data: { isDeleted: true } });
};

export const TurfService = { getAllTurfs, getMine, getById, createTurf, updateTurf, removeTurf };