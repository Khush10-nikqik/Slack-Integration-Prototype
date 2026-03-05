# Slack Integration - Task Management System

A comprehensive Next.js application that integrates with Slack and Microsoft Teams for seamless task management. Create, manage, and track tasks directly from your preferred collaboration platform.

## 🚀 Features

### Slack Integration
- ✅ **Conversational Task Creation**: Step-by-step guided task creation in Slack
- ✅ **Slash Commands**: Create tasks, list tasks, view overdue items, and more
- ✅ **Interactive Components**: Buttons, dropdowns, and rich messages in Slack
- ✅ **User Validation**: Only workspace members can be assigned tasks
- ✅ **Slack Bot Assistant**: AI-powered assistant for natural language task management
- ✅ **Automatic Notifications**: Assignees receive Slack DMs when tasks are assigned

### Teams Integration
- ✅ **Adaptive Cards**: Rich, interactive task creation forms in Teams
- ✅ **Bot Framework Integration**: Native Teams bot experience
- ✅ **Task Management**: Create, view, and manage tasks through Teams conversations
- ✅ **User Authentication**: Secure Microsoft identity integration
- ✅ **Real-time Updates**: Instant task notifications and status updates
- ✅ **Multi-tenant Support**: Support for multiple Teams organizations

### Web Dashboard
- ✅ **Modern UI**: Built with Next.js, Material-UI, and React
- ✅ **Task Management**: Create, update, and manage tasks through the web interface
- ✅ **Multi-tenant Support**: Support for multiple workspaces and organizations

## 📋 Prerequisites

- **Node.js** (v16 or higher)
- **npm** or **yarn**
- **MongoDB** database
- **Slack Workspace** with admin access (for Slack integration)
- **Microsoft Teams** with admin access (for Teams integration)
- **Ngrok** (for local development) or deployed server
- **Azure Bot Service** (for Teams production deployment)

## 🔧 Environment Variables

Create a `.env.local` file in the root directory with the following variables:

```bash
# Database
MONGODB_URI=mongodb://localhost:27017/slack-integration

# Slack App Configuration
NEXT_PUBLIC_SLACK_CLIENT_ID=your_slack_client_id_here
SLACK_CLIENT_SECRET=your_slack_client_secret_here
SLACK_SIGNING_SECRET=your_slack_signing_secret_here

# Teams Bot Configuration
MICROSOFT_APP_ID=your_microsoft_app_id_here
MICROSOFT_APP_PASSWORD=your_microsoft_app_password_here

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

## � Teams Bot Setup

### 1. Create Azure Bot Resource

1. Go to [Azure Portal](https://portal.azure.com)
2. Click "Create a resource" → "AI + Machine Learning" → "Azure Bot"
3. Fill in the details:
   - **Bot handle**: Unique name for your bot (e.g., "TaskManagerBot")
   - **Subscription**: Choose your Azure subscription
   - **Resource group**: Create new or use existing
   - **Pricing tier**: F0 (free) for development, S1 for production
   - **Type of App**: Multi Tenant
   - **Microsoft App ID**: Create new Microsoft App ID
4. Click "Review + create" then "Create"

### 2. Configure Bot Authentication

1. After deployment, go to your bot resource
2. Go to "Configuration" blade
3. Copy the **Microsoft App ID** and **Microsoft App Password**
4. Add these to your `.env.local` file

### 3. Set Up Teams Channel

1. In your bot resource, go to "Channels" blade
2. Click "Microsoft Teams" icon
3. Click "Save" to add Teams as a channel
4. Note the **Messaging endpoint** URL (will be used later)

### 4. Configure Bot Permissions

1. Go to "Configuration" → "Permissions"
2. Add the following API permissions:
   - **User.Read** - Read user profile
   - **User.Read.All** - Read all users' profiles
   - **Chat.ReadWrite** - Read and write chats
   - **Team.ReadBasic.All** - Read basic team info
   - **Channel.ReadBasic.All** - Read basic channel info

### 5. Test in Teams

1. Install your bot in Teams:
   - Go to [Teams Admin Center](https://admin.teams.microsoft.com)
   - Navigate to "Apps" → "Setup policies"
   - Add your custom app to the policy
2. Or test directly using Bot Framework Emulator for development

## �️ Installation & Setup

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

### Teams Integration Usage

#### Install Bot in Teams
1. Add the Task Manager bot to your Teams workspace
2. Start a conversation with the bot in any channel or direct message

#### Create Tasks
1. Message the bot: "Create a new task"
2. The bot will respond with an Adaptive Card form
3. Fill in the task details:
   - Task title
   - Description
   - Priority level
   - Due date
   - Assignee (from team members)
4. Click "Submit" to create the task

#### View and Manage Tasks
- Type "Show my tasks" to see your assigned tasks
- Type "Show team tasks" to see all team tasks
- Type "Show overdue tasks" to see overdue items
- Click on task cards to view details and update status

#### Interactive Features
- **Adaptive Cards**: Rich, interactive forms for task creation
- **Real-time Updates**: Instant notifications when tasks are assigned or updated
- **Task Actions**: Update task status, add comments, reassign tasks directly from Teams

### For Administrators

#### Install Slack App
1. Visit `/install-slack` in your web application
2. Click "Add to Slack"
3. Choose your workspace and authorize

#### Configure Teams Bot
1. Ensure Azure Bot is properly configured with correct messaging endpoint
2. Update the messaging endpoint in Azure Portal to: `https://your-app.ngrok.io/api/teams/messages`
3. Test bot functionality in Teams Admin Center
4. Deploy bot to Teams App Catalog for organization-wide access

