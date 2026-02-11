# Slack Integration - Task Management System

A comprehensive Next.js application that integrates with Slack for seamless task management. Create, manage, and track tasks directly from your Slack workspace.

## 🚀 Features

### Slack Integration
- ✅ **Conversational Task Creation**: Step-by-step guided task creation in Slack
- ✅ **Slash Commands**: Create tasks, list tasks, view overdue items, and more
- ✅ **Interactive Components**: Buttons, dropdowns, and rich messages in Slack
- ✅ **User Validation**: Only workspace members can be assigned tasks
- ✅ **Slack Bot Assistant**: AI-powered assistant for natural language task management
- ✅ **Automatic Notifications**: Assignees receive Slack DMs when tasks are assigned

### Web Dashboard
- ✅ **Modern UI**: Built with Next.js, Material-UI, and React
- ✅ **Task Management**: Create, update, and manage tasks through the web interface
- ✅ **Multi-tenant Support**: Support for multiple workspaces and organizations

## 📋 Prerequisites

- **Node.js** (v16 or higher)
- **npm** or **yarn**
- **MongoDB** database
- **Slack Workspace** with admin access
- **Ngrok** (for local development) or deployed server

## 🔧 Environment Variables

Create a `.env.local` file in the root directory with the following variables:

```bash
# Database
MONGODB_URI=mongodb://localhost:27017/slack-integration

# Slack App Configuration
NEXT_PUBLIC_SLACK_CLIENT_ID=your_slack_client_id_here
SLACK_CLIENT_SECRET=your_slack_client_secret_here
SLACK_SIGNING_SECRET=your_slack_signing_secret_here

# Application URLs (update for your deployment)
NEXT_PUBLIC_BASE_URL=http://localhost:3000

# Optional: Encryption key for sensitive data
ENCRYPTION_KEY=your_32_character_encryption_key_here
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
   commands              # For slash commands
   chat:write            # Send messages
   chat:write.public     # Post in channels
   users:read            # Get user info
   users:read.email      # Get user emails
   team:read             # Read team info
   mpim:write            # Send group messages
   im:write              # Send direct messages
   app_mentions:read     # Read app mentions
   ```

3. Copy the **Signing Secret** (under "Basic Information")
4. Copy the **Client ID** and **Client Secret** (under "OAuth & Permissions")

### 3. Configure Slash Commands

1. Go to "Slash Commands" in the sidebar
2. Click "Create New Command"
3. Configure each command:

#### Task Management Commands:
```
Command: /create-task
Request URL: https://your-app.ngrok.io/api/slack/commands
Short Description: Create a new task
Usage Hint: Start creating a new task
```

```
Command: /tasks or /list-tasks
Request URL: https://your-app.ngrok.io/api/slack/commands
Short Description: Show all your tasks
Usage Hint: View your task list
```

```
Command: /overdue or /overdue-tasks
Request URL: https://your-app.ngrok.io/api/slack/commands
Short Description: Show overdue tasks
Usage Hint: View overdue items
```

```
Command: /priority or /priority-tasks
Request URL: https://your-app.ngrok.io/api/slack/commands
Short Description: Show high priority tasks
Usage Hint: View high priority items
```

#### Account Commands:
```
Command: /link-account
Request URL: https://your-app.ngrok.io/api/slack/commands
Short Description: Link your Slack account
Usage Hint: Connect your Slack to task system
```

```
Command: /help
Request URL: https://your-app.ngrok.io/api/slack/commands
Short Description: Show available commands
Usage Hint: Get help with commands
```

### 4. Configure Interactive Components

1. Go to "Interactivity & Shortcuts" in the sidebar
2. Turn on "Interactivity"
3. Set **Request URL**: `https://your-app.ngrok.io/api/slack/interactive`
4. Click "Save"

### 5. Install App to Workspace

