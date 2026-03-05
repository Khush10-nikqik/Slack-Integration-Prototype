/**
 * Manual Report Sending API Endpoint
 * 
 * This endpoint allows administrators to manually trigger task summary reports
 * to be sent via configured notification channels (Slack, email, etc.).
 * 
 * Features:
 * - Manual report generation with configurable frequency
 * - Custom date range support
 * - Workspace and tenant validation
 * - Integration with notification service
 * - Comprehensive input validation
 * 
 * Security:
 * - Workspace ownership verification
 * - Tenant isolation
 * - Configuration validation
 * - Date range limits to prevent abuse
 */

import { connectDB } from "../../../lib/db.js";
import Workspace from "../../../lib/models/workspace.js";
import NotificationService from "../../../lib/notification-service.js";

/**
 * Main handler for manual report sending
 * 
 * This function processes requests to manually send task summary reports.
 * It validates the request, checks workspace configuration, and triggers
 * the notification service to generate and send the report.
 * 
 * @param {Object} req - Express request object
 * @param {Object} req.body - Request body with report parameters
 * @param {string} req.body.workspaceId - Target workspace ID
 * @param {string} req.body.tenantId - Tenant ID for multi-tenancy
 * @param {string} [req.body.frequency='daily'] - Report frequency (daily, weekly, monthly)
 * @param {Object} [req.body.customDateRange] - Custom date range object
 * @param {string} req.body.customDateRange.startDate - Start date (ISO string)
 * @param {string} req.body.customDateRange.endDate - End date (ISO string)
 * @param {Object} res - Express response object
 * @returns {Promise<void>} Sends JSON response with result status
 */
export default async function handler(req, res) {
  // Validate HTTP method - only POST requests are allowed
  if (req.method !== "POST") {
    return res.status(405).json({ 
      success: false, 
      message: "Method not allowed" 
    });
  }

  // Extract and validate required parameters
  const { workspaceId, tenantId, frequency, customDateRange } = req.body;

  // Validate required parameters
  if (!workspaceId || !tenantId) {
    return res.status(400).json({ 
      success: false, 
      message: "Workspace ID and Tenant ID are required" 
    });
  }

  try {
    // Establish database connection
    await connectDB();

    // Verify workspace exists and belongs to the specified tenant
    // This ensures proper tenant isolation and authorization
    const workspace = await Workspace.findOne({
      _id: workspaceId,
      tenantId
    });

    // Validate workspace exists
    if (!workspace) {
      return res.status(404).json({ 
        success: false, 
        message: "Workspace not found" 
      });
    }

    // Check if Slack integration is enabled for this workspace
    // Reports require Slack to be connected and configured
    if (!workspace.slack?.isConnected) {
      return res.status(400).json({
        success: false,
        message: "Slack must be connected to send reports"
      });
    }

    // Verify manager email is configured for report notifications
    // This ensures reports have a destination recipient
    if (!workspace.slack?.notifications?.managerEmail) {
      return res.status(400).json({
        success: false,
        message: "Manager email must be configured to send reports"
      });
    }

    // Validate and normalize report frequency
    const validFrequencies = ['daily', 'weekly', 'monthly'];
    const reportFrequency = frequency || 'daily';
    
    if (!validFrequencies.includes(reportFrequency)) {
      return res.status(400).json({
        success: false,
        message: "Invalid frequency. Must be: daily, weekly, or monthly"
      });
    }

    // Validate custom date range if provided
    // This allows users to generate reports for specific time periods
    if (customDateRange) {
      // Ensure both start and end dates are provided
      if (!customDateRange.startDate || !customDateRange.endDate) {
        return res.status(400).json({
          success: false,
          message: "Both startDate and endDate are required for custom date range"
        });
      }

      // Parse and validate date objects
      const startDate = new Date(customDateRange.startDate);
      const endDate = new Date(customDateRange.endDate);

      // Ensure logical date ordering
      if (startDate >= endDate) {
        return res.status(400).json({
          success: false,
          message: "Start date must be before end date"
        });
      }

      // Prevent excessively large date ranges to protect server resources
      // Limit to 1 year maximum range
      const maxRange = 365 * 24 * 60 * 60 * 1000; // 1 year in milliseconds
      if (endDate - startDate > maxRange) {
        return res.status(400).json({
          success: false,
          message: "Date range cannot exceed 1 year"
        });
      }
    }

    // Trigger the notification service to generate and send the report
    // This handles the actual report generation and delivery
    const result = await NotificationService.sendTaskSummary(
      workspaceId,
      reportFrequency,
      customDateRange
    );

    // Handle successful report generation
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: `Manual ${reportFrequency} report sent successfully`,
        data: result.data
      });
    } else {
      // Handle report generation failures
      return res.status(500).json({
        success: false,
        message: result.message || "Failed to send manual report"
      });
    }

  } catch (error) {
    // Log unexpected errors for debugging
    console.error("Error sending manual report:", error);
    
    // Return generic error response to avoid exposing internal details
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}
