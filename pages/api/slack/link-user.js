import { connectDB } from "../../../lib/db";
import User from "../../../lib/models/user";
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

        const { user_id, user_email, team_id } = req.body;

        console.log("🔗 Slack user linking request:", {
            user_id,
            user_email,
            team_id
        });

        await connectDB();

        // Find user by email in the workspace that has this Slack team connected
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

        // Check if the workspace is connected to this Slack team
        const workspace = user.workspaceId;
        if (!workspace.slack?.isConnected || workspace.slack.slackWorkspaceId !== team_id) {
            return res.json({
                text: "❌ Your workspace is not connected to this Slack team. Please contact your administrator.",
                response_type: "ephemeral"
            });
        }

        // Link the Slack user ID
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
