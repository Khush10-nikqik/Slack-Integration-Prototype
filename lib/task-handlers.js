import { connectDB } from "./db.js";
import Task from "./models/task.js";
import User from "./models/user.js";

export async function createTask(taskData) {
    await connectDB();
    
    try {
        // Handle assignee lookup
        let assigneeId = taskData.userId; // Default to creator
        let assigneeName = taskData.userName || 'Unknown';
        
        if (taskData.assignee) {
            const assignee = await User.findOne({ 
                name: new RegExp(taskData.assignee, 'i'),
                workspaceId: taskData.workspaceId 
            });
            if (assignee) {
                assigneeId = assignee._id;
                assigneeName = assignee.name;
            }
        }

        // Parse due date
        let dueDate = null;
        if (taskData.dueDate) {
            dueDate = parseDueDate(taskData.dueDate);
        }

        const task = new Task({
            taskId: `TASK-${Date.now()}`, // Generate unique ID
            title: taskData.title || 'New Task',
            description: taskData.description || '',
            priority: taskData.priority || 'Medium',
            status: 'Backlog',
            assigneeId,
            assignedBy: taskData.assignedBy,
            workspaceId: taskData.workspaceId,
            tenantId: taskData.tenantId,
            dueDate: dueDate ? dueDate.toISOString().split('T')[0] : null,
            fromDate: new Date().toISOString().split('T')[0]
        });

        const savedTask = await task.save();
        
        return {
            success: true,
            taskId: savedTask.taskId || savedTask._id,
            title: savedTask.title,
            assigneeName: assigneeName, // Use the name we looked up earlier
            priority: savedTask.priority,
            status: savedTask.status,
            dueDate: savedTask.dueDate
        };

    } catch (error) {
        console.error("❌ Create task error:", error);
        return { error: error.message };
    }
}

export async function listTasks(filters) {
    await connectDB();
    
    try {
        console.log("🔍 List tasks debug:", { filters });
        
        const query = {
            tenantId: filters.tenantId
        };

        // Filter by assignee if specified
        if (filters.userId) {
            query.assigneeId = filters.userId;
        }

        // Filter by status if specified
        if (filters.status) {
            query.status = filters.status;
        }

        console.log("🔍 Task query (cross-workspace):", JSON.stringify(query, null, 2));

        const tasks = await Task.find(query)
            .populate('assigneeId', 'name')
            .sort({ createdAt: -1 })
            .limit(50);

        // DEBUG: Check what tasks exist in database
        const allTasks = await Task.find({});
        console.log("🔍 All tasks in DB:", allTasks.length);
        
        // Check if any tasks are assigned to this user (across all workspaces)
        const userTasksAnywhere = await Task.find({ assigneeId: filters.userId });
        console.log("🔍 Tasks assigned to this user (any workspace):", userTasksAnywhere.length);
        
        if (userTasksAnywhere.length > 0) {
            console.log("🔍 User's tasks across workspaces:");
            userTasksAnywhere.slice(0, 3).forEach((task, i) => {
                console.log(`Task ${i + 1}:`, {
                    title: task.title,
                    assigneeId: task.assigneeId?.toString(),
                    workspaceId: task.workspaceId?.toString(),
                    tenantId: task.tenantId?.toString()
                });
            });
        }
        
        if (allTasks.length > 0) {
            console.log("🔍 Sample task:", {
                _id: allTasks[0]._id.toString(),
                title: allTasks[0].title,
                assigneeId: allTasks[0].assigneeId?.toString(),
                workspaceId: allTasks[0].workspaceId?.toString(),
                tenantId: allTasks[0].tenantId?.toString()
            });
        }

        console.log("🔍 Tasks found:", tasks.length);

        const formattedTasks = tasks.map(task => ({
            taskId: task.taskId || task._id,
            title: task.title,
            assigneeName: task.assigneeId?.name || 'Unknown',
            priority: task.priority,
            status: task.status,
            dueDate: task.dueDate || null
        }));

        console.log("🔍 Returning tasks:", formattedTasks.length);
        return { tasks: formattedTasks };

    } catch (error) {
        console.error("❌ List tasks error:", error);
        return { error: error.message };
    }
}

export async function updateTask(updateData) {
    await connectDB();
    
    try {
        const query = {
            workspaceId: updateData.workspaceId,
            $or: [
                { taskId: updateData.taskId },
                { _id: updateData.taskId }
            ]
        };

        const update = {};
        
        if (updateData.status) {
            update.status = updateData.status;
        }
        
        if (updateData.priority) {
            update.priority = updateData.priority;
        }
        
        update.updatedAt = new Date();

        const task = await Task.findOneAndUpdate(query, update, { new: true });
        
        if (!task) {
            return { error: "Task not found" };
        }

        return {
            taskId: task.taskId || task._id,
            title: task.title,
            status: task.status,
            updatedByName: updateData.userName || 'Unknown'
        };

    } catch (error) {
        console.error("❌ Update task error:", error);
        return { error: error.message };
    }
}

