import { Router } from "express";
import { AuthRoutes } from "../module/auth/auth.routes";
import { UserRoutes } from "../module/user/user.routes";

const router = Router();

router.use("/auth", AuthRoutes);
router.use("/users", UserRoutes);

export const indexRoutes = router;