# Slack Integration Setup Guide

This guide will help you set up the complete Slack integration for creating tasks from Slack and having them automatically appear on the dashboard.

## 🚀 Features Implemented

- ✅ **Conversational Task Creation**: Step-by-step guided task creation in Slack
- ✅ **Real-time Dashboard Updates**: Tasks appear instantly on the dashboard when created from Slack
- ✅ **Interactive Components**: Buttons, dropdowns, and rich messages in Slack
- ✅ **User Validation**: Only workspace members can be assigned tasks
- ✅ **Slack App Home**: Personal dashboard showing user's tasks and quick actions
- ✅ **Automatic Notifications**: Assignees receive Slack DMs when tasks are assigned

## 📋 Prerequisites

1. **Node.js** and **npm** installed
2. **MongoDB** database connection
3. **Slack Workspace** with admin access
4. **Ngrok** (for local development) or deployed server

## 🔧 Environment Variables

Add these to your `.env.local` file:

```env
# Slack App Credentials
SLACK_CLIENT_ID=your_slack_client_id
SLACK_CLIENT_SECRET=your_slack_client_secret
SLACK_SIGNING_SECRET=your_slack_signing_secret

# Application URL (use ngrok for local development)
NEXT_PUBLIC_BASE_URL=https://your-app.ngrok.io
```

## 📱 Slack App Setup

### 1. Create Slack App