1. Go back to "OAuth & Permissions"
2. Click "Install to Workspace"
3. Authorize the permissions
4. Copy the **Bot User OAuth Token** (starts with `xoxb-`)

## 🛠️ Installation & Setup

### 1. Clone and Install Dependencies

```bash
git clone <repository-url>
cd slack-integrate
npm install
```

### 2. Set Up Environment Variables

Create `.env.local` file with the variables mentioned above.

### 3. Start Development Server

```bash
npm run dev
```

### 4. Set Up Ngrok (for local development)

```bash
ngrok http 3000
```

Copy the ngrok URL and update:
- Slack command URLs
- Interactive components URL
- `NEXT_PUBLIC_BASE_URL` in `.env.local`

## 🎯 Usage

### For Users

#### Link Your Account
1. In any Slack channel, type: `/link-account`
2. Your Slack account will be linked to your task management account

#### Create Tasks
1. Type: `/create-task`
2. Follow the conversational flow:
   ```
   🚀 Let's create a new task! I'll help you step by step.
   
   📝 Task Name: What should we call this task?
   
   [Enter task title and click Continue]
   
   ✅ Got it! "Fix login page bug"
   
   📋 Task Description: What are the details? (optional)
   
   [Continue through all steps]
   ```

#### View Tasks
- `/tasks` or `/list-tasks` - Show all your tasks
- `/overdue` or `/overdue-tasks` - Show overdue tasks
- `/priority` or `/priority-tasks` - Show high priority tasks
- `/help` - Show all available commands

#### Bot Assistant
- Mention the bot with `@TaskManager` in any channel
- Send direct messages to the bot
- Use natural language to create and manage tasks

### For Administrators

#### Install Slack App
1. Visit `/install-slack` in your web application
2. Click "Add to Slack"
3. Choose your workspace and authorize

#### Manage Workspaces
- Access the dashboard to view all workspaces
- Configure notification settings
- Monitor task creation and updates

## 🏗️ Project Structure

```
slack-integrate/
├── components/              # React components
│   ├── AddUsersToWorkspace.js
│   ├── Navigation.js
│   ├── NotificationSettings.js
│   └── SlackConnectButton.js
├── lib/                    # Utility libraries
│   ├── models/             # Database models
│   │   ├── task.js
│   │   ├── tenant.js
│   │   ├── user.js
│   │   └── workspace.js
│   ├── db.js               # Database connection
│   ├── encryption.js       # Token encryption
│   ├── groq.js            # AI integration
│   ├── notification-service.js
│   ├── slack.js           # Slack API functions
│   ├── slack-assistant.js # Slack bot assistant
│   ├── slack-conversation.js
│   ├── slack-response-formatter.js
│   ├── slack-validator.js
│   └── task-handlers.js   # Task management logic
├── pages/                  # Next.js pages
│   ├── api/               # API routes
│   │   ├── slack/         # Slack integration endpoints
│   │   │   ├── commands.js
│   │   │   ├── oauth/
│   │   │   │   └── callback.js
│   │   │   └── link-user.js
│   │   ├── reports/
│   │   ├── scheduler/
│   │   └── tasks/
│   ├── dashboard/
│   ├── tasks/
│   ├── _app.js
│   ├── _document.js
│   ├── index.js
│   └── install-slack.js
├── public/                 # Static assets
├── styles/                 # CSS styles
└── .env.local             # Environment variables (not in git)
```

## 🔧 API Endpoints

### Slack Integration
- `POST /api/slack/commands` - Handle slash commands
- `POST /api/slack/oauth/callback` - OAuth callback
- `POST /api/slack/link-user` - Link user accounts
- `POST /api/slack/interactive` - Handle interactive components

### Task Management
- `POST /api/tasks/create` - Create new task
- `GET /api/tasks/list` - List tasks
- `PUT /api/tasks/update` - Update task

### User & Workspace
- `GET /api/users/me` - Get current user
- `POST /api/workspaces/create` - Create workspace
- `GET /api/workspaces/list` - List workspaces

