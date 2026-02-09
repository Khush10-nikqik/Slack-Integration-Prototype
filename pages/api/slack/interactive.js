import { connectDB } from "../../../lib/db";
import { handleConversationResponse } from "../../../lib/slack-conversation";
import { verifySlackRequest } from "../../../lib/slack-validator";

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    try {
        // Verify Slack request signature
        const isValid = await verifySlackRequest(req);
        if (!isValid) {
            console.error("❌ Invalid Slack request signature");
            return res.status(401).json({ error: "Unauthorized" });
        }

        const payload = JSON.parse(req.body.payload);
        console.log("🔄 Slack interactive payload received:", payload.type);

        // Handle different interaction types
        if (payload.type === "block_actions") {
            const response = await handleConversationResponse(payload);
            
            console.log("📤 Sending response to Slack:", JSON.stringify(response, null, 2));
            
            // For block actions, always use response_url to update message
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
            // Handle modal submissions (for future use)
            return res.json({
                "response_action": "clear"
            });
        }

        if (payload.type === "view_closed") {
            // Handle modal closed (for future use)
            return res.status(200).send();
        }

        return res.status(200).send();

    } catch (error) {
        console.error("❌ Slack interactive error:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
}