1. Go to [https://api.slack.com/apps](https://api.slack.com/apps)
2. Click "Create New App" → "From scratch"
3. Enter app name: "Task Manager"
4. Select your workspace
5. Click "Create App"

### 2. Configure OAuth & Permissions

1. Go to "OAuth & Permissions" in the sidebar
2. Add these **Bot Token Scopes**:
   ```
   commands          # For slash commands
   chat:write        # Send messages
   chat:write.public # Post in channels
   users:read        # Get user info
   users:read.email  # Get user emails
   ```

3. Copy the **Signing Secret** (under "Basic Information")
4. Copy the **Client ID** and **Client Secret** (under "OAuth & Permissions")

### 3. Configure Slash Commands

1. Go to "Slash Commands" in the sidebar
2. Click "Create New Command"
3. Configure:
   ```
   Command: /create-task
   Request URL: https://your-app.ngrok.io/api/slack/commands
   Short Description: Create a new task
   Usage Hint: Start creating a new task
   ```
4. Click "Save"

5. Add another command:
   ```
   Command: /link-account
   Request URL: https://your-app.ngrok.io/api/slack/link-user
   Short Description: Link your Slack account
   Usage Hint: Connect your Slack to task system
   ```

### 4. Configure Interactive Components

1. Go to "Interactivity & Shortcuts" in the sidebar
2. Turn on "Interactivity"
3. Set **Request URL**: `https://your-app.ngrok.io/api/slack/interactive`
4. Click "Save"

### 5. Configure App Home

1. Go to "App Home" in the sidebar
2. Turn on "Show Tabs"
3. Set **Home Tab**: `https://your-app.ngrok.io/api/slack/home`
4. Click "Save"

### 6. Install App to Workspace

1. Go back to "OAuth & Permissions"
2. Click "Install to Workspace"
3. Authorize the permissions
4. Copy the **Bot User OAuth Token** (starts with `xoxb-`)

## 🗄️ Database Setup

### Update User Model

The User model has been updated to include Slack fields:

```javascript
// New fields added to User model
slackUserId: String,    // Slack user ID
slackEmail: String,     // Slack email
```

### Link User Accounts

Users need to link their Slack accounts:

1. **Method 1**: Use `/link-account` command in Slack
2. **Method 2**: Admin can manually update user records in database

## 🧪 Testing the Integration

### 1. Start Your Application

```bash
npm run dev
```

### 2. Set Up Ngrok (for local development)

```bash
ngrok http 3000
```

Copy the ngrok URL and update:
- Slack command URLs
- Environment variables

### 3. Test User Linking

1. In Slack, type: `/link-account`
2. You should see: "✅ Successfully linked your Slack account!"

### 4. Test Task Creation

1. In any Slack channel, type: `/create-task`
2. Follow the conversational flow:
   ```
   🚀 Let's create a new task! I'll help you step by step.
   
   📝 Task Name:
   What should we call this task?
   
   [Enter task title and click Continue]
   
   ✅ Got it! "Fix login page bug"
   
   📋 Task Description:
   What are the details? (optional)
   
   [Continue through all steps]
   ```

### 5. Verify Dashboard Updates

1. Open your dashboard in the browser
2. Create a task from Slack
3. The dashboard should automatically refresh with the new task
4. You should see a success notification

## 🔄 Real-time Updates

The system uses Server-Sent Events (SSE) for real-time updates:

- **Connection**: Dashboard connects to `/api/tasks/realtime`
- **Broadcast**: When tasks are created, updates are broadcast to all users in the workspace
- **Auto-refresh**: Dashboard automatically reloads tasks when new ones are created

## 📱 User Experience Flow

### Creating a Task from Slack

```
User: /create-task

Bot: 🚀 Let's create a new task! I'll help you step by step.
     📝 Task Name: What should we call this task?

User: [types "Fix login page bug"]

Bot: ✅ Got it! "Fix login page bug"
     📋 Task Description: What are the details? (optional)

User: [types "Users can't login with Chrome"]

Bot: ✅ Description added!
     ⚡ Priority: Select priority:
     [🔴 Critical] [🟠 High] [🟡 Medium] [🟢 Low]

User: [clicks "High"]

Bot: ✅ Priority set to High!
     📊 Status: Select status:
     [📋 Backlog] [📝 To Do] [🔄 In Progress] [✅ Done]

User: [clicks "To Do"]

Bot: ✅ Status set to To Do!
     👥 Assignee: Who should work on this?
     [Sarah Johnson] [Mike Chen] [Alex Davis]

User: [clicks "Sarah Johnson"]

Bot: ✅ Assigned to Sarah Johnson!
     📅 Due Date: When is this due?

User: [types "2024-12-25"]

Bot: ✅ Due date set to Dec 25, 2024!
     🎉 Review Task Details:
     📋 Task: Fix login page bug
     👤 Assigned to: Sarah Johnson
     ⚡ Priority: High | 📊 Status: To Do
     📅 Due: Dec 25, 2024
     
     [✅ Create Task] [✏️ Edit] [❌ Cancel]

User: [clicks "Create Task"]

Bot: 🎉 Task #1234 created successfully!
     📋 Task #1234: Fix login page bug
     👤 Assigned to: Sarah Johnson
     ⚡ Priority: High | 📊 Status: To Do
     📅 Due: Dec 25, 2024
     🔗 View on dashboard: https://app.com/dashboard
     
     [Slack DM sent to Sarah Johnson]
```

### Dashboard Experience

1. **Real-time indicator**: Green dot shows real-time updates are active
2. **Auto-refresh**: Tasks appear instantly when created from Slack
3. **Notifications**: Success message shows new task details
4. **Persistent connection**: Maintains connection for continuous updates

## 🛠️ Troubleshooting

### Common Issues

1. **"Invalid Slack request signature"**
   - Check SLACK_SIGNING_SECRET in environment variables
   - Ensure request URL matches exactly

2. **"User not found" when creating tasks**
   - User needs to link their Slack account first with `/link-account`
   - Check that user email matches between Slack and your system

3. **"Workspace not connected to Slack"**
   - Ensure Slack OAuth is completed
   - Check workspace has Slack integration enabled

4. **Real-time updates not working**
   - Check browser console for SSE connection errors
   - Ensure firewall allows EventSource connections
   - Verify URL is accessible (no mixed content issues)

### Debug Mode

Enable debug logging by setting:
```env
DEBUG=slack:*
```

## 🚀 Production Deployment

### 1. Update URLs

Replace ngrok URLs with your production domain:
- Slack command URLs
- Interactive component URL
- App home URL
- NEXT_PUBLIC_BASE_URL

### 2. Security Considerations

- Use HTTPS in production
- Validate all Slack requests
- Implement rate limiting
- Secure your database connections

### 3. Performance

- Use Redis for conversation state in production
- Implement connection pooling for database
- Add monitoring for SSE connections

## 📚 API Endpoints

### Slack Endpoints

- `POST /api/slack/commands` - Handle slash commands
- `POST /api/slack/interactive` - Handle button interactions
- `POST /api/slack/home` - App home tab
- `POST /api/slack/link-user` - Link user accounts

### Real-time Endpoints

- `GET /api/tasks/realtime` - SSE connection for dashboard updates

### Existing Endpoints

- `POST /api/tasks/create` - Create task (enhanced with real-time)
- `POST /api/tasks/list` - List tasks
- `PUT /api/tasks/update` - Update tasks

## 🎉 Success!

You now have a fully functional Slack integration that allows users to:
- Create tasks through conversational Slack interface
- See real-time updates on their dashboard
- Receive notifications when tasks are assigned
- Manage tasks through the Slack app home

The system is scalable, secure, and provides an excellent user experience!
