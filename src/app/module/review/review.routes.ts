import { Router } from "express";
import { Role } from "../../../generated/prisma/enums";
import { ReviewController } from "./review.controller";
import { ReviewValidation } from "./review.validation";
import { checkAuth } from "../../middlewares/checkAuth";
import { validateRequest } from "../../middlewares/validateRequest";

const router = Router();

router.get("/", ReviewController.getByTurf);
router.get("/my", checkAuth(Role.PLAYER), ReviewController.getMine);
router.post("/", checkAuth(Role.PLAYER), validateRequest(ReviewValidation.create), ReviewController.create);
router.patch("/:id", checkAuth(Role.PLAYER), validateRequest(ReviewValidation.update), ReviewController.update);
router.delete("/:id", checkAuth(Role.PLAYER, Role.ADMIN), ReviewController.remove);

export const ReviewRoutes = router;
