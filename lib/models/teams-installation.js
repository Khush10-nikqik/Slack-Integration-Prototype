/**
 * Teams Installation Model
 * 
 * This model stores information about Teams bot installations across different
 * tenants and teams. It tracks:
 * 
 * - Which tenant the installation belongs to
 * - Teams-specific identifiers (tenant, team, conversation)
 * - Bot authentication tokens for Graph API access
 * - Conversation references for proactive messaging
 * - Installation timestamps and metadata
 * 
 * This enables the bot to:
 * - Send proactive messages to channels
 * - Use Microsoft Graph API for user lookups
 * - Maintain context across multiple installations
 * - Handle multi-tenant scenarios
 */

import mongoose from "mongoose";

// SCHEMA DEFINITION: Teams installation data structure
const TeamsInstallationSchema = new mongoose.Schema({
  // TENANT REFERENCE: Link to our application's tenant model
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Tenant",
    required: true,
    index: true
  },
  // TEAMS TENANT ID: Microsoft Teams tenant identifier
  teamsTenantId: {
    type: String,
    required: true,
    index: true
  },
  // TEAM ID: Specific Teams team where bot is installed
  teamId: {
    type: String,
    required: false
  },
  // CONVERSATION TYPE: Type of conversation (channel, personal, etc.)
  conversationType: {
    type: String,
    required: false
  },
  // SERVICE URL: Teams service endpoint for API calls
  serviceUrl: {
    type: String,
    required: true
  },
  // CONVERSATION REFERENCE: Bot Framework conversation context
  // Used for proactive messaging to specific conversations
  conversationReference: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  // INSTALLATION TIMESTAMP: When the bot was installed
  installedAt: {
    type: Date,
    default: Date.now
  },
  // GRAPH API ACCESS TOKEN: OAuth token for Microsoft Graph API
  accessToken: {
    type: String,
    required: false
  },
  // GRAPH API REFRESH TOKEN: Token for refreshing access token
  refreshToken: {
    type: String,
    required: false
  },
  // GRAPH CONNECTION TIMESTAMP: When Graph API was last connected
  graphConnectedAt: {
    type: Date,
    required: false
  }
});

// COMPOUND INDEX: Ensure unique installation per tenant + team combination
// Prevents duplicate installations and enables efficient lookups
TeamsInstallationSchema.index({ tenantId: 1, teamsTenantId: 1, teamId: 1 }, { unique: true });

// MODEL EXPORT: Create or retrieve existing model
export default mongoose.models.TeamsInstallation ||
  mongoose.model("TeamsInstallation", TeamsInstallationSchema);
