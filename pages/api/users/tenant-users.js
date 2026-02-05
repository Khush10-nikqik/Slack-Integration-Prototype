import { connectDB } from "../../../lib/db";
import Tenant from "../../../lib/models/tenant";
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

    // Verify tenant exists
    const tenantExists = await Tenant.findById(tenantId);
    if (!tenantExists) {
      return res.status(404).json({
        success: false,
        message: "Tenant not found"
      });
    }

    // Get all users from the tenant who are NOT in the current workspace
    const availableUsers = await User.find({ 
      tenantId,
      workspaceId: { $ne: workspaceId }
    }).select('_id name email').sort({ name: 1 });

    return res.status(200).json({
      success: true,
      users: availableUsers.map(user => ({
        id: user._id,
        name: user.name,
        email: user.email
      }))
    });

  } catch (error) {
    console.error("Get Tenant Users Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}
