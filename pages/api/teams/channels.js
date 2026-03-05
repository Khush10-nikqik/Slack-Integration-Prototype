/**
 * Teams API Endpoint - Get Team Channels
 * 
 * This API endpoint retrieves the list of channels within a specific Team.
 * It uses Microsoft Graph API to fetch channel information for workspace
 * linking and channel selection purposes.
 * 
 * Usage:
 * GET /api/teams/channels?tenantId={tenantId}&teamId={teamId}
 * 
 * Returns:
 * Array of channel objects with id, displayName, and other channel properties
 * 
 * Required permissions:
 * - Channel.ReadBasic.All (Graph API scope)
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
import axios from "axios";
import { connectDB } from "../../../lib/db";
import TeamsInstallation from "../../../lib/models/teams-installation";
import { getValidTeamsToken } from "../../../lib/teams-token-refresh";

export default async function handler(req, res) {
  // PARAMETER VALIDATION: Ensure both tenant ID and team ID are provided
  const { tenantId, teamId } = req.query;

  if (!tenantId || !teamId) {
    return res.status(400).json({ error: "tenantId and teamId required" });
  }

  // DATABASE CONNECTION: Connect to MongoDB
  await connectDB();

  // INSTALLATION LOOKUP: Find Teams installation for token access
  // STRATEGY 1: Try to find installation by internal tenant ID and conversation type
  let install = await TeamsInstallation.findOne({
    tenantId: tenantId,
    conversationType: "channel",
  });

  // STRATEGY 2: Fallback to any Teams installation if specific one not found
  if (!install) {
    install = await TeamsInstallation.findOne({
      conversationType: "channel"
    }).sort({ installedAt: -1 });
  }

  // VALIDATION: Ensure we have a valid installation with access token
  if (!install?.accessToken) {
    return res.status(400).json({ error: "Teams not connected" });
  }

  try {
    // TOKEN MANAGEMENT: Get valid access token (refreshes if expired)
    const validToken = await getValidTeamsToken(install);
    
    // GRAPH API CALL: Fetch channels for the specified team
    const channelsRes = await axios.get(
      `https://graph.microsoft.com/v1.0/teams/${teamId}/channels`,
      {
        headers: {
          Authorization: `Bearer ${validToken}`,
        },
      }
    );

    // SUCCESS: Return the list of channels
    res.json(channelsRes.data.value);
    
  } catch (error) {
    // ERROR LOGGING: Log detailed error information for debugging
    console.error("Error fetching Teams channels:", error.response?.data || error.message);
    
    // SPECIFIC ERROR HANDLING: Provide detailed error messages for common issues
    if (error.response?.status === 401) {
      return res.status(401).json({ 
        error: "Token refresh failed - please reconnect Teams",
        details: error.response?.data 
      });
    }
    
    if (error.response?.status === 403) {
      return res.status(403).json({ 
        error: "Insufficient permissions - check Graph API permissions",
        details: error.response?.data 
      });
    }
    
    if (error.response?.status === 404) {
      return res.status(404).json({ 
        error: "Team not found or bot not installed",
        details: error.response?.data 
      });
    }
    
    // GENERIC ERROR HANDLING: Catch-all for other errors
    return res.status(500).json({ 
      error: "Failed to fetch Teams channels",
      details: error.message 
    });
  }
}
