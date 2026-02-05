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

    const { tenantId, name, description, userId } = req.body;

    // Basic validation
    if (!tenantId) {
      return res.status(400).json({
        success: false,
        message: "tenantId is required"
      });
    }

    if (!name || name.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Workspace name is required"
      });
    }

    // Check tenant exists
    const tenantExists = await Tenant.findById(tenantId);
    if (!tenantExists) {
      return res.status(404).json({
        success: false,
        message: "Tenant not found"
      });
    }

    // Create workspace
    const workspace = await Workspace.create({
      tenantId,
      name: name.trim(),
      description: description?.trim()
    });

    // Auto-assign creator to workspace if userId is provided
    if (userId) {
      await User.findByIdAndUpdate(
        userId,
        { workspaceId: workspace._id },
        { new: true }
      );
    }

    return res.status(201).json({
      success: true,
      workspace: {
        id: workspace._id,
        name: workspace.name,
        tenantId: workspace.tenantId,
        creatorAssigned: !!userId
      }
    });

  } catch (error) {
    console.error("Create Workspace Error:", error);

    // Duplicate workspace name handling
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Workspace with this name already exists for the tenant"
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}
