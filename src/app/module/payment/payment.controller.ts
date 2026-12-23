import { Request, Response } from "express";
import status from "http-status";
import { envVars } from "../../config/env";
import AppError from "../../errorHelpers/AppError";
import { stripe } from "../../lib/stripe";
import { catchAsync } from "../../shared/catchAsync";
import { sendResponse } from "../../shared/sendResponse";
import { paginationFields } from "../../utils/pagination";
import pick from "../../utils/pick";
import { PaymentService } from "./payment.service";
import { PaymentValidation } from "./payment.validation";

const createCheckout = catchAsync(async (req: Request, res: Response) => {
    const result = await PaymentService.createCheckout(
        req.body.bookingId,
        req.user!.userId,
    );

    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Checkout created successfully",
        data: result,
    });
});

const webhook = catchAsync(async (req: Request, res: Response) => {
    const signature = req.headers["stripe-signature"] as string;
    let event;

    try {
        event = stripe.webhooks.constructEvent(
            req.body,
            signature,
            envVars.STRIPE_WEBHOOK_SECRET,
        );
    } catch {
        throw new AppError(status.BAD_REQUEST, "Invalid Stripe signature");
    }

    if (event.type === "checkout.session.completed") {
        const session = event.data.object;
        const bookingId = session.metadata?.bookingId;

        if (bookingId && session.payment_status === "paid") {
            await PaymentService.confirmPayment(
                bookingId,
                session.id,
                String(session.payment_intent),
            );
        }
    }

    res.status(status.OK).json({ received: true });
});

const getAll = catchAsync(async (req: Request, res: Response) => {
    const query = PaymentValidation.listQuery.parse(req.query);
    const filters = pick(query, ["status"]);
    const options = pick(query, paginationFields);

    const result = await PaymentService.getAll(filters, options);

    sendResponse(res, {
        httpStatusCode: status.OK,
        success: true,
        message: "Payments fetched successfully",
        data: result.payments,
        meta: result.meta,
    });
});

export const PaymentController = { createCheckout, webhook, getAll };
