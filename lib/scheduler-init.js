import SchedulerService from './scheduler-service.js';

class SchedulerInit {
  static async initializeScheduler() {
    try {
      console.log('🚀 Initializing scheduler service...');
      await SchedulerService.initializeScheduler();
      console.log('✅ Scheduler service initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize scheduler service:', error);
    }
  }

  static getSchedulerStatus() {
    return SchedulerService.getJobStatus();
  }

  static async triggerManualReport(workspaceId, frequency) {
    return await SchedulerService.triggerManualReport(workspaceId, frequency);
  }
}

export default SchedulerInit;
