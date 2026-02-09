import mongoose from "mongoose";
import { encrypt } from "../encryption.js";

const WorkspaceSchema = new mongoose.Schema({
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Tenant",
    required: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  
  // Slack integration at workspace level
  slack: {
    isConnected: {
      type: Boolean,
      default: false
    },
    botToken: {
      type: String
    },
    slackWorkspaceId: {
      type: String
    },
    slackWorkspaceName: {
      type: String
    },
    botUserId: {
      type: String
    },
    // Task summary notifications
    notifications: {
      enabled: {
        type: Boolean,
        default: false
      },
      managerEmail: {
        type: String
      },
      frequency: {
        daily: {
          enabled: {
            type: Boolean,
            default: false
          },
          time: {
            type: String,
            default: "09:00"
          }
        },
        weekly: {
          enabled: {
            type: Boolean,
            default: false
          },
          day: {
            type: String,
            default: "monday"
          },
          time: {
            type: String,
            default: "09:00"
          }
        },
        monthly: {
          enabled: {
            type: Boolean,
            default: false
          },
          day: {
            type: Number,
            default: 1
          },
          time: {
            type: String,
            default: "09:00"
          }
        }
      }
    },
    timezone: {
      type: String,
      default: "UTC"
    }
  },
  
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Optional but recommended: prevent duplicate workspace names per tenant
WorkspaceSchema.index({ tenantId: 1, name: 1 }, { unique: true });

// Pre-save hook to encrypt botToken
WorkspaceSchema.pre("save", function(next) {
  try {
    if (this.isModified("slack.botToken") && this.slack?.botToken) {
      // Only encrypt if it's not already encrypted (doesn't contain ':')
      if (typeof this.slack.botToken === 'string' && !this.slack.botToken.includes(':')) {
        this.slack.botToken = encrypt(this.slack.botToken);
      }
    }
    next();
  } catch (error) {
    console.error("Error in workspace pre-save hook:", error);
    // Continue without encryption if there's an error
    next();
  }
});

export default mongoose.models.Workspace ||
  mongoose.model("Workspace", WorkspaceSchema);
