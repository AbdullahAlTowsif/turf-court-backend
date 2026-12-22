import { Router } from "express";
import { Role } from "../../../generated/prisma/enums";
import { TurfController } from "./turf.controller";
import { TurfValidation } from "./turf.validation";
import { checkAuth } from "../../middlewares/checkAuth";
import { validateRequest } from "../../middlewares/validateRequest";

const router = Router();

router.get("/", TurfController.getAllTurfs);
router.get("/my", checkAuth(Role.OWNER), TurfController.getMine); // must be above /:id
router.get("/:id", TurfController.getById);
router.post("/", checkAuth(Role.OWNER), validateRequest(TurfValidation.create), TurfController.createTurf);
router.patch("/:id", checkAuth(Role.OWNER), validateRequest(TurfValidation.update), TurfController.updateTurf);
router.delete("/:id", checkAuth(Role.OWNER, Role.ADMIN), TurfController.removeTurf);

export const TurfRoutes = router;
