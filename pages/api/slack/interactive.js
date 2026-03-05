/**
 * Slack Interactive Components API Endpoint
 * 
 * This endpoint handles all interactive components from Slack, including:
 * - Block actions (button clicks, select menu selections)
 * - View submissions (modal forms)
 * - View closed events (modal cancellations)
 * 
 * The endpoint processes user interactions with Slack UI elements
 * and routes them to appropriate handlers for conversation management.
 * 
 * Features:
 * - Request signature verification for security
 * - Support for multiple interaction types
 * - Asynchronous response handling via response URLs
 * - Integration with conversation management system
 */

import { connectDB } from "../../../lib/db";
import { handleConversationResponse } from "../../../lib/slack-conversation";
import { verifySlackRequest } from "../../../lib/slack-validator";

/**
 * Main handler for Slack interactive components
 * 
 * This function processes all interactive events from Slack UI elements.
 * It parses the payload, verifies authenticity, and routes to appropriate handlers.
 * 
 * @param {Object} req - Express request object
 * @param {Object} req.body - Request body containing JSON payload
 * @param {string} req.body.payload - URL-encoded JSON string from Slack
 * @param {Object} res - Express response object
 * @returns {Promise<void>} Sends appropriate response to Slack
 */
export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    try {
        // Verify Slack request signature for security
        const isValid = await verifySlackRequest(req);
        if (!isValid) {
            console.error("❌ Invalid Slack request signature");
            return res.status(401).json({ error: "Unauthorized" });
        }

        // Parse the JSON payload from Slack
        const payload = JSON.parse(req.body.payload);
        console.log("🔄 Slack interactive payload received:", payload.type);

        // Route to appropriate handler based on interaction type
        if (payload.type === "block_actions") {
            // Handle button clicks, select menu selections, and other block actions
            const response = await handleConversationResponse(payload);
            
            console.log("📤 Sending response to Slack:", JSON.stringify(response, null, 2));
            
            // For block actions, use response_url to update the original message
            // This provides a better user experience than replacing the message
            try {
                const fetchResponse = await fetch(payload.response_url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(response)
                });
                
                console.log("📤 Response URL fetch status:", fetchResponse.status);
                if (!fetchResponse.ok) {
                    const errorText = await fetchResponse.text();
                    console.error("❌ Response URL error:", errorText);
                }
            } catch (error) {
                console.error("❌ Fetch error:", error);
            }
            
            return res.status(200).send();
        }

        if (payload.type === "view_submission") {
            // Handle modal form submissions
            // Currently returns clear action to close modal (for future use)
            return res.json({
                "response_action": "clear"
            });
        }

        if (payload.type === "view_closed") {
            // Handle modal cancellation events
            // Currently just acknowledges the event (for future use)
            return res.status(200).send();
        }

        return res.status(200).send();

    } catch (error) {
        console.error("❌ Slack interactive error:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
}
