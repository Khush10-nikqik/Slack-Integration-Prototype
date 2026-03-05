/**
 * Teams Channel Unlink API Endpoint
 * 
 * This API endpoint removes the link between an application workspace and
 * a Microsoft Teams channel. This stops:
 * 
 * - Task notifications from being sent to the unlinked channel
 * - Proactive messaging to the channel
 * - Task creation from the channel
 * 
 * After unlinking, the workspace will no longer receive Teams notifications
 * through this specific channel, but other linked channels remain unaffected.
 * 
 * Usage:
 * DELETE /api/teams/unlink-channel?tenantId={tenantId}&workspaceId={workspaceId}
 * 
 * Note: This removes ALL Teams links for the specified workspace.
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
import { connectDB } from "../../../lib/db";
import WorkspaceTeamsLink from "../../../lib/models/workspace-teams-link";
import { requireAuth } from "../../../lib/auth-middleware";
import mongoose from "mongoose";

async function handler(req, res) {
  // METHOD VALIDATION: Only allow DELETE requests
  if (req.method !== "DELETE") {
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
    // WORKSPACE-TEAMS UNLINK: Remove all Teams links for the workspace
    // This removes any Teams channel links associated with this workspace
    const result = await WorkspaceTeamsLink.deleteOne({
      tenantId: new mongoose.Types.ObjectId(tenantId),
      workspaceId: new mongoose.Types.ObjectId(workspaceId)
    });

    // RESULT VALIDATION: Check if any links were actually removed
    if (result.deletedCount === 0) {
      return res.status(404).json({ message: "No linked channel found" });
    }

    // SUCCESS RESPONSE: Return success confirmation
    res.json({ success: true, message: "Teams channel unlinked successfully" });
    
  } catch (error) {
    // ERROR HANDLING: Log and return error information
    console.error("Error unlinking Teams channel:", error);
    res.status(500).json({ message: "Internal server error" });
  }
}

// AUTHENTICATION MIDDLEWARE: Require authenticated user
export default requireAuth(handler);
