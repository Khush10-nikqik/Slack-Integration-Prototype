import TaskReminderService from '../../../lib/task-reminder-service.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ 
      success: false, 
      message: 'Method not allowed' 
    });
  }

  try {
    console.log('🧪 Running simple reminder test...');
    
    // Test 1: Check if service can initialize
    console.log('✅ TaskReminderService imported successfully');
    
    // Test 2: Try to get tasks due tomorrow (will return 0 if no data)
    const tasksDueTomorrow = await TaskReminderService.getTasksDueInDays('test-workspace-id', 1);
    console.log(`📅 Found ${tasksDueTomorrow.length} tasks due tomorrow for test workspace`);
    
    // Test 3: Check scheduler integration
    console.log('🕐 Testing reminder scheduling...');
    await TaskReminderService.scheduleDailyReminders();
    console.log('✅ Reminder scheduling test completed');
    
    return res.status(200).json({
      success: true,
      message: 'Simple test completed successfully',
      results: {
        tasksDueTomorrow: tasksDueTomorrow.length,
        serviceInitialized: true,
        schedulerTest: 'completed'
      }
    });
    
  } catch (error) {
    console.error('❌ Simple test failed:', error);
    return res.status(500).json({
      success: false,
      message: 'Simple test failed',
      error: error.message
    });
  }
}
