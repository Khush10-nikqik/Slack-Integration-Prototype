/**
 * Slack OAuth Callback Handler
 * 
 * This API endpoint handles OAuth callback from Slack after user authorization.
 * It exchanges the authorization code for access tokens and updates the
 * workspace with Slack integration details.
 * 
 * OAuth Flow:
 * 1. User authorizes Slack app in the UI
 * 2. Slack redirects to this endpoint with authorization code
 * 3. Exchange code for access token using Slack API
 * 4. Update workspace record with Slack integration details
 * 5. Redirect user back to application with success/error status
 * 
 * Usage:
 * GET /api/slack/oauth/callback?code={auth_code}&state={workspace_id}&error={error}
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
import { connectDB } from "../../../../lib/db";
import Workspace from "../../../../lib/models/workspace";
import axios from "axios";

export default async function handler(req, res) {
  // METHOD VALIDATION: Only allow GET requests for OAuth callback
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  // DATABASE CONNECTION: Connect to MongoDB
  await connectDB(); 

  try {
    // OAUTH PARAMETERS: Extract callback parameters from query string
    const { code, state, error } = req.query;

    // ERROR HANDLING: Handle OAuth denial or errors
    if (error) {
      return res.redirect('/workspaces?error=slack_access_denied');
    }

    // PARAMETER VALIDATION: Ensure required OAuth parameters are present
    if (!code || !state) {
      return res.redirect('/workspaces?error=invalid_oauth');
    }

    // TOKEN EXCHANGE: Exchange authorization code for access token
    // Makes POST request to Slack's OAuth endpoint
    const tokenResponse = await axios.post(
      "https://slack.com/api/oauth.v2.access",
      null,                                    // No request body needed
      {
        params: {
          client_id: process.env.SLACK_CLIENT_ID,      // Slack app client ID
          client_secret: process.env.SLACK_CLIENT_SECRET, // Slack app client secret
          code: code                                   // Authorization code from Slack
        }
      }
    );

    // TOKEN VALIDATION: Check if token exchange was successful
    if (!tokenResponse.data.ok) {
      console.error("Slack OAuth error:", tokenResponse.data);
      return res.redirect('/workspaces?error=oauth_failed');
    }

    // RESPONSE EXTRACTION: Get access token and workspace information
    const { 
      access_token,                                   // Bot access token for API calls
      team: { id: slackWorkspaceId, name: slackWorkspaceName }, // Slack workspace details
      bot_user_id                                   // Bot user ID in Slack
    } = tokenResponse.data;

    // WORKSPACE UPDATE: Update workspace with Slack integration details
    // The state parameter contains the workspace ID from the original request
    const workspace = await Workspace.findByIdAndUpdate(
      state, // state contains workspaceId
      {
        name: slackWorkspaceName, // Update with actual workspace name from Slack
        slack: {
          isConnected: true,           // Mark Slack as connected
          botToken: access_token,        // Store bot token for API calls
          slackWorkspaceId,             // Store Slack workspace ID
          slackWorkspaceName,           // Store Slack workspace name
          bot_user_id                   // Store bot user ID
        }
      },
      { new: true } // Return the updated document
    );

    // WORKSPACE VALIDATION: Ensure workspace was found and updated
    if (!workspace) {
      return res.redirect('/workspaces?error=workspace_not_found');
    }

    // SUCCESS REDIRECT: Send user back to application with success indicator
    return res.redirect('/workspaces?success=slack_connected');

  } catch (error) {
    // ERROR HANDLING: Log OAuth callback errors and redirect with error status
    console.error("OAuth callback error:", error);
    return res.redirect('/workspaces?error=oauth_error');
  }
}
