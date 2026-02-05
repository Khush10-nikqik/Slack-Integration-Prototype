import { connectDB } from "../../../lib/db";
import Tenant from "../../../lib/models/tenant";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      message: "Method not allowed"
    });
  }

  try {
    await connectDB();

    const { name } = req.body;

    if (!name || name.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Tenant name is required"
      });
    }

    const slug = name
      .toLowerCase()
      .trim()
      .replace(/\s+/g, "-");

    // Ensure company name/slug is unique at application level
    const existingTenant = await Tenant.findOne({ slug });
    if (existingTenant) {
      return res.status(409).json({
        success: false,
        message: "A company with this name already exists"
      });
    }

    const tenant = await Tenant.create({
      name: name.trim(),
      slug
    });

    return res.status(201).json({
      success: true,
      tenant: {
        id: tenant._id,
        name: tenant.name
      }
    });

  } catch (error) {
    console.error("Create Tenant Error:", error);

    // Handle duplicate company/slug (unique index violation)
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A company with this name already exists"
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}
