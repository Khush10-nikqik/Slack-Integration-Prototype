/**
 * Encryption/Decryption Utility
 * 
 * This module provides AES-256-CBC encryption and decryption functions
 * for securing sensitive data like bot tokens and API keys in the database.
 * 
 * Features:
 * - AES-256-CBC encryption with random IVs
 * - Key derivation using SHA-256
 * - Fallback handling when encryption is not available
 * - Error handling and logging
 * - Environment-based key configuration
 * 
 * Security:
 * - Uses cryptographically secure random IVs
 * - Proper key derivation from environment secrets
 * - Safe error handling that doesn't expose sensitive data
 */

import crypto from "crypto";

// Configuration constants for encryption
const ENCRYPTION_KEY = process.env.BOT_TOKEN_ENCRYPTION_KEY || process.env.JWT_SECRET;
const IV_LENGTH = 16; // AES block size for CBC mode

/**
 * Derives a 32-byte encryption key from the provided secret
 * Uses SHA-256 to ensure proper key length for AES-256
 * 
 * @param {string} key - The secret key from environment variables
 * @returns {Buffer} 32-byte derived key suitable for AES-256
 */
const deriveKey = (key) => {
  return crypto.createHash("sha256").update(key).digest();
};

// Initialize encryption key from environment variables
// Falls back gracefully if encryption is not configured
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

/**
 * Encrypts text using AES-256-CBC encryption
 * 
 * This function encrypts the provided text using a random initialization
 * vector (IV) and the derived encryption key. The IV is prepended
 * to the encrypted data for use during decryption.
 * 
 * @param {string} text - The plain text to encrypt
 * @returns {string|null} Hex-encoded IV + encrypted data, or null if input is invalid
 */
export function encrypt(text) {
  if (!text) return null;
  
  // If encryption key is not available, return text as-is (fallback mode)
  if (!key) {
    console.warn("⚠️ Encryption not available, returning plain text");
    return text;
  }
  
  try {
    // Generate a random IV for each encryption (unique each time)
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

/**
 * Decrypts text that was encrypted with AES-256-CBC
 * 
 * This function extracts the IV from the encrypted data and uses it
 * along with the derived key to decrypt the content.
 * 
 * @param {string} encryptedText - The IV:encrypted data string to decrypt
 * @returns {string|null} Decrypted plain text, or null if decryption fails
 */
export function decrypt(encryptedText) {
  if (!encryptedText) return null;
  if (!encryptedText.includes(":")) return encryptedText; // Not encrypted, return as-is
  
  // If encryption key is not available, return text as-is (fallback mode)
  if (!key) {
    console.warn("⚠️ Decryption not available, returning encrypted text as-is");
    return encryptedText;
  }
  
  try {
    // Split the IV and encrypted data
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
