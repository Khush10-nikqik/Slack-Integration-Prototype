import { connectDB } from "../../../lib/db";
import Tenant from "../../../lib/models/tenant";
import Workspace from "../../../lib/models/workspace";
import User from "../../../lib/models/user";
import Task from "../../../lib/models/task";
import { sendSlackDM } from "../../../lib/slack";
import { generateSlackMessage } from "../../../lib/groq";
import { broadcastTaskUpdate } from "./realtime";
import NotificationService from "../../../lib/notification-service";


export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({
            success: false,
            message: "Method not allowed"
        });
    }

    try {
        await connectDB();

        const {
            tenantId,
            workspaceId,
            title,
            description,
            status,
            priority,
            dueDate,
            fromDate,
            assigneeId,
            assignedBy
        } = req.body;

        console.log("🔍 Task creation data:", {
            tenantId,
            workspaceId,
            title,
            description,
            status,
            priority,
            dueDate,
            fromDate,
            assigneeId,
            assignedBy
        });

        // Validation
        if (!tenantId || !workspaceId || !assigneeId) {
            return res.status(400).json({
                success: false,
                message: "tenantId, workspaceId, and assigneeId are required"
            });
        }

        if (!title || title.trim() === "") {
            return res.status(400).json({
                success: false,
                message: "Task title is required"
            });
        }

        // Validate tenant
        const tenantExists = await Tenant.findById(tenantId);
        if (!tenantExists) {
            return res.status(404).json({
                success: false,
                message: "Tenant not found"
            });
        }

        // Validate workspace
        const workspaceExists = await Workspace.findOne({
            _id: workspaceId,
            tenantId
        });

        if (!workspaceExists) {
            return res.status(404).json({
                success: false,
                message: "Workspace not found for this tenant"
            });
        }

        // Validate assignee
        const assigneeExists = await User.findOne({
            _id: assigneeId,
            tenantId,
            workspaceId
        });

        if (!assigneeExists) {
            return res.status(404).json({
                success: false,
                message: "Assignee not found in this workspace"
            });
        }

        if (!assignedBy) {
            return res.status(400).json({
                success: false,
                message: "assignedBy is required"
            });
        }

        const assignerExists = await User.findOne({
            _id: assignedBy,
            tenantId,
            workspaceId
        });

        if (!assignerExists) {
            return res.status(404).json({
                success: false,
                message: "Assigner not found in this workspace"
            });
        }

        // Generate auto 4-digit task ID
        const generateTaskId = () => {
            const taskId = Math.floor(1000 + Math.random() * 9000).toString();
            return taskId;
        };

        let taskId = generateTaskId();
        
        // Ensure unique task ID
        while (await Task.findOne({ taskId })) {
            taskId = generateTaskId();
        }

        // Create task
        const task = await Task.create({
            taskId,
            tenantId,
            workspaceId,
            title: title.trim(),
            description: description?.trim(),
            status: status || "Backlog",
            priority: priority || "Medium",
            fromDate: fromDate || null,
            dueDate: dueDate || null,
            assigneeId,
            assignedBy
        });

        console.log("✅ Created task:", {
            taskId: task.taskId,
            title: task.title,
            status: task.status,
            priority: task.priority,
            fromDate: task.fromDate,
            dueDate: task.dueDate
        });
        // 🔔 Slack auto message (non-blocking)
        try {
            console.log("🔍 Workspace Slack check values:", {
                isConnected: workspaceExists?.slack?.isConnected,
                botToken: workspaceExists?.slack?.botToken?.slice(0, 5),
                slackWorkspaceId: workspaceExists?.slack?.slackWorkspaceId,
                assigneeEmail: assigneeExists?.email
            });

            if (
                workspaceExists?.slack?.isConnected &&
                workspaceExists?.slack?.botToken &&
                assigneeExists?.email
            ) {
                console.log("🚀 Generating AI Slack message...");
                
                // Generate AI-powered Slack message
                const taskData = {
                    taskId: task.taskId,
                    title: task.title,
                    description: task.description,
                    status: task.status,
                    priority: task.priority,
                    fromDate: task.fromDate,
                    dueDate: task.dueDate,
                    assignedByName: assignerExists.name,
                    assigneeName: assigneeExists.name
                };

                const aiMessage = await generateSlackMessage(taskData);
                console.log("🤖 AI Generated Message:", aiMessage);

                await sendSlackDM(
                    workspaceExists.slack.botToken,
                    assigneeExists.email,
                    aiMessage
                );
            } else {
                console.log("ℹ️ Workspace Slack not connected or assignee has no email - skipping notification");
            }
        } catch (err) {
            console.error("Slack notify failed:", err.message);
        }

        // 🚀 Broadcast real-time update to dashboard
        try {
            const taskData = {
                id: task._id,
                taskId: task.taskId,
                title: task.title,
                description: task.description,
                status: task.status,
                priority: task.priority,
                fromDate: task.fromDate,
                dueDate: task.dueDate,
                assigneeId: task.assigneeId,
                assignedBy: task.assignedBy,
                tenantId: task.tenantId,
                workspaceId: task.workspaceId,
                createdAt: task.createdAt,
                assigneeName: assigneeExists.name,
                assignedByName: assignerExists.name
            };

            broadcastTaskUpdate(taskData, 'created');
            console.log("📡 Real-time update broadcasted for task:", task.taskId);
        } catch (err) {
            console.error("Real-time broadcast failed:", err.message);
        }

        // Send Slack notifications for task creation
        try {
            const Workspace = (await import('../../../lib/models/workspace.js')).default;
            const { sendSlackDM } = (await import('../../../lib/slack.js'));
            
            const workspace = await Workspace.findById(workspaceId).select('slack.botToken slack.isConnected');
            
            if (workspace?.slack?.isConnected && workspace?.slack?.botToken) {
                const assignerName = assignerExists.name || 'Someone';
                const assigneeName = assigneeExists.name || 'Unknown';
                
                // Notify assigner about task creation
                if (assignerExists.email) {
                    const assignerMessage = `🎉 Hi ${assignerName},\n\nYou've successfully created a new task:\n\n*Task:* ${task.title}\n*Assigned to:* ${assigneeName}\n*Priority:* ${task.priority}\n*Status:* ${task.status}\n*Due:* ${task.dueDate || 'No due date'}\n\n_View the task in your dashboard for more details._`;
                    await sendSlackDM(workspace.slack.botToken, assignerExists.email, assignerMessage);
                }
                
                // Notify assignee about new task assignment
                if (assigneeExists.email && assigneeExists.email !== assignerExists.email) {
                    const assigneeMessage = `🆕 Hi ${assigneeName},\n\nYou've been assigned a new task:\n\n*Task:* ${task.title}\n*Assigned by:* ${assignerName}\n*Priority:* ${task.priority}\n*Status:* ${task.status}\n*Due:* ${task.dueDate || 'No due date'}\n\n_View the task in your dashboard for more details._`;
                    await sendSlackDM(workspace.slack.botToken, assigneeExists.email, assigneeMessage);
                }
            }
        } catch (err) {
            console.error("Slack notification failed:", err.message);
        }

        // 🚀 Teams notification for task creation
        try {
            console.log("🔔 Sending Teams notifications for task creation...");
            
            const taskData = {
                taskId: task.taskId,
                title: task.title,
                description: task.description,
                status: task.status,
                priority: task.priority,
                dueDate: task.dueDate,
                assigneeName: assigneeExists.name,
                assignedByName: assignerExists.name
            };
            
            // Send to linked Teams channels
            const teamsResult = await NotificationService.notifyTaskCreated(taskData, workspaceId);
            console.log("📊 Teams notification result:", teamsResult);
            
            // Send direct message to assignee
            if (assigneeExists.email) {
                const directResult = await NotificationService.notifyTaskCreatedDirect(taskData, workspaceId, assigneeExists.email);
                console.log("📊 Teams direct message result:", directResult);
            }
            
        } catch (err) {
            console.error("❌ Teams notification failed:", err.message);
        }

        return res.status(201).json({
            success: true,
            task: {
                id: task._id,
                taskId: task.taskId,
                title: task.title,
                description: task.description,
                status: task.status,
                priority: task.priority,
                fromDate: task.fromDate,
                dueDate: task.dueDate,
                assigneeId: task.assigneeId,
                assignedBy: task.assignedBy,
                createdAt: task.createdAt
            }
        });


    }
    catch (error) {
        console.error("Create Task Error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }

}
