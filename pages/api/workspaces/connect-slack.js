import { connectDB } from "../../../../lib/db";
import Workspace from "../../../../lib/models/workspace";
import axios from "axios";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed"
    });
  }

  try {
    await connectDB();

    const { workspaceId, botToken, slackWorkspaceId, slackWorkspaceName } = req.body;

    // Validation
    if (!workspaceId || !botToken || !slackWorkspaceId) {
      return res.status(400).json({
        success: false,
        message: "workspaceId, botToken, and slackWorkspaceId are required"
      });
    }

    // Verify the bot token by calling Slack API
    try {
      const authResponse = await axios.get(
        "https://slack.com/api/auth.test",
        {
          headers: {
            Authorization: `Bearer ${botToken}`,
            "Content-Type": "application/json"
          }
        }
      );

      if (!authResponse.data.ok) {
        return res.status(400).json({
          success: false,
          message: "Invalid Slack bot token",
          error: authResponse.data.error
        });
      }

      // Verify the workspace ID matches
      if (authResponse.data.team_id !== slackWorkspaceId) {
        return res.status(400).json({
          success: false,
          message: "Slack workspace ID does not match bot token"
        });
      }

    } catch (error) {
      return res.status(400).json({
        success: false,
        message: "Failed to verify Slack bot token",
        error: error.message
      });
    }

    // Update workspace with Slack integration
    const workspace = await Workspace.findByIdAndUpdate(
      workspaceId,
      {
        slack: {
          isConnected: true,
          botToken,
          slackWorkspaceId,
          slackWorkspaceName: slackWorkspaceName || authResponse.data.team
        }
      },
      { new: true }
    );

    if (!workspace) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Slack integration connected successfully",
      workspace: {
        id: workspace._id,
        name: workspace.name,
        slack: {
          isConnected: workspace.slack.isConnected,
          slackWorkspaceId: workspace.slack.slackWorkspaceId,
          slackWorkspaceName: workspace.slack.slackWorkspaceName
        }
      }
    });

  } catch (error) {
    console.error("Connect Slack Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}
