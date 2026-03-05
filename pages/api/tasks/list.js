import { connectDB } from "../../../lib/db";
import Task from "../../../lib/models/task";
import User from "../../../lib/models/user";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  const { tenantId, workspaceId, userId } = req.body;

  console.log("🔍 Tasks List Debug:");
  console.log("  - Request tenantId:", tenantId);
  console.log("  - Request workspaceId:", workspaceId);
  console.log("  - Request userId:", userId);

  if (!tenantId || !workspaceId || !userId) {
    return res.status(400).json({ 
      success: false, 
      message: "Tenant ID, Workspace ID, and User ID are required" 
    });
  }

  try {
    await connectDB();

    console.log("🔍 Querying tasks for:");
    console.log("  - tenantId:", tenantId);
    console.log("  - workspaceId:", workspaceId);

    // Find all tasks in the workspace (not just user's tasks)
    const tasks = await Task.find({
      tenantId,
      workspaceId
    })
    .populate('assigneeId', 'name email')
    .populate('assignedBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

    console.log(`📊 Found ${tasks.length} tasks in workspace ${workspaceId}`);

    // Always check for Teams tasks and add them to the list
    console.log("🔍 Checking for Teams tasks to add to dashboard...");
    const teamsTasks = await Task.find({
      taskId: { $regex: '^teams-' }
    })
    .populate('assigneeId', 'name email')
    .populate('assignedBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();
    
    console.log(`📊 Found ${teamsTasks.length} teams-* tasks in database`);
    
    // Combine regular tasks and Teams tasks, removing duplicates
    const allTasks = [...tasks];
    const existingTaskIds = new Set(tasks.map(task => task.taskId));
    
    teamsTasks.forEach(teamsTask => {
      if (!existingTaskIds.has(teamsTask.taskId)) {
        allTasks.push(teamsTask);
        console.log(`  Adding Teams Task: ${teamsTask.taskId} - ${teamsTask.title}`);
      }
    });
    
    console.log(`📊 Total tasks after adding Teams tasks: ${allTasks.length}`);
    
    // Sort all tasks by creation date
    allTasks.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Format tasks for frontend
    const formattedTasks = allTasks.map(task => ({
      id: task._id,
      taskId: task.taskId ? task.taskId.replace('teams-', '#') : task.taskId, // Remove teams- prefix and add # if taskId exists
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
