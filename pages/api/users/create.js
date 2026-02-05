import { connectDB } from "../../../lib/db";
import Tenant from "../../../lib/models/tenant";
import Workspace from "../../../lib/models/workspace";
import User from "../../../lib/models/user";
import bcrypt from "bcryptjs";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed"
    });
  }

  try {
    await connectDB();

    const { tenantId, workspaceId, name, email, password, description } = req.body;

    // Validation
    if (!tenantId) {
      return res.status(400).json({
        success: false,
        message: "tenantId is required"
      });
    }

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "User name, email, and password are required"
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long"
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

    // Note: Workspace validation removed since user can be created without workspace initially

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user with workspaceId if provided
    const user = await User.create({
      tenantId,
      workspaceId: workspaceId || null,
      name: name.trim(),
      email: email.trim(),
      password: hashedPassword,
      description: description?.trim()
    });

    return res.status(201).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        tenantId: user.tenantId,
        workspaceId: user.workspaceId
      }
    });

  } catch (error) {
    console.error("Create User Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "User with this email already exists in this tenant"
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}
