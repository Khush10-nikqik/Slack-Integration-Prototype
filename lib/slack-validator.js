/**
 * Slack Request Verification Module
 * 
 * This module provides security functions for verifying incoming Slack requests.
 * It implements Slack's signature verification protocol to ensure that requests
 * are genuinely from Slack and haven't been tampered with.
 * 
 * Security Features:
 * - HMAC-SHA256 signature verification
 * - Timestamp validation (prevents replay attacks)
 * - Multiple header format support
 * - Comprehensive logging for debugging
 * 
 * Verification Process:
 * 1. Extract timestamp and signature from headers
 * 2. Validate timestamp is within 5 minutes
 * 3. Reconstruct the signature base string
 * 4. Compare expected vs received signatures using timing-safe comparison
 */

import crypto from 'crypto';

/**
 * Verifies that an incoming request is genuinely from Slack
 * 
 * This function implements Slack's recommended security verification:
 * https://api.slack.com/docs/verifying-requests-from-slack
 * 
 * The verification process:
 * 1. Check for required headers and signing secret
 * 2. Validate timestamp is recent (within 5 minutes)
 * 3. Create signature base string: "v0:{timestamp}:{raw_body}"
 * 4. Calculate HMAC-SHA256 using the signing secret
 * 5. Compare with timing-safe equal to prevent timing attacks
 * 
 * @param {Object} req - Express request object
 * @param {Object} req.headers - Request headers containing Slack signature data
 * @param {Object|string} req.body - Request body (parsed JSON or raw string)
 * @returns {boolean} True if request is valid, false otherwise
 */
export function verifySlackRequest(req) {
    // Try different header formats for maximum compatibility
    // Slack may send headers in various casing formats
    const timestamp = req.headers['x-slack-request-timestamp'] || 
                     req.headers['X-Slack-Request-Timestamp'] ||
                     req.headers['x-slack-timestamp'];
                     
    const signature = req.headers['x-slack-signature'] || 
                    req.headers['X-Slack-Signature'] ||
                    req.headers['x-slack-sign'];
                    
    // Retrieve the signing secret from environment variables
    // This secret is obtained from your Slack app configuration
    const signingSecret = process.env.SLACK_SIGNING_SECRET;

    console.log("🔍 Slack Request Headers Debug:");
    console.log("  Headers received:", Object.keys(req.headers));
    console.log("  Timestamp:", timestamp);
    console.log("  Signature:", signature);
    console.log("  Signing Secret:", signingSecret ? 'SET' : 'MISSING');

    if (!signingSecret) {
        console.error("❌ SLACK_SIGNING_SECRET not configured");
        return false;
    }

    if (!timestamp || !signature) {
        console.error("❌ Missing Slack headers - timestamp or signature");
        console.error("Available headers:", Object.keys(req.headers));
        return false;
    }

    // Validate timestamp to prevent replay attacks
    // Slack recommends rejecting requests older than 5 minutes
    const currentTime = Math.floor(Date.now() / 1000);
    if (Math.abs(currentTime - timestamp) > 300) {
        console.error("❌ Request timestamp too old");
        return false;
    }

    // Create the signature base string
    // Format: "v0:{timestamp}:{raw_body}"
    // The body must be the exact raw request body as received
    const rawBody = req.body;
    let baseString;
    
    // Handle different body formats:
    // 1. Parsed JSON object - reconstruct as URL-encoded string
    // 2. Raw string - use as-is
    // 3. Fallback - stringify as JSON
    if (typeof rawBody === 'object' && rawBody !== null) {
        // Body was parsed as JSON - reconstruct URL-encoded string
        const params = new URLSearchParams();
        Object.keys(rawBody).forEach(key => {
            params.append(key, rawBody[key]);
        });
        baseString = `v0:${timestamp}:${params.toString()}`;
    } else if (typeof rawBody === 'string') {
        // Raw string body
        baseString = `v0:${timestamp}:${rawBody}`;
    } else {
        // Fallback to JSON
        baseString = `v0:${timestamp}:${JSON.stringify(rawBody)}`;
    }
    
    console.log("🔍 Signature Debug:");
    console.log("  Body type:", typeof rawBody);
    console.log("  Body:", rawBody);
    console.log("  Base string:", baseString);
    
    // Calculate the expected signature using HMAC-SHA256
    // This matches Slack's signature calculation method
    const expectedSignature = 'v0=' + crypto
        .createHmac('sha256', signingSecret)
        .update(baseString)
        .digest('hex');
        
    console.log("  Expected signature:", expectedSignature);
    console.log("  Received signature:", signature);

    // Use timing-safe comparison to prevent timing attacks
    // This prevents attackers from learning about signature similarities
    return crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
    );
}
