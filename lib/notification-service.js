/**
 * Notification Service
 * 
 * This service handles sending notifications across multiple platforms (Slack, Teams)
 * for task summaries, assignments, and other system events. It provides a unified
 * interface for sending notifications while managing platform-specific formatting
 * and delivery methods.
 * 
 * Features:
 * - Multi-platform notification support (Slack, Teams)
 * - Task summary generation and formatting
 * - Scheduled and manual notifications
 * - Workspace-specific notification settings
 * - Comprehensive error handling and logging
 * - Template-based message formatting
 */

import { sendSlackDM } from "./slack.js";
import { sendProactiveTeamsMessage, sendTeamsDirectMessage } from "./teams-bot.js";
import Workspace from "./models/workspace.js";
import Task from "./models/task.js";
import User from "./models/user.js";
import WorkspaceTeamsLink from "./models/workspace-teams-link.js";

class NotificationService {
  /**
   * Sends task summary report to configured notification channels
   * 
   * This method generates a task summary report based on the specified frequency
   * or custom date range, then sends it to all configured notification channels
   * (Slack DM, Teams channels, etc.)
   * 
   * @param {string} workspaceId - Target workspace ID
   * @param {string} [frequency='daily'] - Report frequency (daily, weekly, monthly)
   * @param {Object|null} [customDateRange=null] - Custom date range for reports
   * @param {string} customDateRange.startDate - Start date (ISO string)
   * @param {string} customDateRange.endDate - End date (ISO string)
   * @returns {Promise<Object>} Result object with success status and details
   */
  async sendTaskSummary(workspaceId, frequency = 'daily', customDateRange = null) {
    try {
      console.log(`🔍 Sending task summary for workspace: ${workspaceId}, frequency: ${frequency}`);
      
      // Retrieve workspace configuration and settings
      const workspace = await Workspace.findById(workspaceId);
      console.log('📋 Workspace found:', workspace?.name);
      console.log('🔗 Slack connected:', workspace?.slack?.isConnected);
      console.log('📧 Notifications enabled:', workspace?.slack?.notifications?.enabled);
      console.log('👤 Manager email:', workspace?.slack?.notifications?.managerEmail);
      console.log('🤖 Has bot token:', !!workspace?.slack?.botToken);
      console.log('🔑 Bot token length:', workspace?.slack?.botToken?.length);
      
      // Validate that notifications are enabled for this workspace
      if (!workspace?.slack?.notifications?.enabled) {
        console.log('❌ Notifications not enabled for this workspace');
        return { success: false, message: "Notifications not enabled for this workspace" };
      }

      // Generate comprehensive report data with statistics and task details
      const reportData = await this.generateReportData(workspaceId, frequency, customDateRange);
      console.log('📊 Report data generated:', reportData.statistics);
      
      // Initialize results object to track delivery status across platforms
      const results = {
        slack: { success: false, message: '' },
        teams: { success: false, message: '', channelResults: [], dmResults: [] }
      };

      // Send notification to Slack if properly configured
      // Requires: Slack connection, manager email, and bot token
      if (workspace?.slack?.isConnected && workspace.slack.notifications.managerEmail && workspace.slack.botToken) {
        // Format message specifically for Slack's markdown and character limits
        const slackMessage = this.formatSlackMessage(reportData, frequency, workspace.name);
        console.log('💬 Slack message formatted, length:', slackMessage.length);
        
        try {
          // Send direct message to manager via Slack
          await sendSlackDM(workspace.slack.botToken, workspace.slack.notifications.managerEmail, slackMessage);
          console.log('✅ Slack DM sent successfully');
          results.slack = { 
            success: true, 
            message: `Slack summary sent to ${workspace.slack.notifications.managerEmail}` 
          };
        } catch (slackError) {
          console.error('❌ Slack DM sending failed:', slackError);
          results.slack = { 
            success: false, 
            message: "Failed to send Slack DM", 
            error: slackError.message 
          };
        }
      } else {
        console.log('ℹ️ Slack not configured - skipping Slack notifications');
        results.slack = { 
          success: true, 
          message: "Slack not configured - skipped" 
        };
      }

      // Send to Teams channels and DMs
      const teamsResults = await this.sendTeamsTaskSummary(workspaceId, reportData, frequency, workspace.name);
      results.teams = teamsResults;

      return { 
        success: results.slack.success || results.teams.success, 
        message: `Task summary sent. Slack: ${results.slack.success ? '✅' : '❌'}, Teams: ${results.teams.success ? '✅' : '❌'}`,
        data: reportData,
        details: results
      };

    } catch (error) {
      console.error("❌ Error sending task summary:", error);
      return { success: false, message: "Failed to send task summary", error: error.message };
    }
  }

