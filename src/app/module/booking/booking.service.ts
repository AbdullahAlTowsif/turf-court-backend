import status from "http-status";
import z from "zod";
import { Prisma } from "../../../generated/prisma/client";
import { BookingStatus, Role, UserStatus } from "../../../generated/prisma/enums";
import AppError from "../../errorHelpers/AppError";
import { IRequestUser } from "../../interfaces/requestUser.interface";
import { prisma } from "../../lib/prisma";
import { slotTime, todayInDhaka } from "../../utils/date";
import { getMeta } from "../../utils/pagination";
import { IOptions, paginationHelper } from "../../utils/paginationHelper";
import { BookingValidation } from "./booking.validation";
import { PaymentService } from "../payment/payment.service";

type CreatePayload = z.infer<typeof BookingValidation.create>;
type ListQuery = z.infer<typeof BookingValidation.listQuery>;
type Filters = Partial<Pick<ListQuery, "search" | "status">>;

const HOLD_MINUTES = 35; // Stripe Checkout needs at least 30
const MAX_DAYS_AHEAD = 30;
const ONE_MINUTE = 60 * 1000;
const ONE_DAY = 24 * 60 * ONE_MINUTE;

// related data returned with every booking
const bookingInclude = {
    turf: { select: { id: true, name: true, city: true, location: true, ownerId: true } },
    player: { select: { id: true, name: true, email: true } },
    payment: true,
    review: true,
} satisfies Prisma.BookingInclude;

// 1. Show every hour of a turf and whether it is available
const getBookingSlots = async (turfId: string, day: string) => {
    // Step 1: find the turf (the turf and its owner must be active)
    const turf = await prisma.turf.findFirst({
        where: {
            id: turfId,
            isDeleted: false,
            owner: { status: UserStatus.ACTIVE, isDeleted: false },
        },
    });

    if (!turf) {
        throw new AppError(status.NOT_FOUND, "Turf not found");
    }

    // Step 2: the date must be between today and 30 days from today
    const date = new Date(day);
    const today = todayInDhaka().getTime();
    const lastDay = today + MAX_DAYS_AHEAD * ONE_DAY;

    if (date.getTime() < today || date.getTime() > lastDay) {
        throw new AppError(status.BAD_REQUEST, `Pick a date within the next ${MAX_DAYS_AHEAD} days`);
    }

    // Step 3: free the slots of unpaid bookings whose hold time is over
    await prisma.booking.updateMany({
        where: { status: BookingStatus.PENDING, expiresAt: { lt: new Date() } },
        data: { status: BookingStatus.CANCELLED },
    });

    // Step 4: get the bookings of this turf on this date
    const bookings = await prisma.booking.findMany({
        where: { turfId, date, status: { not: BookingStatus.CANCELLED } },
        select: { startHour: true },
    });

    // Step 5: collect the hours that are already booked
    const bookedHours: number[] = [];
    for (const booking of bookings) {
        bookedHours.push(booking.startHour);
    }

    // Step 6: make one slot for each opening hour
    const slots = [];
    for (let hour = turf.openHour; hour < turf.closeHour; hour++) {
        const isBooked = bookedHours.includes(hour);
        const hasStarted = slotTime(date, hour) <= new Date();

        slots.push({
            startHour: hour,
            available: !isBooked && !hasStarted,
        });
    }

    return slots;
};

