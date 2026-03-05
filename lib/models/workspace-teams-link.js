/**
 * Workspace Teams Link Model
 * 
 * This model establishes the connection between application workspaces and
 * Microsoft Teams channels. It enables:
 * 
 * - Mapping tasks created in Teams to specific workspaces
 * - Routing notifications to the correct Teams channels
 * - Maintaining context across workspace-Teams integrations
 * - Supporting multiple Teams channels per workspace
 * 
 * This linking is essential for:
 * - Task organization and management
 * - Targeted notifications and updates
 * - Multi-channel support within workspaces
 */

import mongoose from "mongoose";

// SCHEMA DEFINITION: Workspace to Teams channel mapping
const WorkspaceTeamsLinkSchema = new mongoose.Schema({
  // TENANT REFERENCE: Organization/tenant this link belongs to
  tenantId: { type: mongoose.Schema.Types.ObjectId, required: true },
  // WORKSPACE REFERENCE: Application workspace identifier
  workspaceId: { type: mongoose.Schema.Types.ObjectId, required: true },

  // TEAMS TENANT ID: Microsoft Teams tenant identifier
  teamsTenantId: { type: String, required: true },
  // TEAMS TEAM ID: Specific Teams team identifier
  teamsTeamId: { type: String, required: true },
  // TEAMS CHANNEL ID: Specific Teams channel identifier
  teamsChannelId: { type: String, required: true },

  // TEAMS METADATA: Human-readable names for reference
  teamName: String,        // Teams team display name
  channelName: String,     // Teams channel display name

  // CONVERSATION REFERENCE: Bot Framework conversation context
  // Used for proactive messaging to this specific channel
  conversationReference: Object,

  // LINK TIMESTAMP: When this workspace-Teams connection was established
  linkedAt: { type: Date, default: Date.now }
});

// MODEL EXPORT: Create or retrieve existing model
export default mongoose.models.WorkspaceTeamsLink ||
  mongoose.model("WorkspaceTeamsLink", WorkspaceTeamsLinkSchema);
