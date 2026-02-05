import SchedulerService from '../../lib/scheduler-service.js';

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ 
      success: false, 
      message: "Method not allowed" 
    });
  }

  try {
    console.log('🧪 Manually triggering daily reports...');
    const results = await SchedulerService.processScheduledReports('daily');
    
    return res.status(200).json({
      success: true,
      message: "Manual daily report trigger completed",
      results: results
    });

  } catch (error) {
    console.error("Error triggering manual report:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to trigger manual report"
    });
  }
}
