import status from "http-status";
import { Prisma } from "../../../generated/prisma/client";
import { BookingStatus, PaymentStatus } from "../../../generated/prisma/enums";
import { envVars } from "../../config/env";
import AppError from "../../errorHelpers/AppError";
import { prisma } from "../../lib/prisma";
import { stripe } from "../../lib/stripe";
import { getMeta } from "../../utils/pagination";
import { IOptions, paginationHelper } from "../../utils/paginationHelper";

// 1. Start a Stripe payment page for a booking
// It returns a URL, and the frontend sends the player there.
const createCheckout = async (bookingId: string, playerId: string) => {
    // Step 1: find the booking. playerId makes sure players can pay only for their own booking
    const booking = await prisma.booking.findFirst({
        where: { id: bookingId, playerId: playerId },
        include: { turf: true, payment: true },
    });

    // Step 2: stop if there is no such booking
    if (!booking) {
        throw new AppError(status.NOT_FOUND, "Booking not found");
    }

    // Step 3: you can pay only if the booking is still PENDING and the hold time is not over
    if (
        booking.status !== BookingStatus.PENDING ||
        !booking.expiresAt ||
        booking.expiresAt < new Date()
    ) {
        throw new AppError(status.CONFLICT, "This booking cannot be paid");
    }

    // if a checkout was already started, send the player back to it
    // Step 4: was a payment page already created for this booking?
    // If it is still open, reuse it, so we do not create a second one
    if (booking.payment?.stripeSessionId) {
        const oldSession = await stripe.checkout.sessions.retrieve(
            booking.payment.stripeSessionId,
        );

        if (oldSession.status === "open") {
            return { url: oldSession.url };
        }

        throw new AppError(status.CONFLICT, "Checkout expired. Please book again");
    }

    // Step 5: create a new payment page on Stripe
    const now = Date.now();

    const session = await stripe.checkout.sessions.create({
        mode: "payment",
        allowed_payment_method_types: ['card'],
        line_items: [
            {
                quantity: 1,
                price_data: {
                    currency: "bdt",
                    unit_amount: booking.amount * 100, // Stripe counts in poisha
                    product_data: { name: `${booking.turf.name} (1 hour)` },
                },
            },
        ],
        // metadata comes back in the webhook, so we know which booking was paid
        metadata: { bookingId: booking.id },
        expires_at: Math.floor(now / 1000) + 31 * 60, // Stripe minimum is 30 minutes
        success_url: `${envVars.FRONTEND_URL}/payment/success?bookingId=${booking.id}`,
        cancel_url: `${envVars.FRONTEND_URL}/payment/cancel?bookingId=${booking.id}`,
    });

    // hold the slot a little longer than the checkout page stays open
    // Step 6: extend the hold to 35 minutes from now
    await prisma.booking.update({
        where: { id: booking.id },
        data: { expiresAt: new Date(now + 35 * 60 * 1000) },
    });

    // Step 7: save the payment. upsert = create it, or update it if it already exists
    // Its status is not PAID yet, because the player has not paid
    await prisma.payment.upsert({
        where: { bookingId: booking.id },
        create: {
            bookingId: booking.id,
            amount: booking.amount,
            stripeSessionId: session.id,
        },
        update: { stripeSessionId: session.id },
    });

    // Step 8: send the payment page URL back
    return { url: session.url };
};

// called only by the verified webhook
// 2. Runs after Stripe tells us the money was received
const confirmPayment = async (
    bookingId: string,
    sessionId: string,
    paymentIntentId: string,
) => {
    // A transaction means: all database changes succeed, or none of them do
    const needsRefund = await prisma.$transaction(async (tx) => {
        // Step 1: change the booking from PENDING to PAID
        const result = await tx.booking.updateMany({
            where: { id: bookingId, status: BookingStatus.PENDING },
            data: { status: BookingStatus.PAID, expiresAt: null },
        });

        // Step 2: if it worked, mark the payment as PAID too. No refund needed
        if (result.count === 1) {
            await tx.payment.update({
                where: { bookingId: bookingId },
                data: {
                    status: PaymentStatus.PAID,
                    stripeSessionId: sessionId,
                    stripePaymentIntentId: paymentIntentId,
                    paidAt: new Date(),
                },
            });
            return false;
        }

        // Step 3: the booking was not PENDING, so find out why
        const payment = await tx.payment.findUnique({
            where: { bookingId: bookingId },
        });

        // Stripe sent the same event again
        if (payment?.stripePaymentIntentId === paymentIntentId) {
            return false;
        }

        // paid for a cancelled or already paid booking
        return true;
    });

    // Step 4: we took money for a booking we cannot give, so return it
    // idempotencyKey stops Stripe from refunding the same payment twice
    if (needsRefund) {
        await stripe.refunds.create(
            { payment_intent: paymentIntentId },
            { idempotencyKey: `refund-${paymentIntentId}` },
        );

        // Step 5: record the refund, only if the payment row is still UNPAID
        await prisma.payment.updateMany({
            where: { bookingId: bookingId, status: PaymentStatus.UNPAID },
            data: {
                status: PaymentStatus.REFUNDED,
                stripePaymentIntentId: paymentIntentId,
                refundedAt: new Date(),
            },
        });
    }
};

// used when a paid booking is cancelled
// 3. Give the money back for a booking
const refundBooking = async (bookingId: string) => {
    // Step 1: find the payment of this booking
    const payment = await prisma.payment.findUnique({
        where: { bookingId: bookingId },
    });

    // Step 2: nothing to refund if there is no payment, or it is not PAID
    if (
        !payment ||
        payment.status !== PaymentStatus.PAID ||
        !payment.stripePaymentIntentId
    ) {
        return;
    }

    // Step 3: ask Stripe to refund (safe to call again because of idempotencyKey)
    await stripe.refunds.create(
        { payment_intent: payment.stripePaymentIntentId },
        { idempotencyKey: `refund-${payment.stripePaymentIntentId}` },
    );

    // Step 4: mark the payment as REFUNDED in our database
    await prisma.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.REFUNDED, refundedAt: new Date() },
    });
};

// 4. Get a list of all payments, page by page
const getAll = async (
    filters: { status?: PaymentStatus },
    options: IOptions,
) => {
    // Step 1: read the page and sorting options
    const { page, limit, skip, sortBy, sortOrder } =
        paginationHelper.calculatePagination(options);

    // Step 2: filter by status. If status is undefined, Prisma ignores the filter
    const where: Prisma.PaymentWhereInput = {
        status: filters.status,
    };

    // Step 3: get the payments with turf name and player details
    const payments = await prisma.payment.findMany({
        where: where,
        include: {
            booking: {
                include: {
                    turf: { select: { name: true } },
                    player: { select: { name: true, email: true } },
                },
            },
        },
        orderBy: { [sortBy]: sortOrder as Prisma.SortOrder },
        skip: skip,
        take: limit,
    });

    // Step 4: count all matching payments
    const total = await prisma.payment.count({ where: where });

    // Step 5: return the data with page information
    return { payments: payments, meta: getMeta(page, limit, total) };
};

export const PaymentService = {
    createCheckout,
    confirmPayment,
    refundBooking,
    getAll,
};
