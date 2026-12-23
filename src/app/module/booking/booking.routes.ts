import { Router } from "express";
import { Role } from "../../../generated/prisma/enums";
import { BookingController } from "./booking.controller";
import { BookingValidation } from "./booking.validation";
import { checkAuth } from "../../middlewares/checkAuth";
import { validateRequest } from "../../middlewares/validateRequest";

const router = Router();

router.get("/slots", BookingController.getBookingSlots);
router.get("/my", checkAuth(Role.PLAYER), BookingController.getMine);
router.get("/owner", checkAuth(Role.OWNER), BookingController.getForOwner);
router.get("/", checkAuth(Role.ADMIN), BookingController.getAllBookings);
router.get("/:id", checkAuth(), BookingController.getById);
router.post("/", checkAuth(Role.PLAYER), validateRequest(BookingValidation.create), BookingController.createBooking);
router.patch("/:id/approve", checkAuth(Role.OWNER), BookingController.approveBooking);
router.patch("/:id/complete", checkAuth(Role.OWNER), BookingController.completeBooking);
router.patch("/:id/cancel", checkAuth(Role.PLAYER, Role.OWNER), BookingController.cancelBooking);

export const BookingRoutes = router;
