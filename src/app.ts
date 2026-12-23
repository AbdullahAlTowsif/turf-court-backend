import cors from "cors";
import express, { Request, Response } from "express";
import { envVars } from "./app/config/env";
import { indexRoutes } from "./app/routes";
import { notFound } from "./app/middlewares/notFound";
import { globalErrorHandler } from "./app/middlewares/globalErrorHandler";
import { toNodeHandler } from "better-auth/node";
import cookieParser from "cookie-parser";
import { auth } from "./app/lib/auth";
import { PaymentController } from "./app/module/payment/payment.controller";

const app = express();

app.use(cors({ origin: envVars.FRONTEND_URL, credentials: true }));
app.get("/api/auth/callback/google", toNodeHandler(auth));
app.use(cookieParser());

app.post("/webhook", express.raw({ type: "application/json" }), PaymentController.webhook);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/v1", indexRoutes);

// Basic route
app.get('/', (req: Request, res: Response) => {
    res.send('Turf Court Server is running!');
});

app.use(notFound);
app.use(globalErrorHandler);

export default app;