// 2. Hold a slot for a player until payment
const createBooking = async (playerId: string, data: CreatePayload) => {
    // Step 1: find the turf (the turf and its owner must be active)
    const turf = await prisma.turf.findFirst({
        where: {
            id: data.turfId,
            isDeleted: false,
            owner: { status: UserStatus.ACTIVE, isDeleted: false },
        },
    });

    if (!turf) {
        throw new AppError(status.NOT_FOUND, "Turf not found");
    }

    // Step 2: the date must be between today and 30 days from today
    const date = new Date(data.date);
    const today = todayInDhaka().getTime();
    const lastDay = today + MAX_DAYS_AHEAD * ONE_DAY;

    if (date.getTime() < today || date.getTime() > lastDay) {
        throw new AppError(status.BAD_REQUEST, `Pick a date within the next ${MAX_DAYS_AHEAD} days`);
    }

    // Step 3: the turf must be open at that hour
    if (data.startHour < turf.openHour || data.startHour >= turf.closeHour) {
        throw new AppError(status.BAD_REQUEST, "The turf is closed at that hour");
    }

    // Step 4: the slot must be in the future
    if (slotTime(date, data.startHour) <= new Date()) {
        throw new AppError(status.BAD_REQUEST, "That slot has already started");
    }

    // Step 5: free the slots of unpaid bookings whose hold time is over
    await prisma.booking.updateMany({
        where: { status: BookingStatus.PENDING, expiresAt: { lt: new Date() } },
        data: { status: BookingStatus.CANCELLED },
    });

    // Step 6: decide when the hold will end
    const expiresAt = new Date(Date.now() + HOLD_MINUTES * ONE_MINUTE);

    // Step 7: save the booking
    try {
        const booking = await prisma.booking.create({
            data: {
                playerId,
                turfId: turf.id,
                date,
                startHour: data.startHour,
                amount: turf.pricePerHour, // price comes from the database, not the client
                expiresAt,
            },
            include: bookingInclude,
        });

        return booking;
    } catch (error) {
        // P2002 means this slot was already taken
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
            throw new AppError(status.CONFLICT, "This slot is already booked");
        }
        throw error;
    }
};

// 3. Get a list of bookings, page by page
const getList = async (
    baseWhere: Prisma.BookingWhereInput,
    filters: Filters,
    options: IOptions,
) => {
    // Step 1: free the slots of unpaid bookings whose hold time is over
    await prisma.booking.updateMany({
        where: { status: BookingStatus.PENDING, expiresAt: { lt: new Date() } },
        data: { status: BookingStatus.CANCELLED },
    });

    // Step 2: read the page and sorting options
    const { page, limit, skip, sortBy, sortOrder } =
        paginationHelper.calculatePagination(options);

    // Step 3: build the filter
    const where: Prisma.BookingWhereInput = { ...baseWhere, status: filters.status };

    if (filters.search) {
        // search by turf name, ignoring capital/small letters
        where.AND = { turf: { name: { contains: filters.search, mode: "insensitive" } } };
    }

    // Step 4: get the bookings of this page
    const bookings = await prisma.booking.findMany({
        where,
        include: bookingInclude,
        orderBy: [{ [sortBy]: sortOrder as Prisma.SortOrder }, { id: "asc" }],
        skip,
        take: limit,
    });

    // Step 5: count all matching bookings
    const total = await prisma.booking.count({ where });

    // Step 6: return the data with page information
    return { bookings, meta: getMeta(page, limit, total) };
};

// 4. Get one booking
const getById = async (id: string, user: IRequestUser) => {
    // Step 1: free the slots of unpaid bookings whose hold time is over
    await prisma.booking.updateMany({
        where: { status: BookingStatus.PENDING, expiresAt: { lt: new Date() } },
        data: { status: BookingStatus.CANCELLED },
    });

    // Step 2: find the booking
    const booking = await prisma.booking.findUnique({
        where: { id },
        include: bookingInclude,
    });

    if (!booking) {
        throw new AppError(status.NOT_FOUND, "Booking not found");
    }

    // Step 3: only an admin, the player, or the turf owner can access it
    const isAdmin = user.role === Role.ADMIN;
    const isPlayer = booking.playerId === user.userId;
    const isTurfOwner = booking.turf.ownerId === user.userId;

    if (!isAdmin && !isPlayer && !isTurfOwner) {
        throw new AppError(status.NOT_FOUND, "Booking not found");
    }

    return booking;
};

// 5. Approve a booking (PAID -> APPROVED)
const approveBooking = async (id: string, user: IRequestUser) => {
    // Step 1: free the slots of unpaid bookings whose hold time is over
    await prisma.booking.updateMany({
        where: { status: BookingStatus.PENDING, expiresAt: { lt: new Date() } },
        data: { status: BookingStatus.CANCELLED },
    });

    // Step 2: find the booking
    const booking = await prisma.booking.findUnique({
        where: { id },
        include: bookingInclude,
    });

    if (!booking) {
        throw new AppError(status.NOT_FOUND, "Booking not found");
    }

    // Step 3: only an admin, the player, or the turf owner can access it
    const isAdmin = user.role === Role.ADMIN;
    const isPlayer = booking.playerId === user.userId;
    const isTurfOwner = booking.turf.ownerId === user.userId;

    if (!isAdmin && !isPlayer && !isTurfOwner) {
        throw new AppError(status.NOT_FOUND, "Booking not found");
    }

    // Step 4: change the status, only if the current status allows it
    const result = await prisma.booking.updateMany({
        where: { id, status: { in: [BookingStatus.PAID] } },
        data: { status: BookingStatus.APPROVED },
    });

    if (result.count === 0) {
        throw new AppError(status.CONFLICT, "This booking cannot be marked as APPROVED");
    }

    // Step 5: return the updated booking
    return prisma.booking.findUniqueOrThrow({ where: { id }, include: bookingInclude });
};

