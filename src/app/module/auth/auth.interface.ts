import z from "zod";
import { AuthValidation } from "./auth.validation";

export type IRegisterPayload = z.infer<typeof AuthValidation.register>;
export type ILoginPayload = z.infer<typeof AuthValidation.login>;
