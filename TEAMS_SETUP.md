# Teams Bot Setup Instructions

## Phase 5 Implementation Complete ✅

Your Teams proactive messaging is now implemented! Here's what was added:

### 1. Teams Bot Framework Integration
- Created `lib/teams-bot.js` with BotFrameworkAdapter
- Implemented `sendProactiveTeamsMessage()` function
- Added Adaptive Card formatting for rich Teams messages

### 2. Notification Service Enhancement
- Added `notifyTaskCreated()` method to `NotificationService`
- Integrated Teams channel lookup and messaging
- Added comprehensive error handling and logging

### 3. Task Creation Integration
- Modified `pages/api/tasks/create.js` to call Teams notifications
- Added after Slack notifications for dual-platform coverage
- Non-blocking implementation (won't fail task creation)

### 4. Test Endpoint
- Created `pages/api/teams/test-notification.js` for testing
- Validates tenant authentication
- Sends test task notifications to linked Teams channels

## Environment Variables Required

Add these to your `.env.local` file:

```bash
# Teams Bot Configuration
MICROSOFT_APP_ID=your-teams-app-id
MICROSOFT_APP_PASSWORD=your-teams-app-password

# App URL (for Teams card links)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## How to Get Teams App Credentials

1. **Register Teams Bot**:
   - Go to [Azure Bot Service](https://portal.azure.com/#blade/HubsExtension/BrowseResource/resourceType/Microsoft.BotService%2FBotServices)
   - Create new bot resource
   - Get App ID and generate password

2. **Configure Teams Manifest**:
   - Use Developer Portal or Teams Toolkit
   - Set bot scope to "Team" and "Channel"
   - Enable proactive messaging

3. **Update Bot Endpoint**:
   - Set messaging endpoint to: `https://your-domain.com/api/teams/messages`

## Testing Phase 5

### Option 1: Use Test Endpoint
```bash
curl -X POST http://localhost:3000/api/teams/test-notification \
  -H "Content-Type: application/json" \
  -H "X-Tenant-Id: your-tenant-id" \
  -d '{"workspaceId": "your-workspace-id"}'
```

### Option 2: Create Real Task
1. Link a Teams channel to your workspace
2. Create a new task via the dashboard
3. Check the Teams channel for the notification

## Expected Behavior

When a task is created:
1. ✅ Slack DM sent to assigner and assignee
2. ✅ Teams channel receives rich Adaptive Card notification
3. ✅ Real-time dashboard update
4. ✅ Comprehensive logging

## Troubleshooting

### Common Issues:
1. **"No conversation reference"** - Ensure Teams bot is installed and channel is linked
2. **"Unauthorized"** - Check Microsoft App credentials in .env
3. **"Channel not found"** - Verify Teams bot has proper permissions

### Debug Logs:
Check console for these log patterns:
- `🔔 Sending Teams notifications for task creation...`
- `📡 Found X linked Teams channels`
- `📤 Sending to Teams channel: channel-name`
- `✅ Successfully sent to: channel-name`

## Phase 5 Result 🎯

**Before**: Task created → Slack only
**After**: Task created → Slack + Teams + Dashboard

Your integration now provides complete cross-platform notifications!
