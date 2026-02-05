import { connectDB } from "../../../lib/db";
import Workspace from "../../../lib/models/workspace";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed"
    });
  }

  try {
    await connectDB();

    const { workspaceId } = req.body;

    if (!workspaceId) {
      return res.status(400).json({
        success: false,
        message: "workspaceId is required"
      });
    }

    // Disconnect Slack integration
    const workspace = await Workspace.findByIdAndUpdate(
      workspaceId,
      {
        slack: {
          isConnected: false,
          botToken: "",
          slackWorkspaceId: "",
          slackWorkspaceName: ""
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
      message: "Slack integration disconnected successfully"
    });

  } catch (error) {
    console.error("Disconnect Slack Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}
