import { connectDB } from "../../../lib/db";
import User from "../../../lib/models/user";
import Tenant from "../../../lib/models/tenant";
import Workspace from "../../../lib/models/workspace";
import bcrypt from "bcryptjs";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  try {
    await connectDB();

    const { email, password, tenantId } = req.body;
    
    if (!email || !email.trim()) {
      return res.status(400).json({ success: false, message: "Email is required" });
    }

    if (!password || !password.trim()) {
      return res.status(400).json({ success: false, message: "Password is required" });
    }

    if (!tenantId) {
      return res.status(400).json({ success: false, message: "Tenant ID is required" });
    }

    // Find user by email and tenantId
    const user = await User.findOne({ 
      email: email.trim().toLowerCase(), 
      tenantId 
    }).populate('workspaceId', 'name');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found in this workspace"
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid password"
      });
    }

    // Get tenant info
    const tenant = await Tenant.findById(tenantId);

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        workspaceId: user.workspaceId?._id || null,
        workspaceName: user.workspaceId?.name || null,
        tenantId: user.tenantId
      },
      tenant: {
        id: tenant._id,
        name: tenant.name
      }
    });

  } catch (err) {
    console.error("User Login Error:", err);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
}
