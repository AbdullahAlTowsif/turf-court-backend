import status from "http-status";
import z from "zod";
import { Prisma } from "../../../generated/prisma/client";
import AppError from "../../errorHelpers/AppError";
import { prisma } from "../../lib/prisma";
import { getMeta } from "../../utils/pagination";
import { IOptions, paginationHelper } from "../../utils/paginationHelper";
import { UserValidation } from "./user.validation";

type ListQuery = z.infer<typeof UserValidation.listQuery>;
type Filters = Partial<Pick<ListQuery, "search" | "role" | "status">>;

const getUsers = async (filters: Filters, options: IOptions) => {
    const { page, limit, skip, sortBy, sortOrder } =
        paginationHelper.calculatePagination(options);

    const { search, role, status: userStatus } = filters;

    const where: Prisma.UserWhereInput = {
        isDeleted: false,
        ...(role && { role }),
        ...(userStatus && { status: userStatus }),
        ...(search
            ? {
                OR: [
                    { name: { contains: search, mode: "insensitive" } },
                    { email: { contains: search, mode: "insensitive" } },
                ],
            }
            : {}),
    };

    const [users, total] = await prisma.$transaction([
        prisma.user.findMany({
            where,
            orderBy: { [sortBy]: sortOrder as Prisma.SortOrder },
            skip,
            take: limit,
        }),
        prisma.user.count({ where }),
    ]);

    return { users, meta: getMeta(page, limit, total) };
};

const updateUser = async (
    adminId: string,
    userId: string,
    data: Pick<Prisma.UserUpdateInput, "role" | "status">,
) => {
    if (adminId === userId) {
        throw new AppError(status.BAD_REQUEST, "You cannot change your own role or status");
    }

    const exists = await prisma.user.findFirst({
        where: { id: userId, isDeleted: false },
    });

    if (!exists) {
        throw new AppError(status.NOT_FOUND, "User not found");
    }

    // ending the sessions forces a fresh login with the new role or status
    const [user] = await prisma.$transaction([
        prisma.user.update({ where: { id: userId }, data }),
        prisma.session.deleteMany({ where: { userId } }),
    ]);

    return user;
};

export const UserService = { getUsers, updateUser };
