import cron from 'node-cron';
import { connectDB } from './db.js';
import Workspace from './models/workspace.js';
import NotificationService from './notification-service.js';

class SchedulerService {
  constructor() {
    this.jobs = new Map(); // Map: jobId -> cron job
    this.isInitialized = false;
  }

  // Convert user's local time to UTC for cron scheduling
  convertToUTC(time, timezone) {
    try {
      const [hours, minutes] = time.split(':').map(Number);
      
      // Create date for today at the specified time in the user's timezone
      const now = new Date();
      const dateInUserTZ = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes);
      
      // Convert to UTC
      const utcHours = dateInUserTZ.getUTCHours();
      const utcMinutes = dateInUserTZ.getUTCMinutes();
      
      console.log(`⏰ Time conversion: ${time} ${timezone} -> ${utcHours}:${utcMinutes.toString().padStart(2, '0')} UTC`);
      
      return `${utcMinutes} ${utcHours}`;
    } catch (error) {
      console.error(`Error converting time ${time} from timezone ${timezone} to UTC:`, error);
      // Fallback to original time if conversion fails
      const [hours, minutes] = time.split(':');
      return `${minutes} ${hours}`;
    }
  }

  // Convert day name to cron day number (0=Sunday, 6=Saturday)
  getDayNumber(dayName) {
    const dayMap = {
      'sunday': 0, 'monday': 1, 'tuesday': 2, 'wednesday': 3,
      'thursday': 4, 'friday': 5, 'saturday': 6
    };
    return dayMap[dayName.toLowerCase()] || 1;
  }

  async initializeScheduler() {
    try {
      console.log('🕐 Initializing task report scheduler...');
      await connectDB();

      // Always clear existing jobs and reinitialize
      this.stopAllJobs();
      this.isInitialized = false; // Reset flag

      // Get all workspaces with notifications enabled
      const workspaces = await Workspace.find({
        'slack.notifications.enabled': true,
        'slack.isConnected': true
      });

      console.log(`📋 Found ${workspaces.length} workspaces with notifications enabled`);

      for (const workspace of workspaces) {
        await this.scheduleWorkspaceReports(workspace);
      }

      this.isInitialized = true;
      console.log('✅ Scheduler initialized successfully');

    } catch (error) {
      console.error('❌ Error initializing scheduler:', error);
    }
  }

  async scheduleWorkspaceReports(workspace) {
    const notifications = workspace.slack?.notifications;
    if (!notifications?.enabled) return;

    const workspaceId = workspace._id.toString();
    const timezone = workspace.slack?.timezone || 'UTC';
    console.log(`🌍 Scheduling reports for workspace ${workspaceId} in timezone: ${timezone}`);

    // Schedule daily reports
    if (notifications.frequency.daily?.enabled) {
      const time = notifications.frequency.daily.time || '09:00';
      const utcTime = this.convertToUTC(time, timezone);
      const cronExpression = `${utcTime} * * *`; // Daily at specified UTC time

      const jobId = `${workspaceId}_daily`;
      const job = cron.schedule(cronExpression, async () => {
        console.log(`📅 Sending daily report for workspace: ${workspaceId} (scheduled for ${time} ${timezone})`);
        await NotificationService.sendTaskSummary(workspaceId, 'daily');
      }, {
        scheduled: true,
        timezone: 'UTC' // Always run in UTC
      });

      this.jobs.set(jobId, job);
      console.log(`✅ Scheduled daily report for workspace ${workspaceId} at ${time} ${timezone} (${utcTime} UTC)`);
    }

    // Schedule weekly reports
    if (notifications.frequency.weekly?.enabled) {
      const day = notifications.frequency.weekly.day || 'monday';
      const time = notifications.frequency.weekly.time || '09:00';
      const utcTime = this.convertToUTC(time, timezone);
      const dayNumber = this.getDayNumber(day);
      
      const cronExpression = `${utcTime} * * ${dayNumber}`; // Weekly on specified day at specified UTC time

      const jobId = `${workspaceId}_weekly`;
      const job = cron.schedule(cronExpression, async () => {
        console.log(`📅 Sending weekly report for workspace: ${workspaceId} (scheduled for ${day} ${time} ${timezone})`);
        await NotificationService.sendTaskSummary(workspaceId, 'weekly');
      }, {
        scheduled: true,
        timezone: 'UTC' // Always run in UTC
      });

      this.jobs.set(jobId, job);
      console.log(`✅ Scheduled weekly report for workspace ${workspaceId} on ${day} at ${time} ${timezone} (${utcTime} UTC)`);
    }

    // Schedule monthly reports
    if (notifications.frequency.monthly?.enabled) {
      const day = notifications.frequency.monthly.day || 1;
      const time = notifications.frequency.monthly.time || '09:00';
      const utcTime = this.convertToUTC(time, timezone);
      
      const cronExpression = `${utcTime} ${day} * *`; // Monthly on specified day at specified UTC time

      const jobId = `${workspaceId}_monthly`;
      const job = cron.schedule(cronExpression, async () => {
        console.log(`📅 Sending monthly report for workspace: ${workspaceId} (scheduled for day ${day} at ${time} ${timezone})`);
        await NotificationService.sendTaskSummary(workspaceId, 'monthly');
      }, {
        scheduled: true,
        timezone: 'UTC' // Always run in UTC
      });

      this.jobs.set(jobId, job);
      console.log(`✅ Scheduled monthly report for workspace ${workspaceId} on day ${day} at ${time} ${timezone} (${utcTime} UTC)`);
    }
  }

  async unscheduleWorkspaceReports(workspaceId) {
    const jobsToRemove = ['daily', 'weekly', 'monthly'].map(freq => `${workspaceId}_${freq}`);
    
    for (const jobId of jobsToRemove) {
      const job = this.jobs.get(jobId);
      if (job) {
        job.stop();
        this.jobs.delete(jobId);
        console.log(`⏹️ Stopped ${jobId.split('_')[1]} report for workspace ${workspaceId}`);
      }
    }
  }

  async updateWorkspaceSchedule(workspace) {
    await this.unscheduleWorkspaceReports(workspace._id.toString());
    await this.scheduleWorkspaceReports(workspace);
  }

  stopAllJobs() {
    this.jobs.forEach((job, jobId) => {
      job.stop();
      console.log(`⏹️ Stopped job: ${jobId}`);
    });
    this.jobs.clear();
  }

  getJobStatus() {
    const status = {
      isInitialized: this.isInitialized,
      totalJobs: this.jobs.size,
      activeJobs: []
    };

    this.jobs.forEach((job, jobId) => {
      status.activeJobs.push({
        id: jobId,
        running: job.running || false
      });
    });

    return status;
  }

  async triggerManualReport(workspaceId, frequency) {
    try {
      console.log(`🔄 Triggering manual ${frequency} report for workspace: ${workspaceId}`);
      await NotificationService.sendTaskSummary(workspaceId, frequency);
      console.log(`✅ Manual ${frequency} report sent successfully`);
      return true;
    } catch (error) {
      console.error(`❌ Error sending manual ${frequency} report:`, error);
      return false;
    }
  }
}

export default new SchedulerService();
