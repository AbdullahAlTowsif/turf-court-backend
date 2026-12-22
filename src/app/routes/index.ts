import { Router } from "express";
import { AuthRoutes } from "../module/auth/auth.routes";
import { UserRoutes } from "../module/user/user.routes";
import { TurfRoutes } from "../module/turf/turf.routes";

const router = Router();

router.use("/auth", AuthRoutes);
router.use("/users", UserRoutes);
router.use("/turfs", TurfRoutes);

export const indexRoutes = router;