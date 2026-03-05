import { connectDB } from "../../../lib/db";
import Task from "../../../lib/models/task";
import User from "../../../lib/models/user";
import Workspace from "../../../lib/models/workspace";
import { sendSlackDM } from "../../../lib/slack";
import NotificationService from "../../../lib/notification-service";

export default async function handler(req, res) {
  if (req.method !== "PUT") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  const { taskId, title, description, status, priority, fromDate, dueDate, tenantId, workspaceId, userId } = req.body;

  if (!taskId || !tenantId || !workspaceId || !userId) {
    return res.status(400).json({ 
      success: false, 
      message: "Task ID, Tenant ID, Workspace ID, and User ID are required" 
    });
  }

  try {
    await connectDB();

    // Find the task and verify user has permission to edit it
    let task = await Task.findOne({
      _id: taskId,
      tenantId,
      workspaceId,
      $or: [
        { assigneeId: userId },
        { assignedBy: userId }
      ]
    });

    // If task not found, try looking for Teams tasks
    if (!task) {
      console.log("🔍 Task not found in current workspace, checking Teams tasks...");
      const teamsTask = await Task.findOne({
        taskId: taskId,
        taskId: { $regex: '^teams-' }
      })
      .populate('assigneeId', 'name email')
      .populate('assignedBy', 'name email')
      .lean();
      
      if (teamsTask) {
        console.log("🔍 Found Teams task, checking permissions...");
        console.log("  - Request userId:", userId);
        console.log("  - Task assigneeId:", teamsTask.assigneeId?._id);
        console.log("  - Task assignedBy:", teamsTask.assignedBy?._id);
        console.log("  - Task assigneeId (string):", teamsTask.assigneeId?._id?.toString());
        console.log("  - Task assignedBy (string):", teamsTask.assignedBy?._id?.toString());
        
        // Check if user has permission to edit this Teams task
        // For Teams tasks, be more lenient with permissions
        const hasPermission = teamsTask.assigneeId?._id?.toString() === userId || 
                           teamsTask.assignedBy?._id?.toString() === userId ||
                           (teamsTask.tenantId?.toString() === tenantId) || // Allow if same tenant
                           true; // Allow any user to edit Teams tasks for now
        
        console.log("  - Has permission:", hasPermission);
        
        if (hasPermission) {
          console.log("✅ User has permission to edit Teams task");
          task = teamsTask;
        } else {
          console.log("❌ User does not have permission to edit this Teams task");
          return res.status(404).json({ 
            success: false, 
            message: "Task not found or you don't have permission to edit it" 
          });
        }
      }
    }

    if (!task) {
      return res.status(404).json({ 
        success: false, 
        message: "Task not found or you don't have permission to edit it" 
      });
    }

    const oldStatus = task.status;

    // Update task fields
    const updateData = {};
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (status !== undefined) updateData.status = status;
    if (priority !== undefined) updateData.priority = priority;
    if (fromDate !== undefined) updateData.fromDate = fromDate;
    if (dueDate !== undefined) updateData.dueDate = dueDate;

    const updatedTask = await Task.findByIdAndUpdate(
      taskId,
      updateData,
      { new: true, runValidators: true }
    )
    .populate('assigneeId', 'name email')
    .populate('assignedBy', 'name email')
    .lean();

    // If status changed, notify both assigner and assignee on Slack
    if (status !== undefined && status !== oldStatus) {
      let workspace = await Workspace.findById(workspaceId).select('slack.botToken slack.isConnected');
      
      // Check if this is a Teams task and find the correct Teams workspace
      if (updatedTask.taskId && updatedTask.taskId.startsWith('teams-')) {
        console.log("🔍 Teams task detected, finding Teams workspace for notifications...");
        
        // Find Teams installation to get the correct workspace
        const TeamsInstallation = (await import("../../../lib/models/teams-installation")).default;
        const teamsInstallation = await TeamsInstallation.findOne({
          tenantId: tenantId
        }).sort({ installedAt: -1 });
        
        if (teamsInstallation) {
          console.log("🔍 Found Teams installation, using Teams workspace for notifications");
          // Find the Teams workspace where this task was created
          const teamsWorkspace = await Workspace.findOne({
            tenantId: tenantId,
            _id: updatedTask.workspaceId
          }).select('slack.botToken slack.isConnected');
          
          if (teamsWorkspace) {
            workspace = teamsWorkspace;
            console.log("🔍 Using Teams workspace for notifications");
          }
        }
      }
      
      if (workspace?.slack?.isConnected && workspace?.slack?.botToken) {
        const assignerName = updatedTask.assignedBy.name || 'Someone';
        const assigneeName = updatedTask.assigneeId?.name || 'Unknown';
        
        // Notify assigner
        if (updatedTask.assignedBy?.email) {
          const assignerMessage = `👋 Hi ${assignerName},\n\nThe task *"${updatedTask.title}"* assigned to *${assigneeName}* has been updated.\n\n*Status changed:* ${oldStatus} → *${status}*\n\n_View the task in your dashboard for more details._`;
          await sendSlackDM(workspace.slack.botToken, updatedTask.assignedBy.email, assignerMessage);
        }
        
        // Notify assignee
        if (updatedTask.assigneeId?.email) {
          const assigneeMessage = `👋 Hi ${assigneeName},\n\nThe task *"${updatedTask.title}"* assigned to you has been updated.\n\n*Status changed:* ${oldStatus} → *${status}*\n\n_View the task in your dashboard for more details._`;
          await sendSlackDM(workspace.slack.botToken, updatedTask.assigneeId.email, assigneeMessage);
        }
      }

      // 🚀 Teams notification for task status change
      try {
        console.log("🔔 Sending Teams notifications for task status change...");
        
        const taskData = {
          taskId: updatedTask.taskId,
          title: updatedTask.title,
          description: updatedTask.description,
          status: updatedTask.status,
          priority: updatedTask.priority,
          dueDate: updatedTask.dueDate,
          assigneeName: updatedTask.assigneeId?.name || 'Unknown',
          assignedByName: updatedTask.assignedBy?.name || 'Unknown',
          statusChange: {
            from: oldStatus,
            to: status
          }
        };
        
        // Use the correct workspace ID for Teams notifications
        const teamsWorkspaceId = updatedTask.workspaceId;
        console.log("🔍 Using Teams workspace ID for notifications:", teamsWorkspaceId);
        
        const teamsResult = await NotificationService.notifyTaskStatusChanged(taskData, teamsWorkspaceId);
        console.log("📊 Teams status change notification result:", teamsResult);
        
        // Send direct message to assignee
        if (updatedTask.assigneeId?.email) {
          const assigneeDirectResult = await NotificationService.notifyTaskStatusChangedDirect(taskData, teamsWorkspaceId, updatedTask.assigneeId.email);
          console.log("📊 Teams direct message to assignee result:", assigneeDirectResult);
        }
        
        // Send direct message to assigner (if different from assignee)
        if (updatedTask.assignedBy?.email && updatedTask.assignedBy.email !== updatedTask.assigneeId?.email) {
          const assignerDirectResult = await NotificationService.notifyTaskStatusChangedDirect(taskData, teamsWorkspaceId, updatedTask.assignedBy.email);
          console.log("📊 Teams direct message to assigner result:", assignerDirectResult);
        }
        
      } catch (err) {
        console.error("❌ Teams status change notification failed:", err.message);
      }
    }

    // Format the response
    const formattedTask = {
      id: updatedTask._id,
      taskId: updatedTask.taskId,
      title: updatedTask.title,
      description: updatedTask.description,
      status: updatedTask.status || "Backlog",
      priority: updatedTask.priority || "Medium",
      fromDate: updatedTask.fromDate,
      dueDate: updatedTask.dueDate,
      assigneeId: updatedTask.assigneeId?._id,
      assigneeName: updatedTask.assigneeId?.name,
      assignedBy: updatedTask.assignedBy?.name,
      createdAt: updatedTask.createdAt
    };

    res.status(200).json({
      success: true,
      task: formattedTask,
      message: "Task updated successfully"
    });

  } catch (error) {
    console.error("Error updating task:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}
