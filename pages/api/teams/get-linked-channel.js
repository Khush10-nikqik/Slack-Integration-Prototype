/**
 * Get Linked Teams Channel API Endpoint
 * 
 * This API endpoint retrieves the Teams channel information that is linked
 * to a specific application workspace. This enables:
 * 
 * - Displaying current Teams integration status in the UI
 * - Showing which Teams channel receives notifications
 * - Providing context for unlinking operations
 * - Validating workspace-Teams connections
 * 
 * Returns null if no Teams channel is linked to the workspace.
 * 
 * Usage:
 * GET /api/teams/get-linked-channel?tenantId={tenantId}&workspaceId={workspaceId}
 * 
 * Response:
 * {
 *   success: true,
 *   linkedChannel: {
 *     teamsTeamId: string,
 *     teamsChannelId: string,
 *     teamName: string,
 *     channelName: string,
 *     linkedAt: Date
 *   } | null
 * }
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
import { connectDB } from "../../../lib/db";
import WorkspaceTeamsLink from "../../../lib/models/workspace-teams-link";
import { requireAuth } from "../../../lib/auth-middleware";
import mongoose from "mongoose";

async function handler(req, res) {
  // METHOD VALIDATION: Only allow GET requests
  if (req.method !== "GET") {
    return res.status(405).json({ message: "Method not allowed" });
  }

  // QUERY PARAMETERS: Extract tenant and workspace identifiers
  const { tenantId, workspaceId } = req.query;

  // INPUT VALIDATION: Ensure required parameters are present
  if (!tenantId || !workspaceId) {
    return res.status(400).json({ message: "Missing required parameters" });
  }

  // SECURITY VALIDATION: Ensure tenant matches authenticated user's tenant
  if (tenantId !== req.tenantId) {
    return res.status(403).json({ message: "Tenant mismatch" });
  }

  // DATABASE CONNECTION: Connect to MongoDB
  await connectDB();

  try {
    // WORKSPACE-TEAMS LINK LOOKUP: Find linked Teams channel for workspace
    const linkedChannel = await WorkspaceTeamsLink.findOne({
      tenantId: new mongoose.Types.ObjectId(tenantId),
      workspaceId: new mongoose.Types.ObjectId(workspaceId)
    });

    // RESPONSE FORMATTING: Return structured response with channel information
    // Returns null if no channel is linked, allowing UI to handle appropriately
    res.json({
      success: true,
      linkedChannel: linkedChannel ? {
        teamsTeamId: linkedChannel.teamsTeamId,      // Teams team identifier
        teamsChannelId: linkedChannel.teamsChannelId, // Teams channel identifier
        teamName: linkedChannel.teamName,             // Human-readable team name
        channelName: linkedChannel.channelName,       // Human-readable channel name
        linkedAt: linkedChannel.linkedAt              // When the link was created
      } : null
    });
    
  } catch (error) {
    // ERROR HANDLING: Log and return error information
    console.error("Error fetching linked Teams channel:", error);
    res.status(500).json({ message: "Internal server error" });
  }
}

// AUTHENTICATION MIDDLEWARE: Require authenticated user
export default requireAuth(handler);
