import { BookingStatus, PaymentStatus } from "../../../generated/prisma/enums";
import { prisma } from "../../lib/prisma";
import { todayInDhaka } from "../../utils/date";

const getPlayerStats = async (playerId: string) => {
    const totalBookings = await prisma.booking.count({
        where: { playerId: playerId },
    });

    const upcomingBookings = await prisma.booking.count({
        where: {
            playerId: playerId,
            status: { in: [BookingStatus.PAID, BookingStatus.APPROVED] },
            date: { gte: todayInDhaka() },
        },
    });

    const spent = await prisma.payment.aggregate({
        where: { status: PaymentStatus.PAID, booking: { playerId: playerId } },
        _sum: { amount: true },
    });

    const bookingsByStatus = await prisma.booking.groupBy({
        by: ["status"],
        where: { playerId: playerId },
        _count: { _all: true },
    });

    return {
        totalBookings,
        upcomingBookings,
        totalSpent: spent._sum.amount ?? 0,
        bookingsByStatus: bookingsByStatus.map((item) => ({
            status: item.status,
            count: item._count._all,
        })),
    };
};

const getOwnerStats = async (ownerId: string) => {
    const totalTurfs = await prisma.turf.count({
        where: { ownerId: ownerId, isDeleted: false },
    });

    const totalBookings = await prisma.booking.count({
        where: { turf: { ownerId: ownerId } },
    });

    const waitingForApproval = await prisma.booking.count({
        where: { turf: { ownerId: ownerId }, status: BookingStatus.PAID },
    });

    const earned = await prisma.payment.aggregate({
        where: {
            status: PaymentStatus.PAID,
            booking: { turf: { ownerId: ownerId } },
        },
        _sum: { amount: true },
    });

    const bookingsByStatus = await prisma.booking.groupBy({
        by: ["status"],
        where: { turf: { ownerId: ownerId } },
        _count: { _all: true },
    });

    return {
        totalTurfs,
        totalBookings,
        waitingForApproval,
        totalEarnings: earned._sum.amount ?? 0,
        bookingsByStatus: bookingsByStatus.map((item) => ({
            status: item.status,
            count: item._count._all,
        })),
    };
};

const getAdminStats = async () => {
    const totalUsers = await prisma.user.count({ where: { isDeleted: false } });
    const totalTurfs = await prisma.turf.count({ where: { isDeleted: false } });
    const totalBookings = await prisma.booking.count();

    const revenue = await prisma.payment.aggregate({
        where: { status: PaymentStatus.PAID },
        _sum: { amount: true },
    });

    const usersByRole = await prisma.user.groupBy({
        by: ["role"],
        where: { isDeleted: false },
        _count: { _all: true },
    });

    const bookingsByStatus = await prisma.booking.groupBy({
        by: ["status"],
        _count: { _all: true },
    });

    return {
        totalUsers,
        totalTurfs,
        totalBookings,
        totalRevenue: revenue._sum.amount ?? 0,
        usersByRole: usersByRole.map((item) => ({
            role: item.role,
            count: item._count._all,
        })),
        bookingsByStatus: bookingsByStatus.map((item) => ({
            status: item.status,
            count: item._count._all,
        })),
    };
};

export const StatsService = { getPlayerStats, getOwnerStats, getAdminStats };