## ️ Security Features

- **Request Validation**: All Slack requests are verified using signing secrets
- **Token Encryption**: Slack tokens are encrypted in the database
- **User Authentication**: Only authenticated users can access the dashboard
- **Workspace Isolation**: Multi-tenant architecture with workspace separation

## 📊 Database Schema

### User Model
```javascript
{
  tenantId: ObjectId,
  workspaceId: ObjectId,
  name: String,
  email: String,
  password: String,
  slackUserId: String,
  slackWorkspaceId: String,
  slackEmail: String
}
```

### Workspace Model
```javascript
{
  tenantId: ObjectId,
  name: String,
  description: String,
  slack: {
    isConnected: Boolean,
    botToken: String,           // Encrypted
    slackWorkspaceId: String,
    slackWorkspaceName: String,
    botUserId: String,
    eventsConfigured: Boolean,
    notifications: {
      enabled: Boolean,
      managerEmail: String,
      frequency: {
        daily: { enabled: Boolean, time: String },
        weekly: { enabled: Boolean, day: String, time: String },
        monthly: { enabled: Boolean, day: Number, time: String }
      }
    },
    timezone: String
  }
}
```

### Task Model
```javascript
{
  tenantId: ObjectId,
  workspaceId: ObjectId,
  title: String,
  description: String,
  assigneeId: ObjectId,
  assigneeName: String,
  creatorId: ObjectId,
  creatorName: String,
  priority: String,        // 'low', 'medium', 'high', 'critical'
  status: String,          // 'backlog', 'todo', 'in_progress', 'done'
  dueDate: Date,
  createdAt: Date,
  updatedAt: Date
}
```

## 🚀 Deployment

### Production Environment Variables

```bash
# Production URLs
NEXT_PUBLIC_BASE_URL=https://your-production-domain.com

# Database
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/slack-integration

# Slack App (same as development)
NEXT_PUBLIC_SLACK_CLIENT_ID=your_slack_client_id
SLACK_CLIENT_SECRET=your_slack_client_secret
SLACK_SIGNING_SECRET=your_slack_signing_secret

# Security
ENCRYPTION_KEY=your_production_encryption_key
```

### Deployment Steps

1. **Update Slack App URLs**
   - Replace ngrok URLs with your production domain
   - Update all command, event, and interactive URLs

2. **Deploy Application**
   ```bash
   npm run build
   npm start
   ```

3. **Verify Integration**
   - Test all slash commands
   - Verify real-time updates
   - Check notifications

## 🐛 Troubleshooting

### Common Issues

1. **"Invalid Slack request signature"**
   - Check `SLACK_SIGNING_SECRET` in environment variables
   - Ensure request URL matches exactly

2. **"User not found" when creating tasks**
   - User needs to link their Slack account first with `/link-account`
   - Check that user email matches between Slack and your system

3. **"Workspace not connected to Slack"**
   - Ensure Slack OAuth is completed
   - Check workspace has Slack integration enabled

4. **Dashboard not updating with new tasks**
   - Refresh the page manually to see new tasks
   - Check that tasks are being created successfully in Slack

### Debug Mode

Enable debug logging by setting:
```bash
DEBUG=slack:*
```

## 📚 Additional Documentation

- [ENV_SETUP.md](./ENV_SETUP.md) - Detailed environment setup
- [SLACK_SETUP.md](./SLACK_SETUP.md) - Comprehensive Slack integration guide
- [SLACK_ASSISTANT_SETUP.md](./SLACK_ASSISTANT_SETUP.md) - AI assistant setup
- [NOTIFICATION_SETUP.md](./NOTIFICATION_SETUP.md) - Notification configuration

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

If you encounter any issues or have questions:

1. Check the troubleshooting section above
2. Review the detailed setup guides
3. Check the application logs for error messages
4. Contact your system administrator

