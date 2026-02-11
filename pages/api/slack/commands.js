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
            const user = await User.findOne({ slackUserId: user_id,   slackWorkspaceId: team_id });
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
                slackWorkspaceId: team_id,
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

        // Handle list tasks command
        if (command === "/tasks" || command === "/list-tasks") {
            await connectDB();
            
            // Find user and workspace
            const user = await User.findOne({ slackUserId: user_id, slackWorkspaceId: team_id });
            if (!user) {
                return res.json({
                    text: "❌ Your Slack account is not linked. Use `/link-account` first.",
                    response_type: "ephemeral"
                });
            }

            const workspace = await Workspace.findById(user.workspaceId);
            if (!workspace || !workspace.slack?.isConnected) {
                return res.json({
                    text: "❌ Workspace not connected to Slack.",
                    response_type: "ephemeral"
                });
            }

            // Get tasks
            const { listTasks } = await import("../../../lib/task-handlers.js");
            const result = await listTasks({
                userId: user._id,
                tenantId: user.tenantId,
                workspaceId: user.workspaceId
            });

            if (result.error) {
                return res.json({
                    text: `❌ Error: ${result.error}`,
                    response_type: "ephemeral"
                });
            }

            if (!result.tasks || result.tasks.length === 0) {
                return res.json({
                    text: "📋 You have no tasks assigned.",
                    response_type: "ephemeral"
                });
            }

            // Format tasks for display
            const taskList = result.tasks.map(task => 
                `• ${task.title} (${task.assigneeName}) - ${task.priority} priority`
            ).join('\n');

            return res.json({
                text: `📋 Your tasks (${result.tasks.length} total):\n${taskList}`,
                response_type: "ephemeral"
            });
        }

        // Handle overdue tasks command
        if (command === "/overdue" || command === "/overdue-tasks") {
            await connectDB();
            
            const user = await User.findOne({ slackUserId: user_id, slackWorkspaceId: team_id });
            if (!user) {
                return res.json({
                    text: "❌ Your Slack account is not linked. Use `/link-account` first.",
                    response_type: "ephemeral"
                });
            }

            const { getOverdueTasks } = await import("../../../lib/task-handlers.js");
            const result = await getOverdueTasks({
                userId: user._id,
                tenantId: user.tenantId,
                workspaceId: user.workspaceId
            });

            if (result.error) {
                return res.json({
                    text: `❌ Error: ${result.error}`,
                    response_type: "ephemeral"
                });
            }

            if (!result.tasks || result.tasks.length === 0) {
                return res.json({
                    text: "✅ You have no overdue tasks! 🎉",
                    response_type: "ephemeral"
                });
            }

            const overdueList = result.tasks.map(task => 
                `• ${task.title} (${task.assigneeName}) - Due: ${task.dueDate}`
            ).join('\n');

            return res.json({
                text: `⚠️ Overdue tasks (${result.tasks.length} total):\n${overdueList}`,
                response_type: "ephemeral"
            });
        }

        // Handle priority tasks command
        if (command === "/priority" || command === "/priority-tasks") {
            await connectDB();
            
            const user = await User.findOne({ slackUserId: user_id, slackWorkspaceId: team_id });
            if (!user) {
                return res.json({
                    text: "❌ Your Slack account is not linked. Use `/link-account` first.",
                    response_type: "ephemeral"
                });
            }

            const { getTasksByPriority } = await import("../../../lib/task-handlers.js");
            const result = await getTasksByPriority({
                userId: user._id,
                tenantId: user.tenantId,
                workspaceId: user.workspaceId,
                priority: "high"
            });

            if (result.error) {
                return res.json({
                    text: `❌ Error: ${result.error}`,
                    response_type: "ephemeral"
                });
            }

            if (!result.tasks || result.tasks.length === 0) {
                return res.json({
                    text: "✅ You have no high priority tasks! 🎉",
                    response_type: "ephemeral"
                });
            }

            const priorityList = result.tasks.map(task => 
                `• ${task.title} (${task.assigneeName}) - ${task.status}`
            ).join('\n');

            return res.json({
                text: `🔥 High priority tasks (${result.tasks.length} total):\n${priorityList}`,
                response_type: "ephemeral"
            });
        }

        // Handle help command
        if (command === "/help") {
            return res.json({
                text: `*Task Assistant Commands:*\n\n` +
                    `*Task Management:*\n` +
                    `• /create-task - Create a new task\n` +
                    `• /tasks or /list-tasks - Show all your tasks\n` +
                    `• /overdue or /overdue-tasks - Show overdue tasks\n` +
                    `• /priority or /priority-tasks - Show high priority tasks\n\n` +
                    `*Account:*\n` +
                    `• /link-account - Link your Slack account\n\n` +
                    `*Help:*\n` +
                    `• /help - Show this help message`,
                response_type: "ephemeral"
            });
        }

        // Unknown command
        return res.json({
            text: `❌ Unknown command: ${command}\n\nAvailable commands: /create-task, /tasks, /overdue, /priority, /link-account, /help`,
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