  async sendTeamsTaskSummary(workspaceId, reportData, frequency, workspaceName) {
    try {
      console.log(`🔍 Sending Teams task summary for workspace: ${workspaceId}, frequency: ${frequency}`);
      
      const results = {
        success: false,
        message: '',
        channelResults: [],
        dmResults: []
      };

      // Find all linked Teams channels for this workspace
      const teamLinks = await WorkspaceTeamsLink.find({ workspaceId });
      
      if (teamLinks.length === 0) {
        console.log('ℹ️ No Teams channels linked to this workspace');
        return { 
          success: true, 
          message: 'No Teams channels linked', 
          channelResults: [], 
          dmResults: [] 
        };
      }
      
      console.log(`📡 Found ${teamLinks.length} linked Teams channels`);
      
      let channelSuccessCount = 0;
      let channelErrors = [];
      
      // Create summary card data for Teams
      const summaryCardData = this.createTeamsSummaryCardData(reportData, frequency, workspaceName);
      
      // Send notification to each linked Teams channel
      for (const link of teamLinks) {
        try {
          console.log(`🔍 Processing Teams link for summary:`, {
            id: link._id,
            teamsTeamId: link.teamsTeamId,
            teamsChannelId: link.teamsChannelId,
            teamName: link.teamName,
            channelName: link.channelName,
            hasConversationReference: !!link.conversationReference,
            conversationId: link.conversationReference?.conversation?.id
          });
          
          if (!link.conversationReference) {
            console.error('❌ No conversation reference for Teams link:', link._id);
            channelErrors.push(`Missing conversation reference for channel: ${link.channelName || 'Unknown'}`);
            continue;
          }
          
          console.log(`📤 Sending summary to Teams channel: ${link.channelName || link.teamsChannelId} (Team: ${link.teamName || link.teamsTeamId})`);
          
          const success = await sendProactiveTeamsMessage(link.conversationReference, summaryCardData);
          
          if (success) {
            channelSuccessCount++;
            console.log(`✅ Successfully sent summary to: ${link.channelName || link.teamsChannelId}`);
            results.channelResults.push({
              channelName: link.channelName || link.teamsChannelId,
              success: true,
              message: 'Summary sent successfully'
            });
          } else {
            channelErrors.push(`Failed to send summary to: ${link.channelName || link.teamsChannelId}`);
            results.channelResults.push({
              channelName: link.channelName || link.teamsChannelId,
              success: false,
              message: 'Failed to send summary'
            });
          }
          
        } catch (error) {
          console.error(`❌ Error sending summary to Teams channel ${link.teamsChannelId}:`, error);
          channelErrors.push(`Error for ${link.channelName || link.teamsChannelId}: ${error.message}`);
          results.channelResults.push({
            channelName: link.channelName || link.teamsChannelId,
            success: false,
            message: error.message
          });
        }
      }

      // Send DM to manager if configured
      const workspace = await Workspace.findById(workspaceId);
      if (workspace?.slack?.notifications?.managerEmail) {
        try {
          console.log(`📤 Sending Teams summary DM to manager: ${workspace.slack.notifications.managerEmail}`);
          const dmSuccess = await sendTeamsDirectMessage(workspace.slack.notifications.managerEmail, summaryCardData);
          
          if (dmSuccess) {
            console.log(`✅ Successfully sent Teams summary DM to: ${workspace.slack.notifications.managerEmail}`);
            results.dmResults.push({
              email: workspace.slack.notifications.managerEmail,
              success: true,
              message: 'Summary DM sent successfully'
            });
          } else {
            results.dmResults.push({
              email: workspace.slack.notifications.managerEmail,
              success: false,
              message: 'Failed to send summary DM'
            });
          }
        } catch (dmError) {
          console.error(`❌ Error sending Teams summary DM:`, dmError);
          results.dmResults.push({
            email: workspace.slack.notifications.managerEmail,
            success: false,
            message: dmError.message
          });
        }
      }
      
      results.success = channelSuccessCount > 0 || results.dmResults.some(r => r.success);
      results.message = `Teams summary sent to ${channelSuccessCount}/${teamLinks.length} channels. DM: ${results.dmResults.filter(r => r.success).length}/${results.dmResults.length} sent`;
      
      console.log(`🎯 Teams summary result:`, results);
      return results;
      
    } catch (error) {
      console.error('❌ Error in sendTeamsTaskSummary:', error);
      return { 
        success: false, 
        message: 'Failed to send Teams task summary', 
        error: error.message,
        channelResults: [],
        dmResults: []
      };
    }
  }

