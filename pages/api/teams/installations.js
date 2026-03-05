/**
 * Teams Installation Status API Endpoint
 * 
 * This API endpoint retrieves information about Teams bot installations for a
 * specific tenant. This enables:
 * 
 * - Checking if Teams bot is installed and connected
 * - Displaying installation status in the UI
 * - Providing context for Teams integration features
 * - Troubleshooting connection issues
 * 
 * The endpoint uses a fallback strategy to find installations even when
 * the tenant mapping is not properly established.
 * 
 * Usage:
 * GET /api/teams/installations?tenantId={tenantId}
 * 
 * Response:
 * {
 *   success: true,
 *   installation: {
 *     id: string,
 *     teamsTenantId: string,
 *     teamId: string,
 *     conversationType: string,
 *     serviceUrl: string,
 *     installedAt: Date,
 *     accessToken: string | null, // Masked for security
 *     graphConnectedAt: Date | null,
 *     tenantInfo: {
 *       id: string,
 *       name: string,
 *       slug: string
 *     } | null
 *   }
 * }
 * 
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
import { connectDB } from "../../../lib/db";
import TeamsInstallation from "../../../lib/models/teams-installation";
import Tenant from "../../../lib/models/tenant";

export default async function handler(req, res) {
  // METHOD VALIDATION: Only allow GET requests
  if (req.method !== "GET") {
    return res.status(405).json({ message: "Method Not Allowed" });
  }

  // QUERY PARAMETERS: Extract tenant identifier
  const { tenantId } = req.query;

  // INPUT VALIDATION: Ensure tenant ID is provided
  if (!tenantId) {
    return res.status(400).json({ message: "tenantId required" });
  }

  try {
    // DATABASE CONNECTION: Connect to MongoDB
    await connectDB();

    // INSTALLATION LOOKUP STRATEGY 1: Try to find by internal tenant ID
    // This is the preferred approach when tenant mapping is established
    let installation = await TeamsInstallation.findOne({ 
      tenantId: tenantId
    });

    // INSTALLATION LOOKUP STRATEGY 2: Fallback to any Teams installation
    // This handles cases where Teams bot created its own tenant or mapping is broken
    if (!installation) {
      installation = await TeamsInstallation.findOne({ 
        conversationType: "channel"
      }).sort({ installedAt: -1 }); // Get the most recent installation
    }

    // INSTALLATION VALIDATION: Check if any installation was found
    if (!installation) {
      return res.status(404).json({ 
        success: false,
        message: "Teams installation not found" 
      });
    }

    // TENANT CONTEXT: Get tenant information for additional context
    const tenant = await Tenant.findById(installation.tenantId);

    // RESPONSE FORMATTING: Return structured installation information
    // Note: Access token is masked for security purposes
    res.status(200).json({ 
      success: true,
      installation: {
        id: installation._id,                    // Installation record ID
        teamsTenantId: installation.teamsTenantId, // Teams tenant identifier
        teamId: installation.teamId,               // Teams team identifier
        conversationType: installation.conversationType, // Type of conversation
        serviceUrl: installation.serviceUrl,       // Teams service endpoint
        installedAt: installation.installedAt,     // When bot was installed
        accessToken: installation.accessToken ? "***" : null, // Masked token
        graphConnectedAt: installation.graphConnectedAt, // Graph API connection time
        tenantInfo: tenant ? {                    // Application tenant context
          id: tenant._id,
          name: tenant.name,
          slug: tenant.slug
        } : null
      }
    });

  } catch (error) {
    // ERROR HANDLING: Log and return error information
    console.error("Error fetching Teams installation:", error);
    res.status(500).json({ 
      success: false,
      message: "Failed to fetch Teams installation",
      error: error.message 
    });
  }
}
