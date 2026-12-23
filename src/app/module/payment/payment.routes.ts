import { Router } from "express";
import { Role } from "../../../generated/prisma/enums";
import { PaymentController } from "./payment.controller";
import { PaymentValidation } from "./payment.validation";
import { checkAuth } from "../../middlewares/checkAuth";
import { validateRequest } from "../../middlewares/validateRequest";

const router = Router();

router.post(
    "/checkout",
    checkAuth(Role.PLAYER),
    validateRequest(PaymentValidation.checkout),
    PaymentController.createCheckout,
);
router.get("/", checkAuth(Role.ADMIN), PaymentController.getAll);

export const PaymentRoutes = router;
