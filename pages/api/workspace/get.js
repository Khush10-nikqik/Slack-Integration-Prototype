import { connectDB } from '../../../lib/db.js';
import Workspace from '../../../lib/models/workspace.js';
import '../../../lib/models/tenant.js'; // Import to register the schema

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ 
      success: false, 
      message: 'Method not allowed' 
    });
  }

  try {
    const { id } = req.query;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Workspace ID is required'
      });
    }

    await connectDB();
    
    const workspace = await Workspace.findById(id).populate('tenantId');
    
    if (!workspace) {
      return res.status(404).json({
        success: false,
        message: 'Workspace not found'
      });
    }

    return res.status(200).json({
      success: true,
      workspace: {
        id: workspace._id,
        name: workspace.name,
        description: workspace.description,
        tenantId: workspace.tenantId,
        slack: workspace.slack,
        timezone: workspace.timezone,
        createdAt: workspace.createdAt
      }
    });

  } catch (error) {
    console.error('Error fetching workspace:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch workspace',
      error: error.message
    });
  }
}
