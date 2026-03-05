/**
 * Teams Messages API Handler
 * 
 * This endpoint handles all incoming Teams bot messages and activities.
 * It supports:
 * - Bot installation and conversation updates
 * - Task creation through natural language and Adaptive Cards
 * - Command processing (create task, help)
 * - User management and workspace linking
 * 
 * The handler uses a development bypass to avoid BotFrameworkAdapter
 * authorization issues in development environments.
 */

import { connectDB } from "../../../lib/db";
import TeamsInstallation from "../../../lib/models/teams-installation";
import Tenant from "../../../lib/models/tenant";
import Task from "../../../lib/models/task";
import User from "../../../lib/models/user";
import WorkspaceTeamsLink from "../../../lib/models/workspace-teams-link";
import { getTaskCreationCard, getPrefilledTaskCreationCard, getTaskConfirmationCard, getHelpCard, getTenantUsers } from "../../../lib/adaptive-cards";
import { sendProactiveTeamsMessage, sendTeamsDirectMessage } from "../../../lib/teams-bot";
import { extractTaskFromText } from "../../../lib/groq";

/**
 * Parses task information from natural language Teams message
 * 
 * Extracts structured task data from unstructured text using regex patterns.
 * Supports priority levels, due dates, from dates, and title extraction.
 * 
 * @param {string} message - The raw Teams message text
 * @returns {Object} Parsed task data with title, description, priority, dueDate, fromDate
 */
function parseTaskFromMessage(message) {
  const text = message.trim();
  
  // Regex patterns for extracting different task components
  const patterns = {
    // Priority patterns: matches "priority: high" or "p: critical"
    priority: /(?:priority|p)[:\s]+(critical|high|medium|low)/i,
    
    // Due date patterns: matches "due: 2024-01-15" or "deadline: tomorrow"
    dueDate: /(?:due|deadline)[:\s]+(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}|tomorrow|today|next week)/i,
    
    // From date patterns: matches "from: 2024-01-15" or "start: today"
    fromDate: /(?:from|start)[:\s]+(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}|tomorrow|today|next week)/i,
    
    // Title extraction: captures first line before any metadata markers
    title: /^([^\n#@]+)/i
  };

  // Initialize result object with default values
  const result = {
    title: null,
    description: text,
    priority: null,
    dueDate: null,
    fromDate: null
  };

  // Extract and normalize priority from text
  const priorityMatch = text.match(patterns.priority);
  if (priorityMatch) {
    // Capitalize first letter, lowercase rest (e.g., "critical" -> "Critical")
    result.priority = priorityMatch[1].charAt(0).toUpperCase() + priorityMatch[1].slice(1).toLowerCase();
  }

  // Extract due date if present
  const dueDateMatch = text.match(patterns.dueDate);
  if (dueDateMatch) {
    result.dueDate = dueDateMatch[1];
  }

  // Extract from date if present
  const fromDateMatch = text.match(patterns.fromDate);
  if (fromDateMatch) {
    result.fromDate = fromDateMatch[1];
  }

  // Extract title from the first non-empty line
  const lines = text.split('\n').filter(line => line.trim());
  if (lines.length > 0) {
    // Remove task metadata patterns from the title to clean it up
    let title = lines[0].trim();
    title = title.replace(/(?:priority|p)[:\s]+(critical|high|medium|low)/gi, '');
    title = title.replace(/(?:due|deadline)[:\s]+(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}|tomorrow|today|next week)/gi, '');
    title = title.replace(/(?:from|start)[:\s]+(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4}|tomorrow|today|next week)/gi, '');
    title = title.trim();
    
    if (title.length > 0) {
      // Truncate title if too long (max 100 chars)
      result.title = title.length > 100 ? title.substring(0, 100) + '...' : title;
    }
  }

  // Fallback: if no clear title found, use first 100 chars of entire message
  if (!result.title) {
    result.title = text.length > 100 ? text.substring(0, 100) + '...' : text;
  }

  return result;
}

