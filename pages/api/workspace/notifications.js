import { connectDB } from '../../../lib/db.js';
import Workspace from '../../../lib/models/workspace.js';
import Task from '../../../lib/models/task.js';
import User from '../../../lib/models/user.js';
import '../../../lib/models/tenant.js'; // Import to register the schema
import { sendSlackDM } from '../../../lib/slack.js';

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'PUT' && req.method !== 'POST') {
    return res.status(405).json({ 
      success: false, 
      message: 'Method not allowed' 
    });
  }

  try {
    await connectDB();

    if (req.method === 'GET') {
      // Get notification settings
      const { workspaceId } = req.query;
      
      if (!workspaceId) {
        return res.status(400).json({ 
          success: false, 
          message: 'Workspace ID is required' 
        });
      }

      const workspace = await Workspace.findById(workspaceId);
      
      if (!workspace) {
        return res.status(404).json({ 
          success: false, 
          message: 'Workspace not found' 
        });
      }

      return res.status(200).json({
        success: true,
        settings: workspace.slack?.notifications || {
          enabled: false,
          managerEmail: '',
          frequency: {
            daily: { enabled: false, time: '09:00' },
            weekly: { enabled: false, day: 'monday', time: '09:00' },
            monthly: { enabled: false, day: 1, time: '09:00' }
          }
        }
      });
    }

    if (req.method === 'PUT') {
      // Update notification settings
      const { workspaceId, tenantId, settings } = req.body;
      
      if (!workspaceId) {
        return res.status(400).json({ 
          success: false, 
          message: 'Workspace ID is required' 
        });
      }

      console.log('📝 Updating notification settings:', JSON.stringify(settings, null, 2));

      const workspace = await Workspace.findByIdAndUpdate(
        workspaceId,
        { 'slack.notifications': settings },
        { new: true, runValidators: true }
      );

      if (!workspace) {
        return res.status(404).json({ 
          success: false, 
          message: 'Workspace not found' 
        });
      }

      console.log('✅ Settings saved to database:', JSON.stringify(workspace.slack.notifications, null, 2));

      // Reinitialize scheduler to pick up new settings
      try {
        const SchedulerInit = (await import('../../../lib/scheduler-init.js')).default;
        await SchedulerInit.initializeScheduler();
        console.log('🔄 Scheduler reinitialized after settings update');
      } catch (error) {
        console.error('⚠️ Failed to reinitialize scheduler:', error);
      }

      return res.status(200).json({
        success: true,
        message: 'Notification settings updated successfully',
        settings: workspace.slack.notifications
      });
    }

    if (req.method === 'POST') {
      // Send test notification
      const { workspaceId, tenantId, frequency } = req.body;
      
      if (!workspaceId || !frequency) {
        return res.status(400).json({ 
          success: false, 
          message: 'Workspace ID and frequency are required' 
        });
      }

      const workspace = await Workspace.findById(workspaceId);
      
      if (!workspace || !workspace.slack?.isConnected) {
        return res.status(400).json({ 
          success: false, 
          message: 'Workspace not found or Slack not connected' 
        });
      }

      const settings = workspace.slack.notifications;
      if (!settings?.enabled || !settings.managerEmail) {
        return res.status(400).json({ 
          success: false, 
          message: 'Notifications not enabled or manager email not set' 
        });
      }

      // Generate task summary
      const summary = await generateTaskSummary(workspaceId, frequency, settings);
      
      if (!summary) {
        return res.status(500).json({ 
          success: false, 
          message: 'Failed to generate task summary' 
        });
      }

      // Send Slack message
      await sendSlackDM(workspace.slack.botToken, settings.managerEmail, summary);

      return res.status(200).json({
        success: true,
        message: `${frequency} test notification sent successfully`
      });
    }

  } catch (error) {
    console.error('Notification API error:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Internal server error',
      error: error.message 
    });
  }
}

async function generateTaskSummary(workspaceId, frequency, settings) {
  try {
    const now = new Date();
    let startDate, endDate, title;

    switch (frequency) {
      case 'daily':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        title = 'Daily Task Summary';
        break;
      
      case 'weekly':
        const dayOfWeek = now.getDay();
        const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);
        endDate = new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000);
        title = 'Weekly Task Summary';
        break;
      
      case 'monthly':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        title = 'Monthly Task Summary';
        break;
      
      default:
        return null;
    }

    const tasks = await Task.find({
      workspaceId,
      createdAt: {
        $gte: startDate.toISOString(),
        $lt: endDate.toISOString()
      }
    }).populate('assigneeId assignedBy');

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.status === 'Done').length;
    const overdueTasks = await Task.find({
      workspaceId,
      status: { $ne: 'Done' },
      dueDate: { $lt: now.toISOString().split('T')[0] }
    }).populate('assigneeId');

    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const message = `📅 ${title} - Test Report
📅 Date Range: ${startDate.toISOString().split('T')[0]} - ${endDate.toISOString().split('T')[0]}

📈 Statistics:
• Total Tasks: ${totalTasks}
• Completed Tasks: ${completedTasks} (${completionRate}%)
• Overdue Tasks: ${overdueTasks.length} ⚠️

${overdueTasks.length > 0 ? `
🔥 Top Priority Overdue:
${overdueTasks.slice(0, 3).map(task => 
  `• [#${task.taskId || 'N/A'}] ${task.title} - Assigned to: ${task.assigneeId?.email || 'Unassigned'}`
).join('\n')}
` : ''}

📋 Recent Completions:
${tasks.filter(task => task.status === 'Done').slice(-3).map(task => 
  `• [#${task.taskId || 'N/A'}] ${task.title} - Completed by: ${task.assignedBy?.email || 'Unknown'}`
).join('\n')}

_This is a test notification from the task management system._`;

    return message;

  } catch (error) {
    console.error('Error generating task summary:', error);
    return null;
  }
}
