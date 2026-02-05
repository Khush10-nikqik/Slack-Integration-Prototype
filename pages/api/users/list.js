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

    const { tenantId, workspaceId } = req.body;

    if (!tenantId || !workspaceId) {
      return res.status(400).json({
        success: false,
        message: "tenantId and workspaceId are required"
      });
    }

    const tenantExists = await Tenant.findById(tenantId);
    if (!tenantExists) {
      return res.status(404).json({
        success: false,
        message: "Tenant not found"
      });
    }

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

    const users = await User.find({ tenantId, workspaceId }).sort({
      name: 1
    });

    return res.status(200).json({
      success: true,
      users: users.map((u) => ({
        id: u._id,
        name: u.name,
        email: u.email
      }))
    });
  } catch (error) {
    console.error("List Users Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}