/**
 * Sends an Adaptive Card to a Teams conversation
 * 
 * This function handles the complexity of sending Adaptive Cards by:
 * 1. Finding the appropriate Teams installation record
 * 2. Updating conversation reference with current conversation ID
 * 3. Formatting card data for the Teams bot service
 * 4. Sending the card via proactive messaging
 * 
 * @param {string} serviceUrl - Teams service URL for API calls
 * @param {string} conversationId - Target conversation ID
 * @param {Object} card - Adaptive Card object to send
 * @param {string} tenantId - Teams tenant ID for lookup
 * @returns {Object} Success/failure status with message
 */
async function sendAdaptiveCard(serviceUrl, conversationId, card, tenantId) {
  try {
    console.log("📤 Sending Adaptive Card:", JSON.stringify(card, null, 2));
    console.log(`📍 To conversation: ${conversationId}`);
    console.log(`🏢 Tenant: ${tenantId}`);
    
    // Find Teams installation record to get conversation reference
    // This contains the bot's context for sending messages
    const installation = await TeamsInstallation.findOne({
      teamsTenantId: tenantId,
      serviceUrl: serviceUrl
    }).sort({ installedAt: -1 }); // Get most recent installation

    if (!installation || !installation.conversationReference) {
      console.error("❌ No conversation reference found for this tenant");
      return { success: false, error: "No conversation reference found" };
    }

    // Update conversation reference with current conversation ID
    // This ensures we send to the correct conversation context
    const conversationReference = {
      ...installation.conversationReference,
      conversation: {
        ...installation.conversationReference.conversation,
        id: conversationId
      }
    };

    // Prepare card data for the Teams bot service
    // The sendProactiveTeamsMessage function expects this format
    const cardData = {
      title: card.body?.[0]?.text || "Task Management",
      description: card.body?.[1]?.text || "Interactive form",
      status: "AdaptiveCard",
      customCard: card // Pass our custom Adaptive Card directly
    };

    const result = await sendProactiveTeamsMessage(conversationReference, cardData);
    
    if (result) {
      console.log("✅ Adaptive Card sent successfully to Teams");
      return { success: true, message: "Card sent successfully" };
    } else {
      console.error("❌ Failed to send Adaptive Card to Teams");
      return { success: false, error: "Failed to send card" };
    }

  } catch (error) {
    console.error("Error sending Adaptive Card:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Generates the next sequential 4-digit task number for a tenant
 * 
 * This function ensures unique task IDs in the format "teams-XXXX"
 * where XXXX is a 4-digit number starting from 4471.
 * 
 * @param {string} tenantId - MongoDB tenant ID
 * @returns {number} Next sequential task number
 */
async function getNextTaskNumber(tenantId) {
  try {
    // Find the highest existing 4-digit task number for this tenant
    // Only matches IDs in format "teams-1234" (exactly 4 digits)
    const lastTask = await Task.findOne({ 
      tenantId: tenantId,
      taskId: { $regex: '^teams-[0-9]{4}$' } // 4-digit format only
    })
    .sort({ taskId: -1 }) // Get task with highest numeric ID
    .select('taskId');
    
    let nextNumber = 4471; // Starting point for 4-digit format
    
    if (lastTask && lastTask.taskId) {
      // Extract numeric part from task ID (e.g., "teams-1234" -> 1234)
      const existingNumber = parseInt(lastTask.taskId.replace('teams-', ''));
      if (!isNaN(existingNumber) && existingNumber >= 1000) {
        nextNumber = existingNumber + 1; // Increment from existing
      }
    }
    
    // Ensure we maintain 4-digit format
    if (nextNumber < 1000) {
      nextNumber = 4471; // Reset to starting point if too small
    }
    
    return nextNumber;
  } catch (error) {
    console.error('Error getting next task number:', error);
    return 4471; // Fallback to starting number
  }
}

/**
 * Finds an existing user or creates a new one from Teams context
 * 
 * This function handles user management by:
 * 1. Validating email format (rejects @teams.local emails)
 * 2. Looking up existing users by email and tenant
 * 3. Creating new users if they don't exist
 * 4. Using Teams user information for user profile
 * 
 * @param {string} email - User email address
 * @param {string} tenantId - MongoDB tenant ID
 * @param {string} teamsUserId - Teams user ID
 * @param {string} teamsUserName - Teams user display name
 * @returns {Object|null} User document or null if invalid email
 */
async function findOrCreateUserByEmail(email, tenantId, teamsUserId, teamsUserName) {
  // Validate email format - reject internal Teams emails
  // @teams.local emails are not real email addresses
  if (!email || email.includes('@teams.local')) {
    console.log("❌ Invalid email format, skipping user creation:", email);
    return null;
  }

  // Look for existing user by email (case-insensitive) within the tenant
  let user = await User.findOne({ 
    tenantId: tenantId,
    email: email.toLowerCase().trim()
  });

  if (!user) {
    // Create new user if not found
    user = new User({
      tenantId: tenantId,
      name: teamsUserName || email.split('@')[0], // Use Teams name or email username
      email: email.toLowerCase().trim(),
      teamsUserId: teamsUserId, // Store Teams user ID for future reference
      password: "teams-placeholder" // Placeholder password (Teams users don't need passwords)
    });
    await user.save();
    console.log(`Created new user: ${email}`);
  }

  return user;
}

/**
 * Processes task creation from Adaptive Card form submission
 * 
 * This is the core function that handles task creation when users submit
 * the Adaptive Card form. It includes comprehensive validation, workspace
 * resolution, user management, and notification sending.
 * 
 * Process flow:
 * 1. Validate conversation type (channels only, not DMs)
 * 2. Extract and validate form data
 * 3. Find tenant and workspace
 * 4. Resolve assignee user
 * 5. Create task with sequential ID
 * 6. Send notifications and confirmation
 * 
 * @param {Object} activity - Teams activity object containing card submission
 * @param {Object} res - Express response object
 * @returns {Promise} Response with task creation status
 */
async function processTaskCreationFromCard(activity, res) {
  try {
    console.log("🔍 Starting processTaskCreationFromCard...");
    const { value } = activity; // Card submission data
    console.log("📝 Card submission data:", JSON.stringify(value, null, 2));
    
    // Extract Teams context from activity
    const teamsTenantId = activity.channelData?.tenant?.id;
    const teamsUserId = activity.from?.id;
    const teamsUserName = activity.from?.name;
    const serviceUrl = activity.serviceUrl;
    const conversationId = activity.conversation?.id;

    console.log("🔍 Extracted context:");
    console.log("  - teamsTenantId:", teamsTenantId);
    console.log("  - teamsUserId:", teamsUserId);
    console.log("  - teamsUserName:", teamsUserName);
    console.log("  - serviceUrl:", serviceUrl);
    console.log("  - conversationId:", conversationId);
    console.log("  - conversation type:", activity.conversation?.conversationType || activity.conversation?.type);

    // SECURITY & UX: Task creation only works in channels, not DMs
    // This prevents confusion and ensures proper workspace context
    if (activity.conversation?.conversationType === 'personal' || 
        activity.conversation?.type === 'personal' ||
        !activity.conversation?.id?.includes('@thread.tacv2')) {
      console.log("📝 Task creation attempted from DM - sending helpful message");
      
      // Create helpful guide card for DM users
      const helpCard = {
        type: "AdaptiveCard",
        version: "1.5",
        body: [
          {
            type: "TextBlock",
            text: "💡 Task Creation Guide",
            size: "large",
            weight: "bolder",
            color: "accent"
          },
          {
            type: "TextBlock",
            text: "Task creation works best from a channel. Head to any channel where I'm added and try again there!",
            wrap: true,
            color: "default"
          },
          {
            type: "TextBlock",
            text: "Please use me in a channel connected to your workspace.",
            wrap: true,
            color: "default",
            spacing: "medium"
          }
        ]
      };

      await sendAdaptiveCard(serviceUrl, conversationId, helpCard, teamsTenantId);
      return res.status(200).json({ message: "Guide message sent" });
    }

    // FORM VALIDATION: Title is required
    if (!value.title || value.title.trim() === '') {
      console.log("❌ Validation failed: Title is required");
      return res.status(400).json({ message: "Task title is required" });
    }

    console.log("✅ Title validation passed:", value.title);

    // TENANT RESOLUTION: Find tenant by Teams tenant ID or slug
    // This connects the Teams context to our application's tenant system
    console.log("🔍 Finding tenant...");
    const tenant = await Tenant.findOne({ 
      $or: [
        { slug: `teams-${teamsTenantId}` }, // Legacy slug format
        { teamsTenantId: teamsTenantId }    // Direct Teams tenant ID
      ]
    });

    if (!tenant) {
      console.log("❌ Tenant not found for:", teamsTenantId);
      return res.status(404).json({ message: "Tenant not found" });
    }

    console.log("✅ Tenant found:", tenant.name, "ID:", tenant._id);

    // WORKSPACE RESOLUTION: Find or create workspace for task context
    // This ensures tasks are properly organized within workspaces
    console.log("🔍 Finding/creating workspace...");
    let workspaceId = null;
    const Workspace = (await import("../../../lib/models/workspace")).default;
    
    // Extract Teams channel and team information from activity
    let teamsChannelId = activity.channel?.id;
    let teamsTeamId = activity.channelData?.team?.id;
    
    // Extract channel ID from conversation ID if not directly available
    // Conversation ID format: 19:channelId@thread.tacv2;messageid=xxx
    if (!teamsChannelId && conversationId) {
      teamsChannelId = conversationId.split(';')[0]; // Remove messageid part
    }
    
    // For card submissions, try to find team ID from stored links
    // This handles cases where team ID is not in the activity payload
    if (!teamsTeamId && teamsChannelId) {
      console.log("🔍 Team ID not found in activity, trying to find from stored links...");
      const tempLink = await WorkspaceTeamsLink.findOne({
        teamsChannelId: teamsChannelId
      });
      if (tempLink) {
        teamsTeamId = tempLink.teamsTeamId;
        console.log("✅ Found team ID from stored link:", teamsTeamId);
      }
    }
    
    console.log("🔍 Channel/Team extraction:");
    console.log("  - teamsChannelId:", teamsChannelId);
    console.log("  - teamsTeamId:", teamsTeamId);
    
    // WORKSPACE LINKING STRATEGY: Try multiple approaches to find linked workspace
    // Priority order: Exact match -> Tenant fallback -> Channel ID only -> Default workspace
    if (teamsChannelId && teamsTeamId) {
      console.log("🔗 Looking for workspace linked to Teams channel:", teamsChannelId);
      
      // STRATEGY 1: Exact match by Teams tenant, team, and channel (most accurate)
      let workspaceLink = await WorkspaceTeamsLink.findOne({
        teamsTenantId: teamsTenantId,
        teamsTeamId: teamsTeamId,
        teamsChannelId: teamsChannelId
      });
      
      // STRATEGY 2: Fallback by tenant ID (backward compatibility)
      if (!workspaceLink) {
        console.log("🔄 Trying fallback lookup by tenantId...");
        workspaceLink = await WorkspaceTeamsLink.findOne({
          tenantId: tenant._id,
          teamsTeamId: teamsTeamId,
          teamsChannelId: teamsChannelId
        });
      }
      
      // STRATEGY 3: Most permissive fallback by channel ID only
      if (!workspaceLink) {
        console.log("🔄 Trying fallback lookup by channel ID only...");
        workspaceLink = await WorkspaceTeamsLink.findOne({
          teamsChannelId: teamsChannelId
        });
      }
      
      if (workspaceLink) {
        workspaceId = workspaceLink.workspaceId;
        console.log("✅ Found linked workspace:", workspaceId);
      } else {
        console.log("⚠️ No workspace link found for channel:", teamsChannelId);
      }
    } else if (teamsChannelId) {
      // STRATEGY 4: Channel ID only lookup (when team ID is missing)
      console.log("🔗 Looking for workspace by channel ID only:", teamsChannelId);
      const workspaceLink = await WorkspaceTeamsLink.findOne({
        teamsChannelId: teamsChannelId
      });
      
      if (workspaceLink) {
        workspaceId = workspaceLink.workspaceId;
        console.log("✅ Found linked workspace by channel ID:", workspaceId);
      } else {
        console.log("⚠️ No workspace link found for channel:", teamsChannelId);
      }
    }
    
    // FALLBACK STRATEGY: Use any workspace in tenant or create default
    if (!workspaceId) {
      console.log("🔍 No channel link found, looking for any workspace in tenant...");
      const workspace = await Workspace.findOne({ tenantId: tenant._id });
      
      if (workspace) {
        workspaceId = workspace._id;
        console.log("✅ Using existing workspace (no channel link found):", workspace.name, "ID:", workspaceId);
      } else {
        // Create default workspace only if no workspace exists at all
        console.log("📝 No workspace found in tenant, creating default workspace...");
        const defaultWorkspace = new Workspace({
          tenantId: tenant._id,
          name: "Teams Workspace",
          description: `Default workspace for Teams integration`
        });
        await defaultWorkspace.save();
        workspaceId = defaultWorkspace._id;
        console.log("✅ Default workspace created:", "ID:", workspaceId);
      }
    }

    // ASSIGNEE RESOLUTION: Find or create the user who will be assigned the task
    console.log("🔍 Finding/creating assignee user...");
    let assigneeUser;
    
    if (value.assigneeEmail && value.assigneeEmail.trim()) {
      // STRATEGY 1: Email input (backward compatibility for manual email entry)
      console.log("📧 Looking up user by email:", value.assigneeEmail);
      assigneeUser = await findOrCreateUserByEmail(
        value.assigneeEmail,
        tenant._id,
        teamsUserId,
        teamsUserName
      );
      
      if (!assigneeUser) {
        console.log("❌ Invalid assignee email provided");
        return res.status(400).json({ 
          message: "Invalid assignee email. Please provide a valid email address." 
        });
      }
    } else {
      // STRATEGY 2: Dropdown selection (preferred modern approach)
      // Look up by Teams user ID or create new user from Teams context
      console.log("👤 Using dropdown selection for assignee");
      assigneeUser = await User.findOne({ 
        tenantId: tenant._id,
        teamsUserId: teamsUserId 
      });
      
      if (!assigneeUser) {
        console.log("📝 Creating new user for sender...");
        // Only create user if we have a real email from Teams (not @teams.local)
        if (activity.from?.email) {
          assigneeUser = new User({
            tenantId: tenant._id,
            name: teamsUserName || `Teams User ${teamsUserId}`,
            email: activity.from.email,
            teamsUserId: teamsUserId,
            teamsTenantId: teamsTenantId,
            password: "teams-placeholder" // Placeholder password
          });
          await assigneeUser.save();
          console.log("✅ Created user:", assigneeUser.email);
        } else {
          console.log("⚠️ No real email available for Teams user, skipping user creation");
          return res.status(400).json({ 
            message: "Cannot create task: No valid email available for assignee. Please ensure your Teams profile has a valid email address." 
          });
        }
      }
    }

    console.log(" Assignee user found/created:", assigneeUser.email, "ID:", assigneeUser._id);

    // TASK CREATION: Create the task with all resolved information
    console.log(" Creating task...");
    
    // Generate sequential 4-digit task ID for uniqueness
    const nextTaskNumber = await getNextTaskNumber(tenant._id);
    const taskId = `teams-${nextTaskNumber}`;
    
    console.log("🔍 Task creation context:");
    console.log("  - Tenant ID:", tenant._id);
    console.log("  - Workspace ID:", workspaceId);
    console.log("  - Task ID:", taskId);
    
    // Create task document with all form data
    const newTask = new Task({
      taskId: taskId,                    // Unique task identifier
      tenantId: tenant._id,              // Tenant ownership
      workspaceId: workspaceId,          // Workspace organization
      title: value.title.trim(),         // Task title (required)
      description: value.description?.trim() || '', // Optional description
      status: value.status || "Backlog", // Default status
      priority: value.priority || "Medium", // Default priority
      assigneeId: assigneeUser._id,      // Assigned user
      assignedBy: assigneeUser._id,      // Creator (using assignee for now)
      dueDate: value.dueDate || null,    // Optional due date
      fromDate: value.fromDate || null    // Optional start date
    });

    console.log("💾 Saving task to database...");
    await newTask.save();
    console.log("✅ Task saved successfully:", taskId);

    // NOTIFICATION SYSTEM: Send DM to assignee if different from creator
    // This ensures the assignee is notified about the new task
    if (assigneeUser.email && assigneeUser.email !== (activity.from?.email)) {
      console.log("📤 Sending DM to assignee:", assigneeUser.email);
      
      // Prepare notification data for the DM
      const dmCardData = {
        taskId: taskId,
        title: newTask.title,
        description: newTask.description,
        priority: newTask.priority,
        status: newTask.status,
        dueDate: newTask.dueDate,
        fromDate: newTask.fromDate,
        assigneeName: assigneeUser.name || assigneeUser.email,
        assignedByName: teamsUserName || 'Teams User'
      };

      try {
        const dmSuccess = await sendTeamsDirectMessage(assigneeUser.email, dmCardData);
        if (dmSuccess) {
          console.log("✅ DM sent successfully to assignee");
        } else {
          console.log("⚠️ Failed to send DM to assignee, but task was created");
        }
      } catch (dmError) {
        console.error("❌ Error sending DM to assignee:", dmError);
        // Don't fail the task creation if DM fails - task is still valid
      }
    } else {
      console.log("📝 Skipping DM (assignee is same as creator or no email available)");
    }

    // CONFIRMATION: Send confirmation card back to the conversation
    console.log("📤 Sending confirmation card...");
    const confirmationCard = getTaskConfirmationCard({
      taskId: taskId,
      title: newTask.title,
      description: newTask.description,
      priority: newTask.priority,
      status: newTask.status,
      dueDate: newTask.dueDate,
      fromDate: newTask.fromDate,
      assigneeEmail: assigneeUser.name || assigneeUser.email // Show friendly name
    });

    await sendAdaptiveCard(serviceUrl, conversationId, confirmationCard, teamsTenantId);

    console.log("🎉 Task creation process completed successfully!");
    return res.status(200).json({ 
      message: "Task created successfully", 
      taskId: taskId 
    });

  } catch (error) {
    // ERROR HANDLING: Comprehensive error logging and user feedback
    console.error("❌ Error processing task creation from card:", error);
    console.error("Stack trace:", error.stack);
    return res.status(500).json({ 
      message: "Failed to create task", 
      error: error.message 
    });
  }
}

/**
 * Main API handler for Teams messages and activities
 * 
 * This is the primary entry point for all Teams bot interactions.
 * It handles multiple types of activities:
 * 
 * 1. Bot Installation (conversationUpdate)
 *    - Creates tenant records
 *    - Stores installation context
 *    - Links Teams channels to workspaces
 * 
 * 2. Message Processing (message)
 *    - Natural language task creation with AI
 *    - Command processing (create task, help)
 *    - Adaptive Card submissions
 *    - DM blocking with helpful guidance
 * 
 * 3. Development Bypass
 *    - Avoids BotFrameworkAdapter authorization issues
 *    - Direct message handling for development
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @returns {Promise} Response with appropriate status and data
 */
export default async function handler(req, res) {
  // METHOD VALIDATION: Only accept POST requests from Teams
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method Not Allowed" });
  }

  const activity = req.body; // Teams activity payload

  // BOT INSTALLATION HANDLING
  // This occurs when the bot is first added to a team or channel
  if (
    activity.type === "conversationUpdate" &&
    activity.membersAdded &&
    activity.membersAdded.some(member => member.id === activity.recipient.id)
  ) {
    // Extract installation context
    const teamsTenantId = activity.channelData?.tenant?.id;
    const teamId = activity.channelData?.team?.id;
    const serviceUrl = activity.serviceUrl;
    const conversationType = activity.conversation?.conversationType;

    // Create conversation reference for future messaging
    const conversationReference = {
      serviceUrl: activity.serviceUrl,
      conversation: activity.conversation,
      bot: activity.recipient,
      channelId: activity.channelId,
    };

    try {
      await connectDB();

      // TENANT MANAGEMENT: Find or create tenant for this Teams installation
      let tenant = await Tenant.findOne({ 
        $or: [
          { slug: `teams-${teamsTenantId}` }, // Legacy format
          { teamsTenantId: teamsTenantId }     // Direct reference
        ]
      });
      
      if (!tenant) {
        // TODO: Enhance for production with proper user linking
        // 1. Extract user info from installation context
        // 2. Link to existing tenant based on user email/ID
        // 3. For now, create tenant but log for manual review
        
        const tenantName = activity.channelData?.team?.name || `Teams Tenant ${teamsTenantId}`;
        const tenantSlug = `teams-${teamsTenantId}`;

        tenant = new Tenant({
          name: tenantName,
          slug: tenantSlug,
          teamsTenantId: teamsTenantId // Store for future reference
        });
        await tenant.save();
      }

      // INSTALLATION TRACKING: Record this specific installation
      const existingInstallation = await TeamsInstallation.findOne({
        tenantId: tenant._id,
        teamsTenantId: teamsTenantId,
        teamId: teamId
      });

      if (existingInstallation) {
        // Update existing installation with fresh context
        existingInstallation.serviceUrl = serviceUrl;
        existingInstallation.conversationReference = conversationReference;
        existingInstallation.installedAt = new Date();
        await existingInstallation.save();
      } else {
        // Create new installation record
        const teamsInstallation = new TeamsInstallation({
          tenantId: tenant._id,
          teamsTenantId: teamsTenantId,
          teamId: teamId || null,
          conversationType: conversationType,
          serviceUrl: serviceUrl,
          conversationReference: conversationReference
        });

        await teamsInstallation.save();
      }

    } catch (error) {
      console.error("Error saving Teams installation:", error);
      return res.status(500).json({ 
        message: "Failed to save Teams installation", 
        error: error.message 
      });
    }
  }

  // MESSAGE PROCESSING: Handle all user interactions and commands
  // This is the core functionality for task creation and bot responses
  if (activity.type === "message" && (!activity.text || !activity.text.includes("Welcome"))) {
    try {
      await connectDB();

      // Extract Teams context for message processing
      const teamsTenantId = activity.channelData?.tenant?.id;
      const teamsTeamId = activity.channelData?.team?.id;
      const teamsChannelId = activity.channel?.id;
      const teamsUserId = activity.from?.id;
      const teamsUserName = activity.from?.name;
      const serviceUrl = activity.serviceUrl;
      const conversationId = activity.conversation?.id;

      console.log("🔍 Message context:");
      console.log("  - conversation type:", activity.conversation?.conversationType || activity.conversation?.type);
      console.log("  - conversationId:", conversationId);

      // SECURITY & UX: Block task creation from DMs
      // Tasks require channel context for proper workspace association
      if (activity.conversation?.conversationType === 'personal' || 
          activity.conversation?.type === 'personal' ||
          !activity.conversation?.id?.includes('@thread.tacv2')) {
        console.log("📝 Message received from DM - sending helpful message");
        
        // Create helpful guide card for DM users
        const helpCard = {
          type: "AdaptiveCard",
          version: "1.5",
          body: [
            {
              type: "TextBlock",
              text: "💡 Task Creation Guide",
              size: "large",
              weight: "bolder",
              color: "accent"
            },
            {
              type: "TextBlock",
              text: "Task creation works best from a channel. Head to any channel where I'm added and try again there!",
              wrap: true,
              color: "default"
            },
            {
              type: "TextBlock",
              text: "Please use me in a channel connected to your workspace.",
              wrap: true,
              color: "default",
              spacing: "medium"
            }
          ]
        };

        await sendAdaptiveCard(serviceUrl, conversationId, helpCard, teamsTenantId);
        return res.status(200).json({ message: "Guide message sent" });
      }

      // ADAPTIVE CARD SUBMISSIONS: Handle form submissions with priority
      // These take precedence over text processing
      if (activity.value && activity.value.type === "taskCreation") {
        console.log("📝 Processing Adaptive Card submission:", activity.value);
        
        if (activity.value.action === "cancel") {
          console.log("❌ Task creation cancelled by user");
          return res.status(200).json({ message: "Task creation cancelled" });
        }

        // Process the task creation from submitted form data
        return await processTaskCreationFromCard(activity, res);
      }

      // TEXT COMMANDS: Handle explicit bot commands
      // Only process if text content exists
      if (activity.text) {
        const text = activity.text.toLowerCase().trim();
        
        // COMMAND: "create task" / "new task" / "add task"
        if (text === "create task" || text === "new task" || text === "add task") {
          // Show task creation form with user dropdown
          const tenant = await Tenant.findOne({ 
            $or: [
              { slug: `teams-${teamsTenantId}` },
              { teamsTenantId: teamsTenantId }
            ]
          });

          if (tenant) {
            // Get available users for the assignee dropdown
            const availableUsers = await getTenantUsers(tenant._id);
            console.log("👥 Available users for dropdown:", availableUsers.length);
            
            const taskCard = getTaskCreationCard(tenant._id.toString(), teamsUserId, availableUsers);
            await sendAdaptiveCard(serviceUrl, conversationId, taskCard, teamsTenantId);
          }
          
          return res.status(200).json({ message: "Task creation form sent" });
        }

        // COMMAND: "help" - Show help information
        if (text === "help") {
          const helpCard = getHelpCard();
          await sendAdaptiveCard(serviceUrl, conversationId, helpCard, teamsTenantId);
          return res.status(200).json({ message: "Help card sent" });
        }
      }

      // NATURAL LANGUAGE PROCESSING: AI-powered task creation
      // This handles free-form text messages that aren't explicit commands
      if (!teamsTenantId || !teamsUserId) {
        console.log("Missing required Teams context for task creation");
        return res.status(200).json({ message: "Activity received" });
      }

      // TENANT VALIDATION: Ensure we have a valid tenant for this Teams installation
      const tenant = await Tenant.findOne({ 
        $or: [
          { slug: `teams-${teamsTenantId}` },
          { teamsTenantId: teamsTenantId }
        ]
      });

      if (!tenant) {
        console.log(`No tenant found for Teams tenant ${teamsTenantId}`);
        return res.status(200).json({ message: "Activity received" });
      }

      // AI TASK EXTRACTION: Use Groq AI to parse natural language
      console.log("🤖 Sending message to Groq for task extraction...");
      const extractedTaskData = await extractTaskFromText(activity.text);
      console.log("📋 Extracted task data:", extractedTaskData);

      // If AI doesn't detect a task creation request, send help
      if (!extractedTaskData) {
        console.log("❓ Not a task creation request, sending help card");
        const helpCard = getHelpCard();
        await sendAdaptiveCard(serviceUrl, conversationId, helpCard, teamsTenantId);
        console.log("📤 Help card sent");
        return res.status(200).json({ message: "Help card sent" });
      }

      // Get available users for the assignee dropdown
      const availableUsers = await getTenantUsers(tenant._id);
      console.log("👥 Available users for dropdown:", availableUsers.length);

      // Send prefilled task creation card for user confirmation
      // This allows users to review and edit AI-extracted information
      const prefilledCard = getPrefilledTaskCreationCard(
        extractedTaskData, 
        tenant._id.toString(), 
        teamsUserId, 
        availableUsers
      );
      
      await sendAdaptiveCard(serviceUrl, conversationId, prefilledCard, teamsTenantId);
      console.log("📤 Prefilled task creation card sent for user confirmation");
      
      return res.status(200).json({ message: "Task extraction card sent" });

    } catch (error) {
      // ERROR HANDLING: Log errors but don't fail the webhook
      // Teams expects a 200 response even if processing fails
      console.error("Error processing Teams message for task creation:", error);
      // Don't return error to Teams to avoid webhook failures
    }
  }

  // DEFAULT RESPONSE: Acknowledge receipt for all other activity types
  // This ensures Teams webhook always receives a successful response
  return res.status(200).json({ message: "Activity received" });
}
