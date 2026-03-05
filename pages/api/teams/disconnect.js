/**
 * Teams Disconnect API Endpoint
 * 
 * This API endpoint disconnects Teams integration by removing
 * OAuth tokens from Teams installation records. This:
 * 
 * - Revokes Graph API access by removing tokens
 * - Keeps installation record for potential reconnection
 * - Stops all Teams API operations requiring authentication
 * - Does not remove the Teams installation itself
 * 
 * The disconnection is reversible - users can reconnect through
 * the OAuth flow without reinstalling the Teams bot.
 * 
 * Usage:
 * POST /api/teams/disconnect
 * 
 * Request Body:
 * {
 *   workspaceId: string
 * }
 * 
 * Response:
 * {
 *   success: true,
 *   message: "Teams disconnected successfully"
 * }
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
import { connectDB } from "../../../lib/db";
import TeamsInstallation from "../../../lib/models/teams-installation";

export default async function handler(req, res) {
  // METHOD VALIDATION: Only allow POST requests
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Method Not Allowed" });
  }

  // REQUEST BODY: Extract workspace identifier
  const { workspaceId } = req.body;

  // INPUT VALIDATION: Ensure workspace ID is provided
  if (!workspaceId) {
    return res.status(400).json({ message: "workspaceId required" });
  }

  try {
    // DATABASE CONNECTION: Connect to MongoDB
    await connectDB();

    // INSTALLATION LOOKUP STRATEGY 1: Try to find by internal tenant ID
    // This is the preferred approach when tenant mapping is established
    let installation = await TeamsInstallation.findOne({ 
      tenantId: workspaceId,
      conversationType: "channel"
    });

    // INSTALLATION LOOKUP STRATEGY 2: Fallback to any Teams installation
    // This handles cases where Teams bot created its own tenant or mapping is broken
    if (!installation) {
      installation = await TeamsInstallation.findOne({ 
        conversationType: "channel"
      }).sort({ installedAt: -1 }); // Get the most recent installation
    }

    // INSTALLATION VALIDATION: Check if any installation was found
    if (!installation) {
      return res.status(404).json({ 
        success: false,
        message: "Teams installation not found" 
      });
    }

    // TOKEN REMOVAL: Disconnect Graph API by removing tokens
    // This effectively revokes all Graph API access while preserving installation record
    await TeamsInstallation.updateOne(
      { _id: installation._id },
      {
        $unset: {
          accessToken: "",      // Remove access token
          refreshToken: "",      // Remove refresh token
          graphConnectedAt: ""   // Remove Graph connection timestamp
        }
      }
    );

    // SUCCESS RESPONSE: Return disconnection confirmation
    res.status(200).json({ 
      success: true,
      message: "Teams disconnected successfully" 
    });

  } catch (error) {
    // ERROR HANDLING: Log and return error information
    console.error("Error disconnecting Teams:", error);
    res.status(500).json({ 
      success: false,
      message: "Failed to disconnect Teams",
      error: error.message 
    });
  }
}