// 6. Complete a booking (APPROVED -> COMPLETED)
const completeBooking = async (id: string, user: IRequestUser) => {
    // Step 1: free the slots of unpaid bookings whose hold time is over
    await prisma.booking.updateMany({
        where: { status: BookingStatus.PENDING, expiresAt: { lt: new Date() } },
        data: { status: BookingStatus.CANCELLED },
    });

    // Step 2: find the booking
    const booking = await prisma.booking.findUnique({
        where: { id },
        include: bookingInclude,
    });

    if (!booking) {
        throw new AppError(status.NOT_FOUND, "Booking not found");
    }

    // Step 3: only an admin, the player, or the turf owner can access it
    const isAdmin = user.role === Role.ADMIN;
    const isPlayer = booking.playerId === user.userId;
    const isTurfOwner = booking.turf.ownerId === user.userId;

    if (!isAdmin && !isPlayer && !isTurfOwner) {
        throw new AppError(status.NOT_FOUND, "Booking not found");
    }

    // Step 4: the one-hour slot must be over
    if (slotTime(booking.date, booking.startHour + 1) > new Date()) {
        throw new AppError(status.BAD_REQUEST, "The slot has not ended yet");
    }

    // Step 5: change the status, only if the current status allows it
    const result = await prisma.booking.updateMany({
        where: { id, status: { in: [BookingStatus.APPROVED] } },
        data: { status: BookingStatus.COMPLETED },
    });

    if (result.count === 0) {
        throw new AppError(status.CONFLICT, "This booking cannot be marked as COMPLETED");
    }

    // Step 6: return the updated booking
    return prisma.booking.findUniqueOrThrow({ where: { id }, include: bookingInclude });
};

// 7. Cancel a booking and refund the payment
const cancelBooking = async (id: string, user: IRequestUser) => {
    // Step 1: free the slots of unpaid bookings whose hold time is over
    await prisma.booking.updateMany({
        where: { status: BookingStatus.PENDING, expiresAt: { lt: new Date() } },
        data: { status: BookingStatus.CANCELLED },
    });

    // Step 2: find the booking
    const booking = await prisma.booking.findUnique({
        where: { id },
        include: bookingInclude,
    });

    if (!booking) {
        throw new AppError(status.NOT_FOUND, "Booking not found");
    }

    // Step 3: only an admin, the player, or the turf owner can access it
    const isAdmin = user.role === Role.ADMIN;
    const isPlayer = booking.playerId === user.userId;
    const isTurfOwner = booking.turf.ownerId === user.userId;

    if (!isAdmin && !isPlayer && !isTurfOwner) {
        throw new AppError(status.NOT_FOUND, "Booking not found");
    }

    // Step 4: was it cancelled before, but the money not refunded?
    const needsRefundRetry =
        booking.status === BookingStatus.CANCELLED && booking.payment?.status === "PAID";

    // Step 5: if this is not a retry, cancel the booking first
    if (!needsRefundRetry) {
        let allowedStatuses: BookingStatus[] = [BookingStatus.PENDING, BookingStatus.PAID];

        if (user.role === Role.OWNER) {
            allowedStatuses = [BookingStatus.PAID]; // an owner can only reject a paid booking
        }

        const result = await prisma.booking.updateMany({
            where: { id, status: { in: allowedStatuses } },
            data: { status: BookingStatus.CANCELLED },
        });

        if (result.count === 0) {
            throw new AppError(status.CONFLICT, "This booking cannot be marked as CANCELLED");
        }
    }

    // Step 6: refund the money
    await PaymentService.refundBooking(id);

    // Step 7: return the updated booking
    return prisma.booking.findUniqueOrThrow({ where: { id }, include: bookingInclude });
};

export const BookingService = {
    getBookingSlots,
    createBooking,
    getList,
    getById,
    approveBooking,
    completeBooking,
    cancelBooking,
};
