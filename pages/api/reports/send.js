import { connectDB } from "../../../lib/db.js";
import Workspace from "../../../lib/models/workspace.js";
import NotificationService from "../../../lib/notification-service.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ 
      success: false, 
      message: "Method not allowed" 
    });
  }

  const { workspaceId, tenantId, frequency, customDateRange } = req.body;

  if (!workspaceId || !tenantId) {
    return res.status(400).json({ 
      success: false, 
      message: "Workspace ID and Tenant ID are required" 
    });
  }

  try {
    await connectDB();

    // Verify workspace belongs to tenant
    const workspace = await Workspace.findOne({
      _id: workspaceId,
      tenantId
    });

    if (!workspace) {
      return res.status(404).json({ 
        success: false, 
        message: "Workspace not found" 
      });
    }

    // Check if Slack is connected and notifications are configured
    if (!workspace.slack?.isConnected) {
      return res.status(400).json({
        success: false,
        message: "Slack must be connected to send reports"
      });
    }

    if (!workspace.slack?.notifications?.managerEmail) {
      return res.status(400).json({
        success: false,
        message: "Manager email must be configured to send reports"
      });
    }

    // Validate frequency
    const validFrequencies = ['daily', 'weekly', 'monthly'];
    const reportFrequency = frequency || 'daily';
    
    if (!validFrequencies.includes(reportFrequency)) {
      return res.status(400).json({
        success: false,
        message: "Invalid frequency. Must be: daily, weekly, or monthly"
      });
    }

    // Validate custom date range if provided
    if (customDateRange) {
      if (!customDateRange.startDate || !customDateRange.endDate) {
        return res.status(400).json({
          success: false,
          message: "Both startDate and endDate are required for custom date range"
        });
      }

      const startDate = new Date(customDateRange.startDate);
      const endDate = new Date(customDateRange.endDate);

      if (startDate >= endDate) {
        return res.status(400).json({
          success: false,
          message: "Start date must be before end date"
        });
      }

      // Check if date range is too large (limit to 1 year)
      const maxRange = 365 * 24 * 60 * 60 * 1000; // 1 year in milliseconds
      if (endDate - startDate > maxRange) {
        return res.status(400).json({
          success: false,
          message: "Date range cannot exceed 1 year"
        });
      }
    }

    // Send the report
    const result = await NotificationService.sendTaskSummary(
      workspaceId,
      reportFrequency,
      customDateRange
    );

    if (result.success) {
      return res.status(200).json({
        success: true,
        message: `Manual ${reportFrequency} report sent successfully`,
        data: result.data
      });
    } else {
      return res.status(500).json({
        success: false,
        message: result.message || "Failed to send manual report"
      });
    }

  } catch (error) {
    console.error("Error sending manual report:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}
