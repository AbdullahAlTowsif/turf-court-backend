import { Router } from "express";
import { AuthRoutes } from "../module/auth/auth.routes";
import { UserRoutes } from "../module/user/user.routes";
import { TurfRoutes } from "../module/turf/turf.routes";
import { BookingRoutes } from "../module/booking/booking.routes";

const router = Router();

router.use("/auth", AuthRoutes);
router.use("/users", UserRoutes);
router.use("/turfs", TurfRoutes);
router.use("/bookings", BookingRoutes);

export const indexRoutes = router;