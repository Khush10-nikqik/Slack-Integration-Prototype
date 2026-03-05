/**
 * Teams API Endpoint - Get User's Teams
 * 
 * This API endpoint retrieves the list of Teams that the authenticated user
 * has joined. It uses Microsoft Graph API to fetch team information.
 * 
 * Usage:
 * GET /api/teams/teams?tenantId={tenantId}
 * 
 * Returns:
 * Array of team objects with id, displayName, and other team properties
 * 
 * Required permissions:
 * - Team.ReadBasic.All (Graph API scope)
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
import axios from "axios";
import { connectDB } from "../../../lib/db";
import TeamsInstallation from "../../../lib/models/teams-installation";
import { getValidTeamsToken } from "../../../lib/teams-token-refresh";

export default async function handler(req, res) {
  // PARAMETER VALIDATION: Ensure tenant ID is provided
  const { tenantId } = req.query;

  if (!tenantId) {
    return res.status(400).json({ error: "tenantId required" });
  }

  // DATABASE CONNECTION: Connect to MongoDB
  await connectDB();

  // INSTALLATION LOOKUP: Find Teams installation for token access
  // STRATEGY 1: Try to find installation by internal tenant ID
  let install = await TeamsInstallation.findOne({
    tenantId: tenantId,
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
    // TOKEN MANAGEMENT: Get valid access token for Graph API
    const validToken = await getValidTeamsToken(install);
    
    // GRAPH API CALL: Fetch user's joined Teams
    const teamsRes = await axios.get(
      "https://graph.microsoft.com/v1.0/me/joinedTeams",
      {
        headers: {
          Authorization: `Bearer ${validToken}`,
        },
      }
    );

    // SUCCESS: Return the list of teams
    res.json(teamsRes.data.value);
    
  } catch (error) {
    // ERROR HANDLING: Provide specific error messages for common issues
    if (error.response?.status === 403) {
      console.error("Teams API 403 - Insufficient permissions:", error.response?.data);
      return res.status(403).json({ 
        error: "Insufficient permissions. Please ensure the Teams app has the required scopes: Team.ReadBasic.All" 
      });
    }
    
    console.error("Teams API error:", error.response?.data || error.message);
    res.status(500).json({ error: "Failed to fetch Teams data" });
  }
}
