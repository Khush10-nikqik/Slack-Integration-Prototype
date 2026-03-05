import Tenant from "../lib/models/tenant";

export async function authenticateRequest(req, res, next) {
  try {
    // Get tenant ID from session or headers
    const tenantId = req.headers['x-tenant-id'] || 
                    req.session?.tenantId || 
                    req.body?.tenantId || 
                    req.query?.tenantId;

    if (!tenantId) {
      return res.status(401).json({ message: "Authentication required" });
    }

    // Verify tenant exists
    const tenant = await Tenant.findById(tenantId);
    if (!tenant) {
      return res.status(401).json({ message: "Invalid tenant" });
    }

    // Add tenant to request for downstream use
    req.tenant = tenant;
    req.tenantId = tenantId;
    
    next();
  } catch (error) {
    console.error("Authentication error:", error);
    return res.status(500).json({ message: "Authentication failed" });
  }
}

export function requireAuth(handler) {
  return async (req, res) => {
    try {
      // Get tenant ID from various sources
      const tenantId = req.headers['x-tenant-id'] || 
                      req.session?.tenantId || 
                      req.body?.tenantId || 
                      req.query?.tenantId;

      if (!tenantId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      // Verify tenant exists
      const Tenant = (await import('../lib/models/tenant')).default;
      const tenant = await Tenant.findById(tenantId);
      if (!tenant) {
        return res.status(401).json({ message: "Invalid tenant" });
      }

      // Add tenant to request for downstream use
      req.tenant = tenant;
      req.tenantId = tenantId;
      
      return handler(req, res);
    } catch (error) {
      console.error("Authentication error:", error);
      return res.status(500).json({ message: "Authentication failed" });
    }
  };
}
