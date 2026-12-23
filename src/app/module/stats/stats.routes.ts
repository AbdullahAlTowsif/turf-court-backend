import { Router } from "express";
import { Role } from "../../../generated/prisma/enums";
import { StatsController } from "./stats.controller";
import { checkAuth } from "../../middlewares/checkAuth";

const router = Router();

router.get("/player", checkAuth(Role.PLAYER), StatsController.getPlayerStats);
router.get("/owner", checkAuth(Role.OWNER), StatsController.getOwnerStats);
router.get("/admin", checkAuth(Role.ADMIN), StatsController.getAdminStats);

export const StatsRoutes = router;