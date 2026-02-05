import mongoose from "mongoose";

const TenantSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  slug: {
    type: String,
    required: true,
    unique: true,   // 👈 THIS ENFORCES UNIQUENESS
    lowercase: true,
    trim: true
  },
  slack: {
    isConnected: {
      type: Boolean,
      default: false
    },
    botToken: {
      type: String
    },
    workspaceId: {
      type: String
    }
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

TenantSchema.index({ slug: 1 }, { unique: true });

export default mongoose.models.Tenant ||
  mongoose.model("Tenant", TenantSchema);
