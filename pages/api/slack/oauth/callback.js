import { connectDB } from "../../../../lib/db";
import Workspace from "../../../../lib/models/workspace";
import axios from "axios";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }
  await connectDB(); 

  try {
    const { code, state, error } = req.query;

    if (error) {
      return res.redirect('/workspaces?error=slack_access_denied');
    }

    if (!code || !state) {
      return res.redirect('/workspaces?error=invalid_oauth');
    }

    // Exchange code for access token
    const tokenResponse = await axios.post(
      "https://slack.com/api/oauth.v2.access",
      null,
      {
        params: {
          client_id: process.env.SLACK_CLIENT_ID,
          client_secret: process.env.SLACK_CLIENT_SECRET,
          code: code
        }
      }
    );

    if (!tokenResponse.data.ok) {
      console.error("Slack OAuth error:", tokenResponse.data);
      return res.redirect('/workspaces?error=oauth_failed');
    }

    const { 
      access_token,
      team: { id: slackWorkspaceId, name: slackWorkspaceName },
      bot_user_id
    } = tokenResponse.data;

    // Update workspace with Slack integration
    const workspace = await Workspace.findByIdAndUpdate(
      state, // state contains workspaceId
      {
        name: slackWorkspaceName, // Update with actual workspace name
        slack: {
          isConnected: true,
          botToken: access_token,
          slackWorkspaceId,
          slackWorkspaceName,
          bot_user_id
        }
      },
      { new: true }
    );

    if (!workspace) {
      return res.redirect('/workspaces?error=workspace_not_found');
    }

    return res.redirect('/workspaces?success=slack_connected');

  } catch (error) {
    console.error("OAuth callback error:", error);
    return res.redirect('/workspaces?error=oauth_error');
  }
}