export async function getTaskStatus(queryData) {
    await connectDB();
    
    try {
        console.log("🔍 Get task status debug:", queryData);
        
        const query = {
            workspaceId: queryData.workspaceId,
            tenantId: queryData.tenantId
        };

        // Try to find by taskId first, then by _id as fallback
        if (queryData.taskId) {
            query.$or = [
                { taskId: queryData.taskId },
                { _id: queryData.taskId }
            ];
        }

        const task = await Task.findOne(query).populate('assigneeId', 'name');
        
        console.log("🔍 Task found:", task);
        
        if (!task) {
            return { error: "Task not found" };
        }

        return {
            taskId: task.taskId || task._id,
            title: task.title,
            description: task.description,
            status: task.status,
            priority: task.priority,
            assigneeName: task.assigneeId?.name || 'Unknown',
            dueDate: task.dueDate || null
        };

    } catch (error) {
        console.error("❌ Get task status error:", error);
        return { error: error.message };
    }
}

export async function getOverdueTasks(filters) {
    await connectDB();
    
    try {
        console.log("🔍 Overdue tasks debug:", { filters });
        
        const today = new Date().toISOString().split('T')[0];
        
        const query = {
            tenantId: filters.tenantId,
            dueDate: { $lt: today }, // Tasks with due date before today
            status: { $nin: ['Done', 'Completed', 'Cancelled'] } // Not completed tasks
        };

        // Filter by assignee if specified
        if (filters.userId) {
            query.assigneeId = filters.userId;
        }

        console.log("🔍 Overdue tasks query (cross-workspace):", JSON.stringify(query, null, 2));

        const tasks = await Task.find(query)
            .populate('assigneeId', 'name')
            .sort({ dueDate: 1 }) // Sort by due date (oldest first)
            .limit(50);

        console.log("🔍 Overdue tasks found:", tasks.length);

        const formattedTasks = tasks.map(task => ({
            taskId: task.taskId || task._id,
            title: task.title,
            assigneeName: task.assigneeId?.name || 'Unknown',
            priority: task.priority,
            status: task.status,
            dueDate: task.dueDate || null
        }));

        return { tasks: formattedTasks };

    } catch (error) {
        console.error("❌ Overdue tasks error:", error);
        return { error: error.message };
    }
}

export async function getTasksByPriority(filters) {
    await connectDB();
    
    try {
        console.log("🔍 Priority tasks debug:", { filters });
        
        const query = {
            tenantId: filters.tenantId,
            status: { $nin: ['Done', 'Completed', 'Cancelled'] } // Not completed tasks
        };

        // Filter by assignee if specified
        if (filters.userId) {
            query.assigneeId = filters.userId;
        }

        // Filter by priority if specified
        if (filters.priority) {
            const priorityMap = {
                'high': 'High',
                'critical': 'Critical', 
                'urgent': 'Urgent',
                'medium': 'Medium',
                'low': 'Low'
            };
            query.priority = priorityMap[filters.priority.toLowerCase()] || filters.priority;
        }

        console.log("🔍 Priority tasks query (cross-workspace):", JSON.stringify(query, null, 2));

        const tasks = await Task.find(query)
            .populate('assigneeId', 'name')
            .sort({ priority: 1, createdAt: -1 }) // Sort by priority then creation date
            .limit(50);

        console.log("🔍 Priority tasks found:", tasks.length);

        const formattedTasks = tasks.map(task => ({
            taskId: task.taskId || task._id,
            title: task.title,
            assigneeName: task.assigneeId?.name || 'Unknown',
            priority: task.priority,
            status: task.status,
            dueDate: task.dueDate || null
        }));

        return { tasks: formattedTasks };

    } catch (error) {
        console.error("❌ Priority tasks error:", error);
        return { error: error.message };
    }
}

function parseDueDate(dateInput) {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const nextWeek = new Date(today);
    nextWeek.setDate(nextWeek.getDate() + 7);
    
    const dateMap = {
        'today': today,
        'tomorrow': tomorrow,
        'next week': nextWeek
    };
    
    const normalizedInput = dateInput.toLowerCase().trim();
    
    if (dateMap[normalizedInput]) {
        return dateMap[normalizedInput];
    }
    
    // Try to parse YYYY-MM-DD
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (dateRegex.test(dateInput)) {
        return new Date(dateInput);
    }
    
    return null;
}
