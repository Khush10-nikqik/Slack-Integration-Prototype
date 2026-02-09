import { connectDB } from "../../../lib/db";
import Workspace from "../../../lib/models/workspace";
import User from "../../../lib/models/user";
import { startTaskCreation } from "../../../lib/slack-conversation";
import { verifySlackRequest } from "../../../lib/slack-validator";
import { getSlackUserInfo } from "../../../lib/slack";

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

        const { command, text, user_id, user_name, channel_id, team_id, response_url } = req.body;

        console.log("🔍 Slack command received:", {
            command,
            text,
            user_id,
            user_name,
            channel_id,
            team_id
        });

        // Handle different commands
        if (command === "/create-task") {
            // Find user and workspace from Slack user ID
            await connectDB();
            
            // Find user by Slack user ID
            const user = await User.findOne({ slackUserId: user_id });
            if (!user) {
                return res.json({
                    text: "❌ Your Slack account is not linked to our system. Please contact your administrator.",
                    response_type: "ephemeral"
                });
            }

            // Find workspace
            const workspace = await Workspace.findById(user.workspaceId);
            if (!workspace || !workspace.slack?.isConnected) {
                return res.json({
                    text: "❌ This workspace is not connected to Slack. Please connect Slack first.",
                    response_type: "ephemeral"
                });
            }

            // Start task creation conversation
            const response = await startTaskCreation({
                userId: user._id,
                userName: user.name,
                slackUserId: user_id,
                workspaceId: user.workspaceId,
                tenantId: user.tenantId,
                channelId: channel_id,
                responseUrl: response_url
            });

            return res.json(response);
        }

        // Handle link-account command
        if (command === "/link-account") {
            await connectDB();
            
            console.log("🔍 Looking for workspace with team_id:", team_id);
            
            // Find workspace by Slack team ID
            const workspace = await Workspace.findOne({ 
                "slack.slackWorkspaceId": team_id 
            });
            
            console.log("📋 Workspace found:", workspace ? "YES" : "NO");
            if (workspace) {
                console.log("📋 Workspace details:", {
                    id: workspace._id,
                    name: workspace.name,
                    slackConnected: workspace.slack?.isConnected,
                    slackWorkspaceId: workspace.slack?.slackWorkspaceId
                });
            } else {
                // List all workspaces to debug
                const allWorkspaces = await Workspace.find({});
                console.log("📋 All workspaces in database:", allWorkspaces.map(w => ({
                    id: w._id,
                    name: w.name,
                    slackConnected: w.slack?.isConnected,
                    slackWorkspaceId: w.slack?.slackWorkspaceId
                })));
            }
            
            if (!workspace || !workspace.slack?.isConnected) {
                return res.json({
                    text: "❌ This workspace is not connected to Slack. Please connect Slack first.",
                    response_type: "ephemeral"
                });
            }

            // Get user info from Slack API
            const slackUser = await getSlackUserInfo(workspace.slack.botToken, user_id);
            if (!slackUser || !slackUser.profile?.email) {
                return res.json({
                    text: "❌ Could not get your email from Slack. Please ensure your email is visible in your Slack profile.",
                    response_type: "ephemeral"
                });
            }

            console.log("✅ Found user email:", slackUser.profile.email);

            // Implement link-user logic directly
            const user = await User.findOne({ 
                email: slackUser.profile.email
            }).populate('workspaceId');

            if (!user) {
                return res.json({
                    text: "❌ Could not find your account. Make sure you're using the same email in Slack as in your task management system.",
                    response_type: "ephemeral"
                });
            }

            // Check if the workspace is connected to this Slack team
            const userWorkspace = user.workspaceId;
            if (!workspace.slack?.isConnected || workspace.slack.slackWorkspaceId !== team_id) {
                return res.json({
                    text: "❌ Your workspace is not connected to this Slack team. Please contact your administrator.",
                    response_type: "ephemeral"
                });
            }

            // Link or update the Slack user ID
            await User.findByIdAndUpdate(user._id, {
                slackUserId: user_id,
                slackEmail: slackUser.profile.email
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
        }

        // Handle other commands (we can add more later)
        if (command === "/tasks") {
            return res.json({
                text: "📋 Task commands coming soon! For now, use `/create-task` to create a new task.",
                response_type: "ephemeral"
            });
        }

        // Unknown command
        return res.json({
            text: `❌ Unknown command: ${command}. Available commands: /create-task`,
            response_type: "ephemeral"
        });

    } catch (error) {
        console.error("❌ Slack command error:", error);
        return res.status(500).json({
            text: "❌ Something went wrong. Please try again.",
            response_type: "ephemeral"
        });
    }
}
