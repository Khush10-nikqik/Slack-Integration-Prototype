/**
 * Teams OAuth Callback Handler
 * 
 * This API endpoint handles the OAuth callback from Microsoft Teams after
 * user authorization. It exchanges the authorization code for access tokens
 * and stores them for future Graph API calls.
 * 
 * OAuth Flow:
 * 1. User installs the Teams app
 * 2. Microsoft redirects to this endpoint with authorization code
 * 3. Exchange code for access and refresh tokens
 * 4. Get tenant information from Graph API
 * 5. Store tokens in database for future use
 * 6. Redirect user back to application
 * 
 * Usage:
 * GET /api/teams/oauth/callback?code={authorization_code}
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
import axios from "axios";
import { connectDB } from "../../../../lib/db";
import TeamsInstallation from "../../../../lib/models/teams-installation";

export default async function handler(req, res) {
  // AUTHORIZATION CODE: Extract from query parameters
  const { code } = req.query;

  // VALIDATION: Ensure authorization code is present
  if (!code) {
    return res.status(400).json({ error: "Authorization code required" });
  }

  try {
    // TOKEN EXCHANGE: Exchange authorization code for access tokens
    // This makes a POST request to Microsoft's OAuth token endpoint
    const tokenRes = await axios.post(
      "https://login.microsoftonline.com/common/oauth2/v2.0/token",
      new URLSearchParams({
        client_id: process.env.AZURE_CLIENT_ID,      // Azure app registration ID
        client_secret: process.env.AZURE_CLIENT_SECRET, // Azure app registration secret
        grant_type: "authorization_code",            // OAuth grant type
        code,                                         // Authorization code from Teams
        redirect_uri: process.env.TEAMS_REDIRECT_URI, // Must match registration
      }),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );

    // TOKEN EXTRACTION: Get access and refresh tokens from response
    const accessToken = tokenRes.data.access_token;
    const refreshToken = tokenRes.data.refresh_token;

    // TENANT INFORMATION: Get organization details from Graph API
    // This retrieves the Teams tenant ID for proper installation tracking
    const me = await axios.get(
      "https://graph.microsoft.com/v1.0/organization",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    // TENANT ID EXTRACTION: Get the first organization's ID
    const teamsTenantId = me.data.value[0].id;

    // DATABASE CONNECTION: Connect to MongoDB for token storage
    await connectDB();

    // TOKEN STORAGE: Update Teams installation with new tokens
    // This stores the tokens for future Graph API calls and proactive messaging
    await TeamsInstallation.updateMany(
      { teamsTenantId },                              // Find installations for this tenant
      {
        $set: {
          accessToken,                               // Store access token for API calls
          refreshToken,                               // Store refresh token for token renewal
          graphConnectedAt: new Date(),             // Track when Graph API was connected
        },
      }
    );

    // SUCCESS REDIRECT: Send user back to application with success indicator
    res.redirect("/workspaces?teamsConnected=true");
    
  } catch (error) {
    // ERROR HANDLING: Log detailed error information for debugging
    console.error("OAuth callback error:", error.response?.data || error.message);
    // ERROR REDIRECT: Send user back to application with error indicator
    res.redirect("/workspaces?error=oauth_failed");
  }
}
