import SchedulerInit from '../../lib/scheduler-init.js';
import '../../lib/models/tenant.js'; // Import to register the schema

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ 
      success: false, 
      message: 'Method not allowed' 
    });
  }

  try {
    await SchedulerInit.initializeScheduler();
    
    return res.status(200).json({ 
      success: true, 
      message: 'Scheduler initialized successfully',
      status: SchedulerInit.getSchedulerStatus()
    });

  } catch (error) {
    console.error('Failed to initialize scheduler:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Failed to initialize scheduler',
      error: error.message 
    });
  }
}
