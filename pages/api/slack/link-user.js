/**
 * Slack User Linking API Endpoint
 * 
 * This endpoint handles the process of linking Slack user accounts to
 * the application's user database. This is essential for enabling Slack
 * commands and interactions for specific users.
 * 
 * Process:
 * 1. Verify the request is from Slack
 * 2. Find user by email address
 * 3. Validate workspace Slack connection
 * 4. Link Slack user ID to the user record
 * 5. Return confirmation message
 * 
 * Security:
 * - Request signature verification
 * - Workspace validation
 * - Prevents duplicate linking
 * - Email matching verification
 */

import { connectDB } from "../../../lib/db";
import User from "../../../lib/models/user";
import { verifySlackRequest } from "../../../lib/slack-validator";

/**
 * Main handler for Slack user account linking
 * 
 * This function processes requests to link a Slack user account with
 * an existing user account in the system based on email matching.
 * 
 * @param {Object} req - Express request object
 * @param {Object} req.body - Request body with user information
 * @param {string} req.body.user_id - Slack user ID to link
 * @param {string} req.body.user_email - Email address for matching
 * @param {string} req.body.team_id - Slack workspace/team ID
 * @param {Object} res - Express response object
 * @returns {Promise<void>} Sends response message to Slack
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

        // Extract user information from request
        const { user_id, user_email, team_id } = req.body;

        console.log("🔗 Slack user linking request:", {
            user_id,
            user_email,
            team_id
        });

        await connectDB();

        // Find user by email in the workspace that has this Slack team connected
        // Only link if user hasn't been linked already to prevent duplicates
        const user = await User.findOne({ 
            email: user_email,
            slackUserId: { $exists: false } // Only link if not already linked
        }).populate('workspaceId');

        if (!user) {
            return res.json({
                text: "❌ Could not find your account. Make sure you're using the same email in Slack as in your task management system.",
                response_type: "ephemeral"
            });
        }

        // Validate that the workspace is connected to this specific Slack team
        // This ensures users can only link to workspaces they belong to
        const workspace = user.workspaceId;
        if (!workspace.slack?.isConnected || workspace.slack.slackWorkspaceId !== team_id) {
            return res.json({
                text: "❌ Your workspace is not connected to this Slack team. Please contact your administrator.",
                response_type: "ephemeral"
            });
        }

        // Link the Slack user ID to the user record
        // This enables Slack commands and interactions for this user
        await User.findByIdAndUpdate(user._id, {
            slackUserId: user_id,
            slackWorkspaceId: team_id,
            slackEmail: user_email
        });

        console.log("✅ User linked to Slack:", {
            userId: user._id,
            name: user.name,
            slackUserId: user_id
        });

        return res.json({
            text: `✅ Successfully linked your Slack account! You can now use \`/create-task\` to create tasks.`,
            response_type: "ephemeral"
        });

    } catch (error) {
        console.error("❌ Slack user linking error:", error);
        return res.status(500).json({
            text: "❌ Something went wrong. Please try again.",
            response_type: "ephemeral"
        });
    }
}
