import mongoose from "mongoose";

const UserSchema = new mongoose.Schema({
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Tenant",
    required: true
  },
  workspaceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Workspace",
    required: false,
    default: null
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  slackUserId: {
    type: String,
    trim: true
  },
  slackWorkspaceId: {
    type: String,
    trim: true,
    index: true
  },

  slackEmail: {
    type: String,
    trim: true
  },
  teamsUserId: {
    type: String,
    trim: true
  },
  teamsTenantId: {
    type: String,
    trim: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Optional but good practice:
// prevent duplicate emails within same tenant
UserSchema.index({ tenantId: 1, email: 1 }, { unique: true });

export default mongoose.models.User ||
  mongoose.model("User", UserSchema);
