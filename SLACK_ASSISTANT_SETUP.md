# Slack Assistant Setup Guide

This guide will help you set up the Slack assistant flow for natural language task management.

## 🚀 Overview

The Slack assistant allows users to:
- Create tasks using natural language
- List their tasks
- Update task status
- Check task progress
- Get help with commands

## 📋 Prerequisites

1. ✅ Existing Slack app with bot token
2. ✅ Connected workspace
3. ✅ User accounts linked with `/link-account`

## 🔧 Slack Events API Configuration

### 1. Enable Events API

1. Go to your Slack App settings: https://api.slack.com/apps
2. Select your app
3. Go to **"Event Subscriptions"** in the left sidebar
4. Turn on **"Enable Events"**

### 2. Set Request URL

Add your events endpoint:
```
https://your-domain.com/api/slack/events
```

For local development with ngrok:
```
https://your-ngrok-url.ngrok.io/api/slack/events
```

### 3. Subscribe to Bot Events

Add these **Bot Event Subscriptions**:

#### Required Events:
- `message.channels` - Messages in public channels where bot is member
- `message.groups` - Messages in private channels where bot is member  
- `message.im` - Direct messages with the bot
- `message.mpim` - Messages in group DMs with the bot

#### Optional Events:
- `app_mention` - When bot is mentioned in channels

### 4. Update Bot Permissions

Go to **"OAuth & Permissions"** and ensure these bot scopes:

#### Required Scopes:
- `app_mentions:read` - Read mentions
- `channels:history` - Read channel history
- `groups:history` - Read private channel history
- `im:history` - Read DM history
- `mpim:history` - Read group DM history
- `chat:write` - Send messages
- `users:read` - Read user information

#### Existing Scopes (should already have):
- `commands` - Handle slash commands
- `users:read.email` - Read user emails

### 5. Reinstall App

After adding new permissions:
1. Go to **"Install App"** in your Slack app settings
2. Click **"Reinstall to Workspace"**
3. Approve the new permissions

## 🧪 Testing the Assistant

### 1. Basic Commands

Test these commands in Slack:

#### Create Tasks:
```
@YourBot create a task to fix the login bug
@YourBot add task for user registration with high priority
@YourBot new task: Update documentation due tomorrow
```

#### List Tasks:
```
@YourBot show my tasks
@YourBot list all tasks
@YourBot what are my tasks?
```

#### Update Tasks:
```
@YourBot mark task #123 as complete
@YourBot update task #456 status to in progress
@YourBot complete task #789
```

#### Check Status:
```
@YourBot what's the status of task #123?
@YourBot status of task #456
```

#### Get Help:
```
@YourBot help
@YourBot what can you do?
```

### 2. Direct Messages

You can also DM the bot directly:
```
create a task to review security
show my tasks
mark task #123 as done
```

## 🔍 Debugging

### Check Logs

Monitor your application logs for:
- Event reception: `📨 Received Slack event`
- Intent detection: `🎯 Detected intent`
- User identification: `🤖 Processing assistant request`
- Errors: `❌ Assistant processing error`

### Common Issues

#### 1. Events Not Received
- Verify Request URL is accessible
- Check ngrok is running (for local development)
- Ensure Events API is enabled

#### 2. Permission Errors
- Verify bot has required scopes
- Reinstall app after adding permissions
- Check bot is member of relevant channels

#### 3. User Not Found
- Ensure users have linked accounts with `/link-account`
- Check Slack user ID matches database record
- Verify workspace connection

#### 4. Intent Detection Issues
- Check message format matches patterns
- Verify bot mentions use correct format: `@YourBot`
- Review intent patterns in `slack-intent-detector.js`

## 📝 Intent Patterns

The assistant recognizes these patterns:

### Create Task:
- `create.*task`
- `new.*task`
- `add.*task`
- `make.*task`
- `task.*create`
- `need.*task`

### List Tasks:
- `show.*tasks?`
- `list.*tasks?`
- `my.*tasks?`
- `what.*tasks?`
- `see.*tasks?`
- `tasks?.*list`

### Update Tasks:
- `update.*task`
- `change.*task`
- `modify.*task`
- `edit.*task`
- `mark.*task`
- `complete.*task`
- `finish.*task`
- `done.*task`

### Task Status:
- `status.*task`
- `task.*status`
- `how.*task`
- `progress.*task`
- `task.*progress`

### Help:
- `help`
- `what.*can.*do`
- `how.*use`
- `commands`
- `assist`

## 🎯 Entity Extraction

The assistant extracts:

#### Task Title:
- From: "create a task to fix the login bug"
- Extracts: "fix the login bug"

#### Priority:
- Keywords: `high`, `medium`, `low`, `critical`, `urgent`
- From: "create a high priority task"
- Extracts: `High`

#### Due Date:
- Keywords: `today`, `tomorrow`, `next week`, `next month`
- Dates: `2024-12-25`
- From: "task due tomorrow"
- Extracts: `tomorrow`

#### Assignee:
- Pattern: `assign [name]`, `to [name]`, `for [name]`
- From: "assign task to John"
- Extracts: `John`

#### Task ID:
- Pattern: `#123` or `123`
- From: "update task #123"
- Extracts: `123`

#### Status:
- Keywords: `complete`, `done`, `in progress`, `progress`, `backlog`, `todo`
- From: "mark task as complete"
- Extracts: `Done`

## 🚀 Next Steps

1. ✅ Set up Events API
2. ✅ Test basic commands
3. ✅ Monitor logs
4. 🔄 Customize intent patterns for your use case
5. 🔄 Add more sophisticated AI integration
6. 🔄 Implement task-specific workflows

## 📞 Support

If you encounter issues:
1. Check the application logs
2. Verify Slack app configuration
3. Test with simple commands first
4. Review the intent patterns in the code

The assistant is now ready to help your team manage tasks through natural language conversations in Slack!
