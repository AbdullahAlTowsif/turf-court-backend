import { Router } from "express";
import { AuthController } from "./auth.controller";
import { AuthValidation } from "./auth.validation";
import { validateRequest } from "../../middlewares/validateRequest";
import { checkAuth } from "../../middlewares/checkAuth";

const router = Router();

router.post("/register", validateRequest(AuthValidation.register), AuthController.register);
router.post("/login", validateRequest(AuthValidation.login), AuthController.login);
router.get("/me", checkAuth(), AuthController.getMe);
router.post("/refresh-token", AuthController.refresh);
router.post("/logout", AuthController.logout);
router.get("/login/google", AuthController.googleLogin);
router.get("/google/success", AuthController.googleSuccess);

export const AuthRoutes = router;
