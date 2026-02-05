import { sendSlackDM } from "./slack.js";
import Workspace from "./models/workspace.js";
import Task from "./models/task.js";
import User from "./models/user.js";

class NotificationService {
  async sendTaskSummary(workspaceId, frequency = 'daily', customDateRange = null) {
    try {
      console.log(`🔍 Sending task summary for workspace: ${workspaceId}, frequency: ${frequency}`);
      
      // Get workspace details
      const workspace = await Workspace.findById(workspaceId);
      console.log('📋 Workspace found:', workspace?.name);
      console.log('🔗 Slack connected:', workspace?.slack?.isConnected);
      console.log('📧 Notifications enabled:', workspace?.slack?.notifications?.enabled);
      console.log('👤 Manager email:', workspace?.slack?.notifications?.managerEmail);
      console.log('🤖 Has bot token:', !!workspace?.slack?.botToken);
      console.log('🔑 Bot token length:', workspace?.slack?.botToken?.length);
      
      if (!workspace?.slack?.isConnected || !workspace?.slack?.notifications?.enabled) {
        console.log('❌ Slack notifications not enabled for this workspace');
        return { success: false, message: "Slack notifications not enabled for this workspace" };
      }

      if (!workspace.slack.notifications.managerEmail) {
        console.log('❌ No manager email configured');
        return { success: false, message: "No manager email configured" };
      }

      if (!workspace.slack.botToken) {
        console.log('❌ No bot token found');
        return { success: false, message: "No bot token found" };
      }

      // Generate report data
      const reportData = await this.generateReportData(workspaceId, frequency, customDateRange);
      console.log('📊 Report data generated:', reportData.statistics);
      
      // Format message
      const message = this.formatSlackMessage(reportData, frequency, workspace.name);
      console.log('💬 Message formatted, length:', message.length);
      console.log('📝 Message preview:', message.substring(0, 100) + '...');
      
      // Send to manager
      const managerEmail = workspace.slack.notifications.managerEmail;
      console.log('📤 Sending Slack DM to:', managerEmail);
      
      try {
        await sendSlackDM(workspace.slack.botToken, managerEmail, message);
        console.log('✅ Slack DM sent successfully');
      } catch (slackError) {
        console.error('❌ Slack DM sending failed:', slackError);
        return { success: false, message: "Failed to send Slack DM", error: slackError.message };
      }

      return { 
        success: true, 
        message: `Task summary sent to ${managerEmail}`,
        data: reportData
      };

    } catch (error) {
      console.error("❌ Error sending task summary:", error);
      return { success: false, message: "Failed to send task summary", error: error.message };
    }
  }

  async generateReportData(workspaceId, frequency, customDateRange = null) {
    const { startDate, endDate } = this.getDateRange(frequency, customDateRange);
    
    // Get all tasks for the workspace
    const tasks = await Task.find({
      workspaceId,
      createdAt: { 
        $gte: startDate.toISOString(),
        $lte: endDate.toISOString()
      }
    }).populate('assigneeId', 'name email').lean();

    // Calculate statistics
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.status === 'Done').length;
    const overdueTasks = tasks.filter(task => {
      if (!task.dueDate || task.status === 'Done') return false;
      return new Date(task.dueDate) < new Date();
    }).length;

    // Get top overdue tasks
    const topOverdueTasks = tasks
      .filter(task => {
        if (!task.dueDate || task.status === 'Done') return false;
        return new Date(task.dueDate) < new Date();
      })
      .slice(0, 5)
      .map(task => ({
        taskId: task.taskId,
        title: task.title,
        assigneeName: task.assigneeId?.name || 'Unassigned',
        dueDate: task.dueDate
      }));

    // Get recent completions
    const recentCompletions = tasks
      .filter(task => task.status === 'Done')
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .slice(0, 5)
      .map(task => ({
        taskId: task.taskId,
        title: task.title,
        assigneeName: task.assigneeId?.name || 'Unassigned'
      }));

    return {
      frequency,
      dateRange: { startDate: startDate.toISOString(), endDate: endDate.toISOString() },
      statistics: {
        totalTasks,
        completedTasks,
        overdueTasks,
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
      },
      topOverdueTasks,
      recentCompletions
    };
  }

  getDateRange(frequency, customDateRange) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    if (customDateRange) {
      return {
        startDate: new Date(customDateRange.startDate),
        endDate: new Date(customDateRange.endDate)
      };
    }

    let startDate, endDate;

    switch (frequency) {
      case 'daily':
        startDate = new Date(today);
        endDate = new Date(today);
        endDate.setHours(23, 59, 59, 999);
        break;
        
      case 'weekly':
        // Start of current week (Monday)
        startDate = new Date(today);
        const dayOfWeek = today.getDay();
        const diff = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
        startDate.setDate(diff);
        startDate.setHours(0, 0, 0, 0);
        
        // End of current week (Sunday)
        endDate = new Date(startDate);
        endDate.setDate(startDate.getDate() + 6);
        endDate.setHours(23, 59, 59, 999);
        break;
        
      case 'monthly':
        // Start of current month
        startDate = new Date(today.getFullYear(), today.getMonth(), 1);
        
        // End of current month
        endDate = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        endDate.setHours(23, 59, 59, 999);
        break;
        
      default:
        startDate = new Date(today);
        endDate = new Date(today);
        endDate.setHours(23, 59, 59, 999);
    }

    return { startDate, endDate };
  }

  formatSlackMessage(reportData, frequency, workspaceName) {
    const { statistics, topOverdueTasks, recentCompletions, dateRange } = reportData;
    const frequencyEmoji = {
      daily: '📅',
      weekly: '📊',
      monthly: '📈'
    };

    let message = `${frequencyEmoji[frequency]} *${frequency.charAt(0).toUpperCase() + frequency.slice(1)} Task Summary - ${workspaceName}*\n`;
    message += `📅 *Date Range:* ${new Date(dateRange.startDate).toLocaleDateString()} - ${new Date(dateRange.endDate).toLocaleDateString()}\n\n`;

    // Statistics section
    message += `📈 *Statistics:*\n`;
    message += `• Total Tasks: ${statistics.totalTasks}\n`;
    message += `• Completed Tasks: ${statistics.completedTasks} (${statistics.completionRate}%)\n`;
    message += `• Overdue Tasks: ${statistics.overdueTasks} ${statistics.overdueTasks > 0 ? '⚠️' : ''}\n\n`;

    // Overdue tasks section
    if (topOverdueTasks.length > 0) {
      message += `🔥 *Top Priority Overdue:*\n`;
      topOverdueTasks.forEach(task => {
        message += `• [#${task.taskId}] ${task.title} - Assigned to: ${task.assigneeName}\n`;
      });
      message += '\n';
    }

    // Recent completions section
    if (recentCompletions.length > 0) {
      message += `📋 *Recent Completions:*\n`;
      recentCompletions.forEach(task => {
        message += `• [#${task.taskId}] ${task.title} - Completed by: ${task.assigneeName}\n`;
      });
    }

    return message;
  }

  async testNotification(workspaceId) {
    return await this.sendTaskSummary(workspaceId, 'daily');
  }

  async generateAndSendReport(workspaceId, frequency, customDateRange = null) {
    return await this.sendTaskSummary(workspaceId, frequency, customDateRange);
  }
}

export default new NotificationService();
export { generateAndSendReport };
