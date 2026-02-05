import { connectDB } from "../../../lib/db";
import Tenant from "../../../lib/models/tenant";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  try {
    await connectDB();

    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Company name is required" });
    }

    const slug = name.toLowerCase().trim().replace(/\s+/g, "-");
    const tenant = await Tenant.findOne({ slug });

    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: "No company found with this name"
      });
    }

    return res.status(200).json({
      success: true,
      tenant: {
        id: tenant._id,
        name: tenant.name
      }
    });
  } catch (err) {
    console.error("Tenant Signin Error:", err);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
}