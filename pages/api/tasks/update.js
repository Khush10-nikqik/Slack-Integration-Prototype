import { connectDB } from "../../../lib/db";
import Task from "../../../lib/models/task";
import User from "../../../lib/models/user";
import Workspace from "../../../lib/models/workspace";
import { sendSlackDM } from "../../../lib/slack";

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
    const task = await Task.findOne({
      _id: taskId,
      tenantId,
      workspaceId,
      $or: [
        { assigneeId: userId },
        { assignedBy: userId }
      ]
    });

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
      const workspace = await Workspace.findById(workspaceId).select('slack.botToken slack.isConnected');
      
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
