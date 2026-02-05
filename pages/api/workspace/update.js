import { connectDB } from '../../../lib/db.js';
import Workspace from '../../../lib/models/workspace.js';
import '../../../lib/models/tenant.js'; // Import to register the schema

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    return res.status(405).json({ 
      success: false, 
      message: 'Method not allowed' 
    });
  }

  const { workspaceId, timezone } = req.body;

  if (!workspaceId) {
    return res.status(400).json({ 
      success: false, 
      message: 'Workspace ID is required' 
    });
  }

  try {
    await connectDB();

    const workspace = await Workspace.findByIdAndUpdate(
      workspaceId,
      { 'slack.timezone': timezone },
      { new: true, runValidators: true }
    );

    if (!workspace) {
      return res.status(404).json({ 
        success: false, 
        message: 'Workspace not found' 
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Workspace timezone updated successfully',
      timezone: workspace.slack.timezone
    });

  } catch (error) {
    console.error('Error updating workspace timezone:', error);
    return res.status(500).json({ 
      success: false, 
      message: 'Failed to update workspace timezone',
      error: error.message 
    });
  }
}
