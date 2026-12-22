import { Router } from "express";
import { Role } from "../../../generated/prisma/enums";
import { UserController } from "./user.controller";
import { UserValidation } from "./user.validation";
import { checkAuth } from "../../middlewares/checkAuth";
import { validateRequest } from "../../middlewares/validateRequest";

const router = Router();

router.use(checkAuth(Role.ADMIN));

router.get("/", UserController.getUsers);
router.patch("/:id/role", validateRequest(UserValidation.changeRole), UserController.updateUser);
router.patch("/:id/status", validateRequest(UserValidation.changeStatus), UserController.updateUser);

export const UserRoutes = router;