import { connectDB } from "../../../lib/db";
import Tenant from "../../../lib/models/tenant";
import Workspace from "../../../lib/models/workspace";
import User from "../../../lib/models/user";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed"
    });
  }

  try {
    await connectDB();

    const { tenantId, workspaceId, userIds } = req.body;

    if (!tenantId || !workspaceId || !userIds || !Array.isArray(userIds)) {
      return res.status(400).json({
        success: false,
        message: "tenantId, workspaceId, and userIds array are required"
      });
    }

    if (userIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one user must be selected"
      });
    }

    // Verify tenant exists
    const tenantExists = await Tenant.findById(tenantId);
    if (!tenantExists) {
      return res.status(404).json({
        success: false,
        message: "Tenant not found"
      });
    }

    // Verify workspace exists and belongs to tenant
    const workspaceExists = await Workspace.findOne({
      _id: workspaceId,
      tenantId
    });

    if (!workspaceExists) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found for this tenant"
      });
    }

    // Get users to add (must be from same tenant)
    const usersToAdd = await User.find({
      _id: { $in: userIds },
      tenantId: tenantId
    });

    if (usersToAdd.length !== userIds.length) {
      return res.status(400).json({
        success: false,
        message: "Some users not found or not from the same tenant"
      });
    }

    // Check if any users are already in this workspace
    const existingInWorkspace = await User.find({
      _id: { $in: userIds },
      workspaceId: workspaceId
    });

    if (existingInWorkspace.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Some users are already in this workspace"
      });
    }

    // Add users to workspace
    const result = await User.updateMany(
      {
        _id: { $in: userIds },
        tenantId: tenantId
      },
      {
        workspaceId: workspaceId
      }
    );

    return res.status(200).json({
      success: true,
      message: `Successfully added ${result.modifiedCount} users to workspace`,
      addedCount: result.modifiedCount
    });

  } catch (error) {
    console.error("Add Users to Workspace Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}
