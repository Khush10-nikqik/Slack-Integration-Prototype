import crypto from 'crypto';

export function verifySlackRequest(req) {
    // Try different header formats
    const timestamp = req.headers['x-slack-request-timestamp'] || 
                     req.headers['X-Slack-Request-Timestamp'] ||
                     req.headers['x-slack-timestamp'];
                     
    const signature = req.headers['x-slack-signature'] || 
                    req.headers['X-Slack-Signature'] ||
                    req.headers['x-slack-sign'];
                    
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

    // Check if timestamp is recent (within 5 minutes)
    const currentTime = Math.floor(Date.now() / 1000);
    if (Math.abs(currentTime - timestamp) > 300) {
        console.error("❌ Request timestamp too old");
        return false;
    }

    // Create signature - use raw request body
    const rawBody = req.body;
    let baseString;
    
    // Check if body is already parsed (JSON) or raw string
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
    
    const expectedSignature = 'v0=' + crypto
        .createHmac('sha256', signingSecret)
        .update(baseString)
        .digest('hex');
        
    console.log("  Expected signature:", expectedSignature);
    console.log("  Received signature:", signature);

    // Compare signatures
    return crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
    );
}
