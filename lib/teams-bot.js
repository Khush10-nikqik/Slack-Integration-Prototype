/**
 * Teams Bot Integration Module
 * 
 * This module provides the core functionality for interacting with Microsoft Teams
 * through the Bot Framework. It handles:
 * 
 * - Bot Framework authentication and adapter setup
 * - Proactive messaging to Teams channels
 * - Direct messaging to individual users
 * - Adaptive Card creation and delivery
 * - User lookup via Microsoft Graph API
 * 
 * Uses Microsoft's recommended single-tenant CloudAdapter approach for
 * secure and scalable Teams bot integration.
 */

import { CloudAdapter, ConfigurationBotFrameworkAuthentication, ConversationState, MemoryStorage } from 'botbuilder';
import { MicrosoftAppCredentials } from 'botframework-connector';

// BOT FRAMEWORK SETUP: Single-tenant CloudAdapter configuration
// This is Microsoft's current recommended approach for Teams bots
const botFrameworkAuthentication = new ConfigurationBotFrameworkAuthentication({
  MicrosoftAppId: process.env.AZURE_CLIENT_ID,
  MicrosoftAppPassword: process.env.AZURE_CLIENT_SECRET,
  MicrosoftAppType: 'SingleTenant',
  MicrosoftAppTenantId: process.env.AZURE_TENANT_ID,
});

// Create adapter for handling Teams bot communications
const adapter = new CloudAdapter(botFrameworkAuthentication);

// ERROR HANDLING: Global error handler for bot adapter
adapter.onTurnError = async (context, error) => {
  console.error('Teams Bot Adapter Error:', error);
};

// CONVERSATION STATE: In-memory storage for conversation data
// This maintains bot state across conversation turns
const memoryStorage = new MemoryStorage();
const conversationState = new ConversationState(memoryStorage);

/**
 * Send proactive message to Teams channel
 * 
 * This function enables the bot to send messages to channels without
 * being triggered by a user message. It's used for:
 * - Task creation confirmations
 * - Status change notifications
 * - Summary reports
 * - System alerts
 * 
 * @param {Object} conversationReference - Stored conversation reference from bot installation
 * @param {Object} cardData - Message content data for the Adaptive Card
 * @returns {Promise<boolean>} - Success status (true if sent, false if failed)
 */
export async function sendProactiveTeamsMessage(conversationReference, cardData) {
  // CREDENTIALS: Extract Azure app credentials from environment
  const appId = process.env.AZURE_CLIENT_ID || '';
  const appPassword = process.env.AZURE_CLIENT_SECRET || '';
  const tenantId = process.env.AZURE_TENANT_ID || '';

  // DEBUGGING: Log key information for troubleshooting
  console.log('🔍 Teams Message Debug:');
  console.log('Conversation reference exists:', !!conversationReference);
  console.log('Service URL:', conversationReference?.serviceUrl);
  console.log('Conversation ID:', conversationReference?.conversation?.id);
  console.log('Bot ID:', conversationReference?.bot?.id);
  console.log('🔑 App ID:', appId);
  console.log('🔑 App Password first 4 chars:', appPassword?.substring(0, 4));
  console.log('🔑 Tenant ID:', tenantId);

  // VALIDATION: Ensure required parameters are present
  if (!conversationReference) {
    console.error('❌ No conversation reference provided');
    return false;
  }

  if (!appId || !appPassword || !tenantId) {
    console.error('❌ Missing credentials - check AZURE_CLIENT_ID, AZURE_CLIENT_SECRET, AZURE_TENANT_ID');
    return false;
  }

  try {
    // AUTHENTICATION: Create fresh CloudAdapter instance per call
    // This ensures clean authentication state and prevents token reuse issues
    const freshAuth = new ConfigurationBotFrameworkAuthentication({
      MicrosoftAppId: appId,
      MicrosoftAppPassword: appPassword,
      MicrosoftAppType: 'SingleTenant',
      MicrosoftAppTenantId: tenantId,
    });

    const freshAdapter = new CloudAdapter(freshAuth);

    // ERROR HANDLING: Set up error handler for this specific adapter instance
    freshAdapter.onTurnError = async (context, error) => {
      console.error('❌ Teams turn error:', error);
      throw error;
    };

    // SERVICE URL TRUST: Required for proactive messaging security
    // This tells the Bot Framework to trust the Teams service URL
    MicrosoftAppCredentials.trustServiceUrl(conversationReference.serviceUrl);

    console.log('📤 Sending proactive message...');

    // PROACTIVE MESSAGING: Use continueConversationAsync to send message
    // The adapter handles authentication and message delivery
    await freshAdapter.continueConversationAsync(
      appId,                                    // Bot application ID
      conversationReference,                    // Stored conversation context
      async (turnContext) => {                  // Callback for message creation
        const card = createTaskCard(cardData);  // Create Adaptive Card
        await turnContext.sendActivity({ attachments: [card] }); // Send message
      }
    );

    console.log('✅ Teams proactive message sent successfully');
    return true;

  } catch (error) {
    // ERROR ANALYSIS: Provide detailed error information for troubleshooting
    console.error('❌ Failed to send Teams proactive message:', error);
    console.error('Status code:', error.statusCode);
    console.error('Message:', error.message);

    // COMMON ERROR SCENARIOS: Provide specific guidance for frequent issues
    if (error.statusCode === 401) {
      console.error('→ Check: AZURE_TENANT_ID is correct');
      console.error('→ Check: App Registration is Single Tenant');
      console.error('→ Check: Bot is installed in the Teams channel');
    } else if (error.statusCode === 403) {
      console.error('→ Bot not installed in this channel/team');
    } else if (error.statusCode === 404) {
      console.error('→ Conversation reference is stale - reinstall bot and re-link channel');
    }

    return false;
  }
}

