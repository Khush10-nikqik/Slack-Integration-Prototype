import { connectDB } from "../../../lib/db";
import Tenant from "../../../lib/models/tenant";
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

    const { tenantId } = req.body;

    if (!tenantId) {
      return res.status(400).json({
        success: false,
        message: "tenantId is required"
      });
    }

    // Ensure tenant exists
    const tenantExists = await Tenant.findById(tenantId);
    if (!tenantExists) {
      return res.status(404).json({
        success: false,
        message: "Tenant not found"
      });
    }

    const workspaces = await Workspace.find({ tenantId }).sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      workspaces: workspaces.map((w) => ({
        id: w._id,
        name: w.name,
        description: w.description ?? "",
        slack: {
          isConnected: w.slack?.isConnected || false,
          slackWorkspaceId: w.slack?.slackWorkspaceId || "",
          slackWorkspaceName: w.slack?.slackWorkspaceName || ""
        }
      }))
    });
  } catch (error) {
    console.error("List Workspaces Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}