#### Manage Workspaces
- Access the dashboard to view all workspaces
- Configure notification settings
- Monitor task creation and updates
- Manage both Slack and Teams integrations from unified dashboard

## 🏗️ Project Structure

```
slack-integrate/
├── components/              # React components
│   ├── AddUsersToWorkspace.js
│   ├── Navigation.js
│   ├── NotificationSettings.js
│   ├── SlackConnectButton.js
│   └── TeamsConnectButton.js
├── lib/                    # Utility libraries
│   ├── models/             # Database models
│   │   ├── task.js
│   │   ├── tenant.js
│   │   ├── teams-installation.js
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
│   ├── teams.js           # Teams API functions
│   ├── teams-bot.js       # Teams bot handler
│   ├── adaptive-cards.js  # Adaptive Card templates
│   └── task-handlers.js   # Task management logic
├── pages/                  # Next.js pages
│   ├── api/               # API routes
│   │   ├── slack/         # Slack integration endpoints
│   │   │   ├── commands.js
│   │   │   ├── oauth/
│   │   │   │   └── callback.js
│   │   │   └── link-user.js
│   │   ├── teams/         # Teams integration endpoints
│   │   │   ├── messages.js
│   │   │   └── install.js
│   │   ├── reports/
│   │   ├── scheduler/
│   │   └── tasks/
│   ├── dashboard/
│   ├── tasks/
│   ├── _app.js
│   ├── _document.js
│   ├── index.js
│   ├── install-slack.js
│   └── install-teams.js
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

### Teams Integration
- `POST /api/teams/messages` - Handle Teams bot messages
- `POST /api/teams/install` - Teams installation endpoint
- `GET /api/teams/auth` - Teams authentication flow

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

# Teams Bot (same as development)
MICROSOFT_APP_ID=your_microsoft_app_id
MICROSOFT_APP_PASSWORD=your_microsoft_app_password

# Security
ENCRYPTION_KEY=your_production_encryption_key
```

### Deployment Steps

1. **Update Slack App URLs**
   - Replace ngrok URLs with your production domain
   - Update all command, event, and interactive URLs

2. **Update Teams Bot Configuration**
   - Update messaging endpoint in Azure Portal to production URL
   - Ensure all API permissions are properly configured

3. **Deploy Application**
   ```bash
   npm run build
   npm start
   ```

4. **Verify Integration**
   - Test all Slack slash commands
   - Test Teams bot functionality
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

### Teams Integration Issues

1. **"Authorization has been denied for this request"**
   - Check `MICROSOFT_APP_ID` and `MICROSOFT_APP_PASSWORD` in environment variables
   - Ensure Bot Framework is properly configured in Azure
   - Verify messaging endpoint URL is correct and accessible

2. **"Bot not responding in Teams"**
   - Check that bot is installed in Teams workspace
   - Verify messaging endpoint is reachable
   - Check Azure Bot Service logs for errors

3. **"Adaptive Cards not displaying"**
   - Ensure Adaptive Card JSON is properly formatted
   - Check Teams client version supports card features
   - Verify bot has correct permissions to send cards

4. **"User authentication failing"**
   - Check Microsoft Graph API permissions
   - Ensure tenant ID is correct for multi-tenant setup
   - Verify OAuth flow is properly configured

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
- [TEAMS_SETUP.md](./TEAMS_SETUP.md) - Comprehensive Teams integration guide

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

