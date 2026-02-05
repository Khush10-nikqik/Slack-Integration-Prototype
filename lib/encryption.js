import crypto from "crypto";

const ENCRYPTION_KEY = process.env.BOT_TOKEN_ENCRYPTION_KEY || process.env.JWT_SECRET;
const IV_LENGTH = 16;

// Derive a 32-byte key from the provided key using SHA-256
const deriveKey = (key) => {
  return crypto.createHash("sha256").update(key).digest();
};

let key = null;
try {
  if (!ENCRYPTION_KEY) {
    console.warn("⚠️ BOT_TOKEN_ENCRYPTION_KEY or JWT_SECRET not set. Encryption will be disabled.");
    key = null;
  } else {
    key = deriveKey(ENCRYPTION_KEY);
  }
} catch (error) {
  console.error("❌ Failed to derive encryption key:", error);
  key = null;
}

export function encrypt(text) {
  if (!text) return null;
  
  // If encryption key is not available, return text as-is
  if (!key) {
    console.warn("⚠️ Encryption not available, returning plain text");
    return text;
  }
  
  try {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
    let encrypted = cipher.update(text, "utf8", "hex");
    encrypted += cipher.final("hex");
    
    // Return IV + encrypted data (IV is needed for decryption)
    return iv.toString("hex") + ":" + encrypted;
  } catch (error) {
    console.error("❌ Encryption failed:", error.message);
    // Return original text if encryption fails
    return text;
  }
}

export function decrypt(encryptedText) {
  if (!encryptedText) return null;
  if (!encryptedText.includes(":")) return encryptedText; // Not encrypted, return as-is
  
  // If encryption key is not available, return text as-is
  if (!key) {
    console.warn("⚠️ Decryption not available, returning encrypted text as-is");
    return encryptedText;
  }
  
  try {
    const [ivHex, encrypted] = encryptedText.split(":");
    const iv = Buffer.from(ivHex, "hex");
    const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
    let decrypted = decipher.update(encrypted, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  } catch (error) {
    console.error("Decryption failed:", error.message);
    return null;
  }
}

export default { encrypt, decrypt };
