import { Router } from "express";
import { AuthRoutes } from "../module/auth/auth.routes";

const router = Router();

router.use("/auth", AuthRoutes);

export const indexRoutes = router;