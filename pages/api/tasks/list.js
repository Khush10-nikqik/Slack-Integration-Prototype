import { connectDB } from "../../../lib/db";
import Task from "../../../lib/models/task";
import User from "../../../lib/models/user";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  const { tenantId, workspaceId, userId } = req.body;

  if (!tenantId || !workspaceId || !userId) {
    return res.status(400).json({ 
      success: false, 
      message: "Tenant ID, Workspace ID, and User ID are required" 
    });
  }

  try {
    await connectDB();

    // Find all tasks in the workspace (not just user's tasks)
    const tasks = await Task.find({
      tenantId,
      workspaceId
    })
    .populate('assigneeId', 'name email')
    .populate('assignedBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

    // Format tasks for frontend
    const formattedTasks = tasks.map(task => ({
      id: task._id,
      taskId: task.taskId,
      title: task.title,
      description: task.description,
      status: task.status || "Backlog",
      priority: task.priority || "Medium",
      fromDate: task.fromDate,
      dueDate: task.dueDate,
      assigneeId: task.assigneeId?._id,
      assigneeName: task.assigneeId?.name,
      assignedBy: task.assignedBy?.name,
      createdAt: task.createdAt
    }));

    res.status(200).json({
      success: true,
      tasks: formattedTasks
    });

  } catch (error) {
    console.error("Error fetching tasks:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}
