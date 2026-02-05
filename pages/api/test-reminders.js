import TaskReminderService from '../../lib/task-reminder-service.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ 
      success: false, 
      message: 'Method not allowed' 
    });
  }

  try {
    // Test getting tasks due tomorrow
    const tasksDueTomorrow = await TaskReminderService.getTasksDueInDays('test-workspace-id', 1);
    
    return res.status(200).json({
      success: true,
      message: 'Test completed',
      results: {
        tasksDueTomorrow: tasksDueTomorrow.length,
        sampleTasks: tasksDueTomorrow.slice(0, 3).map(task => ({
          taskId: task.taskId,
          title: task.title,
          status: task.status,
          dueDate: task.dueDate,
          assigneeEmail: task.assigneeId?.email
        }))
      }
    });
  } catch (error) {
    console.error('Test failed:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Test failed',
      error: error.message 
    });
  }
}
