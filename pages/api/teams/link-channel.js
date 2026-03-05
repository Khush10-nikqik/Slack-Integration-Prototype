/**
 * Teams Channel Link API Endpoint
 * 
 * This API endpoint creates a link between an application workspace and a
 * Microsoft Teams channel. This enables:
 * 
 * - Routing task notifications to specific Teams channels
 * - Mapping Teams conversations to workspaces
 * - Supporting multiple Teams channels per workspace
 * - Enabling proactive messaging to linked channels
 * 
 * The link requires the Teams bot to be installed in the specific channel
 * before linking can be established.
 * 
 * Usage:
 * POST /api/teams/link-channel
 * 
 * Request Body:
 * {
 *   tenantId: string,
 *   workspaceId: string,
 *   teamsTeamId: string,
 *   teamsChannelId: string,
 *   teamName: string (optional),
 *   channelName: string (optional)
 * }
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
import { connectDB } from "../../../lib/db";
import WorkspaceTeamsLink from "../../../lib/models/workspace-teams-link";
import TeamsInstallation from "../../../lib/models/teams-installation";
import { requireAuth } from "../../../lib/auth-middleware";
import mongoose from "mongoose";

async function handler(req, res) {
  // METHOD VALIDATION: Only allow POST requests
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method not allowed" });
  }

  // REQUEST BODY EXTRACTION: Get linking parameters
  const {
    tenantId,        // Application tenant identifier
    workspaceId,      // Application workspace identifier
    teamsTeamId,      // Microsoft Teams team identifier
    teamsChannelId,   // Microsoft Teams channel identifier
    teamName,         // Human-readable team name
    channelName       // Human-readable channel name
  } = req.body;

  // DEBUG LOGGING: Log linking attempt for troubleshooting
  console.log('🔗 Linking Teams channel:', {
    tenantId,
    workspaceId,
    teamsTeamId,
    teamsChannelId,
    teamName,
    channelName
  });

  // INPUT VALIDATION: Ensure required fields are present
  if (!tenantId || !workspaceId || !teamsTeamId || !teamsChannelId) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  // SECURITY VALIDATION: Ensure tenant matches authenticated user's tenant
  if (tenantId !== req.tenantId) {
    return res.status(403).json({ 
      message: "Tenant mismatch", 
      requestTenantId: tenantId, 
      authTenantId: req.tenantId 
    });
  }

  // DATABASE CONNECTION: Connect to MongoDB
  await connectDB();

  // TEAMS INSTALLATION LOOKUP: Find bot installation for the specific channel
  // This ensures the bot is actually installed in the channel being linked
  const { ObjectId } = mongoose.Types;
  const install = await TeamsInstallation.findOne({ 
    tenantId: new ObjectId(tenantId),
    'conversationReference.conversation.id': teamsChannelId,  // Match exact channel
    conversationType: "channel"
  });

  // INSTALLATION VALIDATION: Ensure bot is installed in the target channel
  if (!install) {
    console.error('❌ Teams installation not found for specific channel:', {
      tenantId,
      teamsChannelId,
      conversationType: 'channel'
    });
    return res.status(400).json({ 
      message: "Teams bot not installed in this specific channel. Please install the Teams bot in the channel you want to link.",
      suggestion: "Add the Teams bot to channel '" + channelName + "' and try again."
    });
  }

  // SUCCESS LOGGING: Log found installation for debugging
  console.log('✅ Found Teams installation:', {
    teamsTenantId: install.teamsTenantId,
    teamId: install.teamId,
    conversationId: install.conversationReference?.conversation?.id
  });

  // WORKSPACE-TEAMS LINK: Create or update the link between workspace and channel
  // Uses upsert to allow updating existing links and creating new ones
  await WorkspaceTeamsLink.findOneAndUpdate(
    { 
      workspaceId: new ObjectId(workspaceId), 
      teamsChannelId  // Unique constraint: one link per workspace + channel
    },
    {
      tenantId: new ObjectId(tenantId),              // Application tenant
      workspaceId: new ObjectId(workspaceId),        // Application workspace
      teamsTenantId: install.teamsTenantId,          // Teams tenant
      teamsTeamId,                                   // Teams team
      teamsChannelId,                                // Teams channel
      teamName,                                      // Human-readable names
      channelName,
      conversationReference: install.conversationReference, // Bot Framework context
      linkedAt: new Date()                          // Link timestamp
    },
    { upsert: true }  // Create if doesn't exist, update if it does
  );

  // SUCCESS RESPONSE: Return success confirmation
  res.json({ success: true });
}

// AUTHENTICATION MIDDLEWARE: Require authenticated user
export default requireAuth(handler);
