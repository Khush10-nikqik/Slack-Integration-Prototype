import { connectDB } from "../../../lib/db";
import User from "../../../lib/models/user";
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

    const { userId, workspaceId } = req.body;

    // Validation
    if (!userId || !workspaceId) {
      return res.status(400).json({
        success: false,
        message: "userId and workspaceId are required"
      });
    }

    // Check if workspace exists
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) {
      return res.status(404).json({
        success: false,
        message: "Workspace not found"
      });
    }

    // Update user with workspace assignment
    const user = await User.findByIdAndUpdate(
      userId,
      { workspaceId },
      { new: true }
    ).populate('workspaceId', 'name');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "User assigned to workspace successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        workspaceId: user.workspaceId._id,
        workspaceName: user.workspaceId.name
      }
    });

  } catch (error) {
    console.error("Assign Workspace Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}
