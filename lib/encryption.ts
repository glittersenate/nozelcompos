import crypto from "crypto";
import fs from "fs";
import path from "path";

const ALGORITHM = "aes-256-cbc";
const IV_LENGTH = 16; // AES block size in bytes

// Try to load local .env.local or .env file if ENCRYPTION_KEY is missing (useful for test runners / scripts)
if (!process.env.ENCRYPTION_KEY) {
  try {
    let envPath = path.resolve(process.cwd(), ".env.local");
    if (!fs.existsSync(envPath)) {
      envPath = path.resolve(process.cwd(), ".env");
    }
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, "utf8");
      const match = envContent.match(/^ENCRYPTION_KEY=(.+)$/m);
      if (match) {
        process.env.ENCRYPTION_KEY = match[1].trim();
      }
    }
  } catch (_) {}
}

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;

// Fail-fast: Validate encryption key presence and shape at module load
if (!ENCRYPTION_KEY) {
  throw new Error("CRITICAL CONFIG ERROR: ENCRYPTION_KEY environment variable is missing.");
}

const KEY_BUFFER = Buffer.from(ENCRYPTION_KEY, "utf8");
if (KEY_BUFFER.length !== 32) {
  throw new Error(
    `CRITICAL CONFIG ERROR: ENCRYPTION_KEY must be exactly 32 bytes (256 bits). Got ${KEY_BUFFER.length} bytes.`
  );
}

/**
 * Encrypt a text string using AES-256-CBC
 */
export function encrypt(text: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY_BUFFER, iv);
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  return `${iv.toString("hex")}:${encrypted}`;
}

/**
 * Decrypt an AES-256-CBC encrypted string
 */
export function decrypt(encryptedData: string): string {
  const parts = encryptedData.split(":");
  if (parts.length !== 2) {
    throw new Error("Invalid encrypted data format");
  }
  const iv = Buffer.from(parts[0], "hex");
  const encryptedText = parts[1];
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY_BUFFER, iv);
  let decrypted = decipher.update(encryptedText, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}