  createTeamsSummaryCardData(reportData, frequency, workspaceName) {
    const { statistics, topOverdueTasks, recentCompletions, dateRange } = reportData;
    const frequencyEmoji = {
      daily: '📅',
      weekly: '📊',
      monthly: '📈'
    };

    return {
      title: `${frequencyEmoji[frequency]} ${frequency.charAt(0).toUpperCase() + frequency.slice(1)} Task Summary - ${workspaceName}`,
      taskId: `SUMMARY-${frequency.toUpperCase()}-${Date.now()}`,
      status: 'Summary',
      priority: 'Normal',
      assigneeName: 'Task Management System',
      assignedByName: 'System',
      description: `Task summary for ${new Date(dateRange.startDate).toLocaleDateString()} - ${new Date(dateRange.endDate).toLocaleDateString()}`,
      dueDate: null,
      statusChange: null,
      summaryData: {
        frequency,
        statistics,
        topOverdueTasks,
        recentCompletions,
        dateRange
      }
    };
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

  async notifyTaskCreated(taskData, workspaceId) {
    try {
      console.log(`🔔 Notifying Teams channels for new task: ${taskData.taskId} in workspace: ${workspaceId}`);
      
      // Find all linked Teams channels for this workspace
      const teamLinks = await WorkspaceTeamsLink.find({ workspaceId });
      
      if (teamLinks.length === 0) {
        console.log('ℹ️ No Teams channels linked to this workspace');
        return { success: true, message: 'No Teams channels linked', sentCount: 0 };
      }
      
      console.log(`📡 Found ${teamLinks.length} linked Teams channels`);
      
      let successCount = 0;
      let errors = [];
      
      // Send notification to each linked Teams channel
      for (const link of teamLinks) {
        try {
          console.log(`🔍 Processing Teams link:`, {
            id: link._id,
            teamsTeamId: link.teamsTeamId,
            teamsChannelId: link.teamsChannelId,
            teamName: link.teamName,
            channelName: link.channelName,
            hasConversationReference: !!link.conversationReference,
            conversationId: link.conversationReference?.conversation?.id
          });
          
          if (!link.conversationReference) {
            console.error('❌ No conversation reference for Teams link:', link._id);
            errors.push(`Missing conversation reference for channel: ${link.channelName || 'Unknown'}`);
            continue;
          }
          
          console.log(`📤 Sending to Teams channel: ${link.channelName || link.teamsChannelId} (Team: ${link.teamName || link.teamsTeamId})`);
          
          const success = await sendProactiveTeamsMessage(link.conversationReference, taskData);
          
          if (success) {
            successCount++;
            console.log(`✅ Successfully sent to: ${link.channelName || link.teamsChannelId}`);
          } else {
            errors.push(`Failed to send to: ${link.channelName || link.teamsChannelId}`);
          }
          
        } catch (error) {
          console.error(`❌ Error sending to Teams channel ${link.teamsChannelId}:`, error);
          errors.push(`Error for ${link.channelName || link.teamsChannelId}: ${error.message}`);
        }
      }
      
      const result = {
        success: successCount > 0,
        message: `Sent to ${successCount}/${teamLinks.length} Teams channels`,
        sentCount: successCount,
        totalCount: teamLinks.length,
        errors: errors.length > 0 ? errors : undefined
      };
      
      console.log(`🎯 Teams notification result:`, result);
      return result;
      
    } catch (error) {
      console.error('❌ Error in notifyTaskCreated:', error);
      return { 
        success: false, 
        message: 'Failed to send Teams notifications', 
        error: error.message 
      };
    }
  }

  async notifyTaskStatusChanged(taskData, workspaceId) {
    try {
      console.log(`🔔 Notifying Teams channels for task status change: ${taskData.taskId} (${taskData.statusChange?.from} → ${taskData.statusChange?.to}) in workspace: ${workspaceId}`);
      
      // Find all linked Teams channels for this workspace
      const teamLinks = await WorkspaceTeamsLink.find({ workspaceId });
      
      if (teamLinks.length === 0) {
        console.log('ℹ️ No Teams channels linked to this workspace');
        return { success: true, message: 'No Teams channels linked', sentCount: 0 };
      }
      
      console.log(`📡 Found ${teamLinks.length} linked Teams channels`);
      
      let successCount = 0;
      let errors = [];
      
      // Send notification to each linked Teams channel
      for (const link of teamLinks) {
        try {
          console.log(`🔍 Processing Teams link:`, {
            id: link._id,
            teamsTeamId: link.teamsTeamId,
            teamsChannelId: link.teamsChannelId,
            teamName: link.teamName,
            channelName: link.channelName,
            hasConversationReference: !!link.conversationReference,
            conversationId: link.conversationReference?.conversation?.id
          });
          
          if (!link.conversationReference) {
            console.error('❌ No conversation reference for Teams link:', link._id);
            errors.push(`Missing conversation reference for channel: ${link.channelName || 'Unknown'}`);
            continue;
          }
          
          console.log(`📤 Sending status change to Teams channel: ${link.channelName || link.teamsChannelId} (Team: ${link.teamName || link.teamsTeamId})`);
          
          const success = await sendProactiveTeamsMessage(link.conversationReference, taskData);
          
          if (success) {
            successCount++;
            console.log(`✅ Successfully sent status change to: ${link.channelName || link.teamsChannelId}`);
          } else {
            errors.push(`Failed to send status change to: ${link.channelName || link.teamsChannelId}`);
          }
          
        } catch (error) {
          console.error(`❌ Error sending status change to Teams channel ${link.teamsChannelId}:`, error);
          errors.push(`Error for ${link.channelName || link.teamsChannelId}: ${error.message}`);
        }
      }
      
      const result = {
        success: successCount > 0,
        message: `Status change sent to ${successCount}/${teamLinks.length} Teams channels`,
        sentCount: successCount,
        totalCount: teamLinks.length,
        errors: errors.length > 0 ? errors : undefined
      };
      
      console.log(`🎯 Teams status change notification result:`, result);
      return result;
      
    } catch (error) {
      console.error('❌ Error in notifyTaskStatusChanged:', error);
      return { 
        success: false, 
        message: 'Failed to send Teams status change notifications', 
        error: error.message 
      };
    }
  }

  async notifyTaskCreatedDirect(taskData, workspaceId, assigneeEmail) {
    try {
      console.log(`🔔 Sending Teams direct message to assignee: ${assigneeEmail} for new task: ${taskData.taskId}`);
      
      if (!assigneeEmail) {
        console.log('ℹ️ No assignee email provided - skipping Teams direct message');
        return { success: true, message: 'No assignee email provided', sentCount: 0 };
      }

      console.log(`📤 Sending Teams direct message to: ${assigneeEmail}`);
      
      const success = await sendTeamsDirectMessage(assigneeEmail, taskData);
      
      const result = {
        success: success,
        message: success ? `Teams direct message sent to ${assigneeEmail}` : `Failed to send Teams direct message to ${assigneeEmail}`,
        sentCount: success ? 1 : 0,
        totalCount: 1
      };
      
      console.log(`🎯 Teams direct message result:`, result);
      return result;
      
    } catch (error) {
      console.error('❌ Error in notifyTaskCreatedDirect:', error);
      return { 
        success: false, 
        message: 'Failed to send Teams direct message', 
        error: error.message 
      };
    }
  }

  async notifyTaskStatusChangedDirect(taskData, workspaceId, userEmail) {
    try {
      console.log(`🔔 Sending Teams direct message to ${userEmail} for task status change: ${taskData.taskId} (${taskData.statusChange?.from} → ${taskData.statusChange?.to})`);
      
      if (!userEmail) {
        console.log('ℹ️ No user email provided - skipping Teams direct message');
        return { success: true, message: 'No user email provided', sentCount: 0 };
      }

      console.log(`📤 Sending Teams direct status change message to: ${userEmail}`);
      
      const success = await sendTeamsDirectMessage(userEmail, taskData);
      
      const result = {
        success: success,
        message: success ? `Teams direct status change message sent to ${userEmail}` : `Failed to send Teams direct status change message to ${userEmail}`,
        sentCount: success ? 1 : 0,
        totalCount: 1
      };
      
      console.log(`🎯 Teams direct status change message result:`, result);
      return result;
      
    } catch (error) {
      console.error('❌ Error in notifyTaskStatusChangedDirect:', error);
      return { 
        success: false, 
        message: 'Failed to send Teams direct status change message', 
        error: error.message 
      };
    }
  }

  async generateAndSendReport(workspaceId, frequency, customDateRange = null) {
    return await this.sendTaskSummary(workspaceId, frequency, customDateRange);
  }
}

export default new NotificationService();
export { generateAndSendReport };