/**
 * Create Teams Adaptive Card for task notifications
 * 
 * This function generates Adaptive Cards for different types of task-related
 * notifications including:
 * - New task creation
 * - Task status updates
 * - Summary reports
 * - Custom cards (for forms)
 * 
 * @param {Object} taskData - Task information and card configuration
 * @returns {Object} Teams Adaptive Card attachment object
 */
function createTaskCard(taskData) {
  // CUSTOM CARD HANDLING: Support for pre-built cards (e.g., task creation forms)
  // This allows passing custom Adaptive Cards directly without modification
  if (taskData.customCard) {
    return {
      contentType: 'application/vnd.microsoft.card.adaptive',
      content: taskData.customCard
    };
  }

  // CARD TYPE DETECTION: Determine what type of card to create
  const isSummary = taskData.status === 'Summary' && taskData.summaryData;
  const isStatusChange = taskData.statusChange && taskData.statusChange.from && taskData.statusChange.to;
  
  if (isSummary) {
    // SUMMARY CARD: Create comprehensive task summary report
    const { statistics, topOverdueTasks, recentCompletions, dateRange, frequency } = taskData.summaryData;
    
    // FREQUENCY EMOJIS: Visual indicators for different report types
    const frequencyEmoji = {
      daily: '📅',
      weekly: '📊',
      monthly: '📈'
    };

    // SUMMARY CARD STRUCTURE: Create comprehensive report card
    return {
      contentType: 'application/vnd.microsoft.card.adaptive',
      content: {
        type: 'AdaptiveCard',
        version: '1.4',
        body: [
          // CARD HEADER: Title with frequency indicator
          {
            type: 'TextBlock',
            text: `${frequencyEmoji[frequency]} ${frequency.charAt(0).toUpperCase() + frequency.slice(1)} Task Summary`,
            size: 'large',
            weight: 'bolder',
            color: 'accent'
          },
          // SUBTITLE: Report description
          {
            type: 'TextBlock',
            text: taskData.title,
            size: 'medium',
            weight: 'bolder',
            wrap: true
          },
          // DATE RANGE: Report period information
          {
            type: 'TextBlock',
            text: `📅 **Date Range:** ${new Date(dateRange.startDate).toLocaleDateString()} - ${new Date(dateRange.endDate).toLocaleDateString()}`,
            wrap: true,
            spacing: 'medium'
          },
          // KEY METRICS: Statistics in fact set format
          {
            type: 'FactSet',
            facts: [
              { title: 'Total Tasks:', value: statistics.totalTasks.toString() },
              { title: 'Completed Tasks:', value: `${statistics.completedTasks} (${statistics.completionRate}%)` },
              { title: 'Overdue Tasks:', value: `${statistics.overdueTasks} ${statistics.overdueTasks > 0 ? '⚠️' : ''}` }
            ],
            spacing: 'medium'
          },
          // OVERDUE TASKS SECTION: Show critical items if any exist
          ...(topOverdueTasks.length > 0 ? [{
            type: 'TextBlock',
            text: '🔥 **Top Priority Overdue:**',
            weight: 'bolder',
            color: 'warning',
            spacing: 'medium'
          }] : []),
          // OVERDUE TASK LIST: Individual overdue task items
          ...topOverdueTasks.map(task => ({
            type: 'TextBlock',
            text: `• [#${task.taskId}] ${task.title} - Assigned to: ${task.assigneeName}`,
            wrap: true,
            spacing: 'small'
          })),
          // RECENT COMPLETIONS SECTION: Show recently completed tasks
          ...(recentCompletions.length > 0 ? [{
            type: 'TextBlock',
            text: '📋 **Recent Completions:**',
            weight: 'bolder',
            color: 'good',
              spacing: 'medium'
          }] : []),
          // COMPLETION LIST: Individual completed task items
          ...recentCompletions.map(task => ({
            type: 'TextBlock',
            text: `• [#${task.taskId}] ${task.title} - Completed by: ${task.assigneeName}`,
            wrap: true,
            spacing: 'small'
          }))
        ],
        // ACTION BUTTON: Link to dashboard for detailed view
        actions: [
          {
            type: 'Action.OpenUrl',
            title: 'View Dashboard',
            url: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/dashboard`
          }
        ]
      }
    };
  }

  // STANDARD TASK CARD: For new tasks and status updates
  return {
    contentType: 'application/vnd.microsoft.card.adaptive',
    content: {
      type: 'AdaptiveCard',
      version: '1.4',
      body: [
        // CARD HEADER: Dynamic title based on action type
        {
          type: 'TextBlock',
          text: isStatusChange ? '🔄 Task Status Updated' : '🆕 New Task Created',
          size: 'large',
          weight: 'bolder',
          color: isStatusChange ? 'good' : 'accent'
        },
        // TASK TITLE: Main task information
        {
          type: 'TextBlock',
          text: taskData.title,
          size: 'medium',
          weight: 'bolder',
          wrap: true
        },
        // STATUS CHANGE NOTIFICATION: Only shown for status updates
        ...(isStatusChange ? [{
          type: 'TextBlock',
          text: `Status changed from **${taskData.statusChange.from}** to **${taskData.statusChange.to}**`,
          color: 'good',
          wrap: true,
          spacing: 'medium'
        }] : []),
        // TASK METRICS: Key task information in fact set format
        {
          type: 'FactSet',
          facts: [
            { title: 'Task ID:', value: `#${taskData.taskId}` },
            { title: 'Assigned to:', value: taskData.assigneeName || 'Unassigned' },
            { title: 'Assigned by:', value: taskData.assignedByName || 'Unknown' },
            { title: 'Priority:', value: taskData.priority || 'Medium' },
            { title: 'Current Status:', value: taskData.status || 'Backlog' },
            // CONDITIONAL DUE DATE: Only show if due date exists
            ...(taskData.dueDate ? [{
              title: 'Due Date:',
              value: new Date(taskData.dueDate).toLocaleDateString()
            }] : [])
          ]
        },
        // TASK DESCRIPTION: Optional detailed description
        ...(taskData.description ? [{
          type: 'TextBlock',
          text: `📝 **Description:** ${taskData.description}`,
          wrap: true,
          spacing: 'medium'
        }] : [])
      ],
      // ACTION BUTTON: Link to task dashboard
      actions: [
        {
          type: 'Action.OpenUrl',
          title: 'View in Dashboard',
          url: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/dashboard`
        }
      ]
    }
  };
}

/**
 * Send direct message to Teams user
 * 
 * This function enables the bot to send personal messages to individual users
 * without requiring them to message the bot first. It's used for:
 * - Task assignment notifications
 * - Personal task reminders
 * - Status change alerts to specific users
 * 
 * Requires Microsoft Graph API to lookup user IDs from email addresses.
 * 
 * @param {string} userEmail - User's email address for identification
 * @param {Object} cardData - Message content data for the Adaptive Card
 * @returns {Promise<boolean>} - Success status (true if sent, false if failed)
 */
export async function sendTeamsDirectMessage(userEmail, cardData) {
  // CREDENTIALS: Extract Azure app credentials from environment
  const appId = process.env.AZURE_CLIENT_ID || '';
  const appPassword = process.env.AZURE_CLIENT_SECRET || '';
  const tenantId = process.env.AZURE_TENANT_ID || '';

  // DEBUGGING: Log key information for troubleshooting
  console.log('🔍 Teams Direct Message Debug:');
  console.log('User email:', userEmail);
  console.log('🔑 App ID:', appId);
  console.log('🔑 App Password first 4 chars:', appPassword?.substring(0, 4));
  console.log('🔑 Tenant ID:', tenantId);

  // VALIDATION: Ensure required parameters are present
  if (!userEmail) {
    console.error('❌ No user email provided');
    return false;
  }

  if (!appId || !appPassword || !tenantId) {
    console.error('❌ Missing credentials - check AZURE_CLIENT_ID, AZURE_CLIENT_SECRET, AZURE_TENANT_ID');
    return false;
  }

  try {
    // USER LOOKUP: Get Teams user ID using Microsoft Graph API
    // This converts email address to Teams user ID required for messaging
    const userTeamsId = await getUserTeamsId(userEmail);
    if (!userTeamsId) {
      console.error('❌ Could not find Teams user ID for:', userEmail);
      return false;
    }

    // AUTHENTICATION: Create fresh CloudAdapter instance per call
    // This ensures clean authentication state and prevents token reuse issues
    const freshAuth = new ConfigurationBotFrameworkAuthentication({
      MicrosoftAppId: appId,
      MicrosoftAppPassword: appPassword,
      MicrosoftAppType: 'SingleTenant',
      MicrosoftAppTenantId: tenantId,
    });

    const freshAdapter = new CloudAdapter(freshAuth);

    // ERROR HANDLING: Set up error handler for this specific adapter instance
    freshAdapter.onTurnError = async (context, error) => {
      console.error('❌ Teams turn error:', error);
      throw error;
    };

    console.log('📤 Sending direct message to Teams user...', userTeamsId);

    // CONVERSATION SETUP: Create parameters for personal chat
    const conversationParameters = {
      isGroup: false,                              // Personal chat (not group)
      bot: {
        id: appId,                                 // Bot application ID
        name: 'Task Management Bot'               // Bot display name
      },
      members: [
        {
          id: userTeamsId,                         // Target user's Teams ID
          name: userEmail                          // User's email as display name
        }
      ],
      tenantId: tenantId                          // Azure tenant ID
    };

    // CONVERSATION CREATION: Create personal chat and send message
    await freshAdapter.createConversationAsync(
      appId,                                    // First parameter: bot app ID
      'msteams',                               // Channel type
      'https://smba.trafficmanager.net/emea/', // Service URL for Teams
      'https://api.botframework.com',          // Bot Framework service URL
      conversationParameters,                  // Conversation setup
      async (turnContext) => {                  // Callback for message creation
        const card = createTaskCard(cardData);  // Create Adaptive Card
        await turnContext.sendActivity({ attachments: [card] }); // Send message
      }
    );

    console.log('✅ Teams direct message sent successfully');
    return true;

  } catch (error) {
    // ERROR ANALYSIS: Provide detailed error information for troubleshooting
    console.error('❌ Failed to send Teams direct message:', error);
    console.error('Status code:', error.statusCode);
    console.error('Message:', error.message);

    // COMMON ERROR SCENARIOS: Provide specific guidance for frequent issues
    if (error.statusCode === 401) {
      console.error('→ Check: AZURE_TENANT_ID is correct');
      console.error('→ Check: App Registration is Single Tenant');
      console.error('→ Check: Bot permissions for personal chats');
    } else if (error.statusCode === 403) {
      console.error('→ Bot not installed for this user');
      console.error('→ User needs to install the bot first');
    } else if (error.statusCode === 404) {
      console.error('→ User not found or bot not installed');
    }

    return false;
  }
}

/**
 * Get Teams user ID from email using Microsoft Graph API
 * 
 * This function looks up a user's Teams ID by their email address using
 * the Microsoft Graph API. This is required because Teams messaging
 * uses user IDs rather than email addresses.
 * 
 * @param {string} userEmail - User's email address to lookup
 * @returns {Promise<string|null>} - Teams user ID or null if not found
 */
async function getUserTeamsId(userEmail) {
  try {
    // INSTALLATION LOOKUP: Get Teams installation for Graph API authentication
    // We need an existing Teams installation to get valid tokens for Graph API
    const TeamsInstallation = (await import('./models/teams-installation.js')).default;
    const { getValidTeamsToken } = (await import('./teams-token-refresh.js'));
    
    // Find most recent Teams installation
    const install = await TeamsInstallation.findOne({
      conversationType: "channel"
    }).sort({ installedAt: -1 });

    if (!install?.accessToken) {
      console.error('❌ No Teams installation found for Graph API');
      return null;
    }

    // TOKEN MANAGEMENT: Get valid access token for Graph API
    const validToken = await getValidTeamsToken(install);
    
    // USER LOOKUP: Search for user by email using Graph API
    const axios = (await import('axios')).default;
    const userRes = await axios.get(
      `https://graph.microsoft.com/v1.0/users/${userEmail}`,
      {
        headers: {
          Authorization: `Bearer ${validToken}`,
        },
      }
    );

    // RESULT VALIDATION: Check if user ID was returned
    if (userRes.data?.id) {
      console.log('✅ Found Teams user ID:', userRes.data.id);
      return userRes.data.id;
    }

    return null;
  } catch (error) {
    // ERROR HANDLING: Log detailed error information
    console.error('❌ Error getting Teams user ID:', error.response?.data || error.message);
    return null;
  }
}

// EXPORTS: Export adapter and conversation state for use in other modules
export { adapter, conversationState };