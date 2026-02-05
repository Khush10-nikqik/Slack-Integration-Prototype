# Task Summary Notifications Setup Guide

This guide will help you set up automated task summary notifications that send daily, weekly, and monthly reports to managers via Slack.

## 🚀 Quick Setup

### 1. Install Dependencies
```bash
npm install node-cron
```

### 2. Initialize Scheduler Service

Add this to your main server file (e.g., `pages/_app.js` or custom server):

```javascript
import { initializeScheduler } from '../lib/scheduler-init';

// Initialize when app starts
if (typeof window === 'undefined') {
  initializeScheduler();
}
```

### 3. Update Workspace Settings

Use the NotificationSettings component in your workspace management page:

```javascript
import NotificationSettings from '../components/NotificationSettings';

// In your workspace page
<NotificationSettings 
  workspaceId={workspaceId} 
  tenantId={tenantId} 
/>
```

## 📋 Features

### Automated Reports
- **Daily**: Sent every day at 9:00 AM UTC
- **Weekly**: Sent every Monday at 9:00 AM UTC  
- **Monthly**: Sent on the 1st of every month at 9:00 AM UTC

### Report Content
- Total tasks created in the period
- Completed tasks and completion rate
- Overdue tasks count
- Top priority overdue tasks
- Recent task completions

### Customization
- Enable/disable specific frequencies
- Set custom times for each frequency
- Choose weekly report day
- Choose monthly report day
- Test notifications before enabling

## 🔧 Configuration

### Workspace Model Updates

The workspace model now includes notification settings:

```javascript
slack: {
  notifications: {
    enabled: Boolean,
    managerEmail: String,
    frequency: {
      daily: { enabled: Boolean, time: String },
      weekly: { enabled: Boolean, day: String, time: String },
      monthly: { enabled: Boolean, day: Number, time: String }
    }
  }
}
```

### API Endpoints

- `GET/PUT /api/workspace/notifications` - Manage notification settings
- `POST /api/reports/send` - Send manual reports

## 📊 Report Format

Reports are sent as formatted Slack messages:

```
📅 Daily Task Summary - Workspace Name
📅 Date Range: 2024-02-04 - 2024-02-04

📈 Statistics:
• Total Tasks: 25
• Completed Tasks: 18 (72%)
• Overdue Tasks: 3 ⚠️

🔥 Top Priority Overdue:
• [#123] Fix login bug - Assigned to: John
• [#456] Update dashboard - Assigned to: Jane

📋 Recent Completions:
• [#789] Add user profile - Completed by: Mike
```

## 🛠 Manual Testing

### Test Notification
```javascript
// Send test daily report
fetch('/api/workspace/notifications', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    workspaceId: 'your-workspace-id',
    tenantId: 'your-tenant-id',
    frequency: 'daily'
  })
})
```

### Send Custom Report
```javascript
// Send report for custom date range
fetch('/api/reports/send', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    workspaceId: 'your-workspace-id',
    tenantId: 'your-tenant-id',
    frequency: 'weekly',
    customDateRange: {
      startDate: '2024-01-01',
      endDate: '2024-01-07'
    }
  })
})
```

## 🔍 Monitoring

### Check Scheduler Status
```javascript
import { SchedulerService } from '../lib/scheduler-init';

console.log('Job Status:', SchedulerService.getJobStatus());
```

### Logs
The scheduler logs all activities:
- Job initialization
- Report processing
- Success/failure status
- Error details

## 🚨 Troubleshooting

### Common Issues

1. **Notifications not sending**
   - Check Slack connection status
   - Verify manager email is correct
   - Ensure notifications are enabled

2. **Scheduler not working**
   - Verify node-cron is installed
   - Check if scheduler is initialized
   - Review server logs

3. **Time zone issues**
   - Scheduler runs in UTC by default
   - Adjust times accordingly

### Debug Mode

Enable debug logging by setting environment variable:
```bash
DEBUG=notifications npm run dev
```

## 📈 Best Practices

1. **Test before enabling**: Always send test notifications first
2. **Monitor performance**: Check logs regularly
3. **Customize timing**: Adjust report times based on team schedule
4. **Review content**: Ensure report format meets your needs

## 🔐 Security

- Manager emails are validated
- Workspace permissions are checked
- Rate limiting prevents abuse
- Secure token storage for Slack integration

## 📞 Support

If you encounter issues:
1. Check the browser console for errors
2. Review server logs
3. Verify Slack integration status
4. Test with manual report sending

---

**Note**: This feature requires an active Slack integration for the workspace.
