import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { env } from "../../config/env";

const ALGORITHM = "aes-256-gcm";
const VERSION = "v1";

function encryptionKey() {
  const value = env.SENSITIVE_DATA_ENCRYPTION_KEY;
  if (!/^[a-f\d]{64}$/i.test(value)) {
    throw new Error("SENSITIVE_DATA_ENCRYPTION_KEY must be a 32-byte hexadecimal key");
  }
  return Buffer.from(value, "hex");
}

export function encryptSensitiveValue(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [VERSION, iv.toString("hex"), authTag.toString("hex"), ciphertext.toString("hex")].join(":");
}

export function decryptSensitiveValue(value: string) {
  const [version, ivHex, authTagHex, ciphertextHex, ...extra] = value.split(":");
  if (version !== VERSION || !ivHex || !authTagHex || !ciphertextHex || extra.length) {
    throw new Error("Encrypted identity value has an unsupported format");
  }
  const decipher = createDecipheriv(ALGORITHM, encryptionKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(authTagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextHex, "hex")), decipher.final()]).toString("utf8");
}
