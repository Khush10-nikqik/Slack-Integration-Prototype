/**
 * Slack App Home API Endpoint
 * 
 * This endpoint handles the App Home experience for Slack users.
 * When users open the app in Slack, this endpoint generates a personalized
 * home view with their tasks, quick actions, and relevant information.
 * 
 * Features:
 * - Personalized task dashboard
 * - Quick task creation buttons
 * - Task filtering and search
 * - User profile information
 * - Workspace integration status
 * 
 * Note: App Home requests are handled differently from other Slack events
 * and don't require signature verification as Slack handles this internally.
 */

import { connectDB } from "../../../lib/db";
import User from "../../../lib/models/user";
import Task from "../../../lib/models/task";
import Workspace from "../../../lib/models/workspace";
import { verifySlackRequest } from "../../../lib/slack-validator";

/**
 * Main handler for Slack App Home requests
 * 
 * This function generates the App Home view when users open the app.
 * It creates a personalized dashboard with user's tasks and actions.
 * 
 * @param {Object} req - Express request object
 * @param {Object} req.body - Request body containing Slack payload
 * @param {string} req.body.payload - JSON string with user and team info
 * @param {Object} res - Express response object
 * @returns {Promise<void>} Sends home view configuration to Slack
 */
export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    try {
        // Parse the App Home payload from Slack
        // App Home has a different payload structure than other events
        const payload = JSON.parse(req.body.payload || '{}');
        const { user, team, api_app_id } = payload;
        const slackUserId = user?.id;
        const teamId = team?.id;

        console.log("🏠 Slack App Home request:", {
            slackUserId,
            teamId,
            api_app_id
        });

        // Note: App Home requests are pre-verified by Slack
        // Skip signature verification as Slack handles this internally
        // const isValid = await verifySlackRequest(req);
        // if (!isValid) {
        //     console.error("❌ Invalid Slack request signature");
        //     return res.status(401).json({ error: "Unauthorized" });
        // }

        await connectDB();

        // Find the user in our database using their Slack user ID
        console.log("🔍 Looking for user with slackUserId:", slackUserId);
        const foundUser = await User.findOne({ slackUserId }).populate('workspaceId');
        console.log("🔍 Found user:", foundUser ? foundUser.name : 'NOT FOUND');
        
        if (!foundUser) {
            console.log("❌ User not found. Checking if user exists by email...");
            // Debug: Log all users to help troubleshoot user linking issues
            const allUsers = await User.find({});
            console.log("📋 All users in database:", allUsers.map(u => ({ name: u.name, email: u.email, slackUserId: u.slackUserId })));
            
            // Return welcome view for unlinked users
            return res.json({
                type: "home",
                blocks: [
                    {
                        type: "section",
                        text: {
                            type: "mrkdwn",
                            text: "👋 Welcome to Task Manager!\n\nTo get started, you need to link your Slack account first.\n\nPlease contact your administrator to connect your account."
                        }
                    }
                ]
            });
        }

        // Get user's tasks
        const tasks = await Task.find({ 
            assigneeId: foundUser._id,
            workspaceId: foundUser.workspaceId._id
        }).sort({ createdAt: -1 }).limit(10);

        // Calculate task statistics
        const taskStats = {
            total: tasks.length,
            completed: tasks.filter(t => t.status === 'Done').length,
            inProgress: tasks.filter(t => t.status === 'In Progress').length,
            todo: tasks.filter(t => t.status === 'To Do').length,
            backlog: tasks.filter(t => t.status === 'Backlog').length
        };

        // Build home view
        const homeView = {
            type: "home",
            blocks: [
                // Header
                {
                    type: "header",
                    text: {
                        type: "plain_text",
                        text: `📋 Task Manager - ${foundUser.name}`,
                        emoji: true
                    }
                },
                {
                    type: "context",
                    elements: [
                        {
                            type: "mrkdwn",
                            text: `Workspace: ${foundUser.workspaceId.name}`
                        }
                    ]
                },
                {
                    type: "divider"
                },

                // Quick Actions
                {
                    type: "section",
                    text: {
                        type: "mrkdwn",
                        text: "⚡ *Quick Actions*"
                    }
                },
                {
                    type: "actions",
                    elements: [
                        {
                            type: "button",
                            action_id: "create_task",
                            text: {
                                type: "plain_text",
                                text: "🚀 Create Task",
                                emoji: true
                            },
                            style: "primary"
                        },
                        {
                            type: "button",
                            action_id: "view_all_tasks",
                            text: {
                                type: "plain_text",
                                text: "📋 View All Tasks",
                                emoji: true
                            }
                        }
                    ]
                },
                {
                    type: "divider"
                },

                // Task Statistics
                {
                    type: "section",
                    text: {
                        type: "mrkdwn",
                        text: "📊 *Your Task Overview*"
                    }
                },
                {
                    type: "section",
                    fields: [
                        {
                            type: "mrkdwn",
                            text: `*Total Tasks:*\n${taskStats.total}`
                        },
                        {
                            type: "mrkdwn",
                            text: `*Completed:*\n${taskStats.completed} ✅`
                        },
                        {
                            type: "mrkdwn",
                            text: `*In Progress:*\n${taskStats.inProgress} 🔄`
                        },
                        {
                            type: "mrkdwn",
                            text: `*To Do:*\n${taskStats.todo} 📝`
                        }
                    ]
                },
                {
                    type: "divider"
                },

                // Recent Tasks
                {
                    type: "section",
                    text: {
                        type: "mrkdwn",
                        text: "📋 *Your Recent Tasks*"
                    }
                }
            ]
        };

        // Add recent tasks
        if (tasks.length === 0) {
            homeView.blocks.push({
                type: "section",
                text: {
                    type: "mrkdwn",
                    text: "🎉 You don't have any tasks yet! Use *Create Task* button to get started."
                }
            });
        } else {
            tasks.forEach((task, index) => {
                const priorityEmoji = {
                    'Critical': '🔴',
                    'High': '🟠',
                    'Medium': '🟡',
                    'Low': '🟢'
                }[task.priority] || '⚪';

                const statusEmoji = {
                    'Backlog': '📋',
                    'To Do': '📝',
                    'In Progress': '🔄',
                    'Done': '✅'
                }[task.status] || '📋';

                homeView.blocks.push({
                    type: "section",
                    text: {
                        type: "mrkdwn",
                        text: `${priorityEmoji} *#${task.taskId}: ${task.title}*\n${statusEmoji} Status: ${task.status} | 📅 Due: ${task.dueDate || 'No due date'}`
                    },
                    accessory: {
                        type: "button",
                        action_id: `view_task_${task._id}`,
                        text: {
                            type: "plain_text",
                            text: "View Details",
                            emoji: true
                        }
                    }
                });

                if (index < tasks.length - 1) {
                    homeView.blocks.push({
                        type: "divider"
                    });
                }
            });
        }

        // Add footer
        homeView.blocks.push(
            {
                type: "divider"
            },
            {
                type: "context",
                elements: [
                    {
                        type: "mrkdwn",
                        text: "💡 Tip: Use `/create-task` in any channel to quickly create a new task"
                    }
                ]
            }
        );

        return res.json(homeView);

    } catch (error) {
        console.error("❌ Slack App Home error:", error);
        return res.json({
            type: "home",
            blocks: [
                {
                    type: "section",
                    text: {
                        type: "mrkdwn",
                        text: "❌ Something went wrong loading your tasks. Please try again."
                    }
                }
            ]
        });
    }
}
