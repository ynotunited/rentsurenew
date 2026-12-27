import dotenv from "dotenv";

dotenv.config();

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var: ${name}`);
  return value;
}

function isLocalhostUrl(value: string) {
  return /:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i.test(value);
}

function isBlank(value: string) {
  return !value.trim();
}

function optionalBoolean(name: string, fallback: boolean) {
  const value = process.env[name];
  if (value === undefined) return fallback;
  return value.toLowerCase() === "true";
}

export const env = {
  PORT: Number(process.env.PORT ?? 4100),
  DATABASE_URL: requireEnv("DATABASE_URL"),
  JWT_ACCESS_SECRET: requireEnv("JWT_ACCESS_SECRET"),
  JWT_REFRESH_SECRET: requireEnv("JWT_REFRESH_SECRET"),
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN ?? "15m",
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN ?? "30d",
  APP_WEB_BASE_URL: process.env.APP_WEB_BASE_URL ?? "http://localhost:5173",
  APP_WEB_ALLOWED_ORIGINS: (process.env.APP_WEB_ALLOWED_ORIGINS ?? "").split(",").map((origin) => origin.trim().replace(/\/+$/, "")).filter(Boolean),
  APP_API_BASE_URL: process.env.APP_API_BASE_URL ?? "",
  RESEND_API_KEY: process.env.RESEND_API_KEY ?? "",
  RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL ?? "",
  RESEND_REPLY_TO: process.env.RESEND_REPLY_TO ?? "",
  EMAIL_VERIFICATION_EXPIRES_HOURS: Number(process.env.EMAIL_VERIFICATION_EXPIRES_HOURS ?? 24),
  CBS_MODE: (process.env.CBS_MODE ?? "mock").toLowerCase(),
  CBS_BASE_URL: process.env.CBS_BASE_URL ?? "",
  CBS_API_KEY: process.env.CBS_API_KEY ?? "",
  SEED_DEMO_DATA: (process.env.SEED_DEMO_DATA ?? "false").toLowerCase() === "true",
  S3_BUCKET_NAME: process.env.S3_BUCKET_NAME ?? "",
  S3_REGION: process.env.S3_REGION ?? "us-east-1",
  S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID ?? "",
  S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY ?? "",
  S3_SESSION_TOKEN: process.env.S3_SESSION_TOKEN ?? "",
  S3_ENDPOINT: process.env.S3_ENDPOINT ?? "",
  S3_PUBLIC_BASE_URL: process.env.S3_PUBLIC_BASE_URL ?? "",
  S3_PRESIGN_EXPIRES_SECONDS: Number(process.env.S3_PRESIGN_EXPIRES_SECONDS ?? 900),
  S3_VIEW_URL_EXPIRES_SECONDS: Number(process.env.S3_VIEW_URL_EXPIRES_SECONDS ?? 3600),
  S3_FORCE_PATH_STYLE: (process.env.S3_FORCE_PATH_STYLE ?? "false").toLowerCase() === "true",
  S3_UPLOAD_MAX_BYTES: Number(process.env.S3_UPLOAD_MAX_BYTES ?? 5242880),
  RENT_SCORE_REQUEST_AMOUNT_NGN: Number(process.env.RENT_SCORE_REQUEST_AMOUNT_NGN ?? 5000),
  RENTSURE_PROFILE_ACTIVATION_AMOUNT_NGN: Number(process.env.RENTSURE_PROFILE_ACTIVATION_AMOUNT_NGN ?? 1500),
  RENT_SCORE_MANUAL_BANK_NAME: process.env.RENT_SCORE_MANUAL_BANK_NAME ?? "",
  RENT_SCORE_MANUAL_ACCOUNT_NAME: process.env.RENT_SCORE_MANUAL_ACCOUNT_NAME ?? "",
  RENT_SCORE_MANUAL_ACCOUNT_NUMBER: process.env.RENT_SCORE_MANUAL_ACCOUNT_NUMBER ?? "",
  RENT_SCORE_MANUAL_INSTRUCTIONS: process.env.RENT_SCORE_MANUAL_INSTRUCTIONS ?? "",
  RENT_SCORE_MANUAL_TRANSFER_ENABLED: optionalBoolean("RENT_SCORE_MANUAL_TRANSFER_ENABLED", process.env.NODE_ENV !== "production"),
  PAYSTACK_SECRET_KEY: process.env.PAYSTACK_SECRET_KEY ?? "",
  PAYSTACK_ENABLED: optionalBoolean("PAYSTACK_ENABLED", Boolean(process.env.PAYSTACK_SECRET_KEY)),
  PAYSTACK_WEBHOOK_SECRET: process.env.PAYSTACK_WEBHOOK_SECRET ?? "",
  FLUTTERWAVE_SECRET_KEY: process.env.FLUTTERWAVE_SECRET_KEY ?? "",
  FLUTTERWAVE_ENABLED: optionalBoolean("FLUTTERWAVE_ENABLED", Boolean(process.env.FLUTTERWAVE_SECRET_KEY)),
  FLUTTERWAVE_WEBHOOK_SECRET_HASH: process.env.FLUTTERWAVE_WEBHOOK_SECRET_HASH ?? "",
  MONNIFY_MODE: (process.env.MONNIFY_MODE ?? "sandbox").toLowerCase(),
  MONNIFY_API_KEY: process.env.MONNIFY_API_KEY ?? "",
  MONNIFY_SECRET_KEY: process.env.MONNIFY_SECRET_KEY ?? "",
  MONNIFY_CONTRACT_CODE: process.env.MONNIFY_CONTRACT_CODE ?? "",
  MONNIFY_ENABLED: optionalBoolean("MONNIFY_ENABLED", Boolean(process.env.MONNIFY_API_KEY && process.env.MONNIFY_SECRET_KEY && process.env.MONNIFY_CONTRACT_CODE)),
  DOJAH_MODE: (process.env.DOJAH_MODE ?? "sandbox").toLowerCase(),
  DOJAH_APP_ID: process.env.DOJAH_APP_ID ?? "",
  DOJAH_SECRET_KEY: process.env.DOJAH_SECRET_KEY ?? "",
  DOJAH_WEBHOOK_SECRET: process.env.DOJAH_WEBHOOK_SECRET ?? "",
  SENSITIVE_DATA_ENCRYPTION_KEY: process.env.SENSITIVE_DATA_ENCRYPTION_KEY ?? ""
};

if (!Number.isSafeInteger(env.RENT_SCORE_REQUEST_AMOUNT_NGN) || env.RENT_SCORE_REQUEST_AMOUNT_NGN <= 0) {
  throw new Error("RENT_SCORE_REQUEST_AMOUNT_NGN must be a positive whole number of naira");
}

if (!Number.isSafeInteger(env.RENTSURE_PROFILE_ACTIVATION_AMOUNT_NGN) || env.RENTSURE_PROFILE_ACTIVATION_AMOUNT_NGN <= 0) {
  throw new Error("RENTSURE_PROFILE_ACTIVATION_AMOUNT_NGN must be a positive whole number of naira");
}

if (env.DOJAH_MODE !== "sandbox" && env.DOJAH_MODE !== "production") {
  throw new Error("DOJAH_MODE must be either sandbox or production");
}

if (env.MONNIFY_MODE !== "sandbox" && env.MONNIFY_MODE !== "production") {
  throw new Error("MONNIFY_MODE must be either sandbox or production");
}

if (process.env.NODE_ENV === "production") {
  if (isLocalhostUrl(env.APP_WEB_BASE_URL)) {
    throw new Error("APP_WEB_BASE_URL cannot point to localhost in production");
  }

  if (env.APP_API_BASE_URL && isLocalhostUrl(env.APP_API_BASE_URL)) {
    throw new Error("APP_API_BASE_URL cannot point to localhost in production");
  }

  const manualTransferValues = [
    env.RENT_SCORE_MANUAL_BANK_NAME,
    env.RENT_SCORE_MANUAL_ACCOUNT_NAME,
    env.RENT_SCORE_MANUAL_ACCOUNT_NUMBER
  ];
  const hasAnyManualTransferConfig = manualTransferValues.some((value) => !isBlank(value));
  const hasCompleteManualTransferConfig = manualTransferValues.every((value) => !isBlank(value));

  if (hasAnyManualTransferConfig && !hasCompleteManualTransferConfig) {
    throw new Error("Manual transfer config is incomplete in production");
  }

}
