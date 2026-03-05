/**
 * Teams Connect API Endpoint
 * 
 * This API endpoint initiates the OAuth connection process for Microsoft Teams.
 * It generates the authorization URL that users will be redirected to for
 * granting permissions to the Teams bot.
 * 
 * The process:
 * 1. Validates that Teams bot is installed
 * 2. Generates OAuth authorization URL with required scopes
 * 3. Returns URL for frontend to redirect user to Microsoft
 * 4. User authorizes and is redirected back to callback endpoint
 * 
 * Required OAuth Scopes:
 * - offline_access: For refresh tokens
 * - User.Read: For user information
 * - Team.ReadBasic.All: For team access
 * - Channel.ReadBasic.All: For channel access
 * - ChannelMessage.Send: For sending messages
 * - User.ReadBasic.All: For user lookups
 * 
 * Usage:
 * GET /api/teams/connect?tenantId={teamsTenantId}
 * 
 * Response:
 * {
 *   authUrl: string // URL to redirect user to for OAuth authorization
 * }
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
import { connectDB } from "../../../lib/db";
import TeamsInstallation from "../../../lib/models/teams-installation";

export default async function handler(req, res) {
  try {
    // DATABASE CONNECTION: Connect to MongoDB
    await connectDB();

    // PARAMETER EXTRACTION: Get Teams tenant ID from query
    // TODO: Replace with authenticated user's tenant ID in production
    const tenantId = req.query.tenantId;

    // INPUT VALIDATION: Ensure tenant ID is provided
    if (!tenantId) {
      return res.status(400).json({ message: "tenantId required" });
    }

    // INSTALLATION VALIDATION: Check if Teams bot is installed
    // Uses teamsTenantId to find the specific Teams installation
    const installation = await TeamsInstallation.findOne({ 
      teamsTenantId: tenantId, 
      conversationType: "channel" 
    });

    // DEBUG LOGGING: Log installation lookup for troubleshooting
    console.log("Looking for Teams installation with teamsTenantId:", tenantId);
    console.log("Found installation:", installation);

    // INSTALLATION CHECK: Ensure bot is installed before allowing OAuth
    if (!installation) {
      return res.status(400).json({
        message: "Teams bot not installed. Please install in Teams first."
      });
    }

    // OAUTH URL GENERATION: Build Microsoft OAuth authorization URL
    const params = new URLSearchParams({
      client_id: process.env.AZURE_CLIENT_ID,           // Azure app registration ID
      response_type: "code",                            // OAuth flow type
      redirect_uri: process.env.TEAMS_REDIRECT_URI,      // Callback URL
      response_mode: "query",                           // Response format
      // REQUIRED SCOPES: Permissions needed for Teams integration
      scope: "offline_access User.Read Team.ReadBasic.All Channel.ReadBasic.All ChannelMessage.Send User.ReadBasic.All",
      state: tenantId                                   // Maintain tenant context
    });

    // AUTHORIZATION URL: Construct complete URL for Microsoft OAuth
    const authUrl =
      `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params}`;

    // SUCCESS RESPONSE: Return authorization URL for frontend redirect
    return res.status(200).json({ authUrl });

  } catch (err) {
    // ERROR HANDLING: Log and return error information
    console.error(err);
    res.status(500).json({ message: "Connect failed" });
  }
}
