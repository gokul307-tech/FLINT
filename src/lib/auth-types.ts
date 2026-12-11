import type { AuthInputError } from "./auth-validation";

export type AuthActionState = {
  status: "idle" | "error" | "success";
  message: string;
  fieldError?: AuthInputError;
  canResendConfirmation?: boolean;
};

export const emptyAuthState: AuthActionState = { status: "idle", message: "" };
