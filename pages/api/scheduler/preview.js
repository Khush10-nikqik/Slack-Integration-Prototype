import { connectDB } from "../../../lib/db.js";
import Workspace from "../../../lib/models/workspace.js";
import SchedulerService from "../../../lib/scheduler-service.js";

// Common timezones for dropdown
const COMMON_TIMEZONES = [
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
  { value: "America/New_York", label: "Eastern Time (ET)" },
  { value: "America/Chicago", label: "Central Time (CT)" },
  { value: "America/Denver", label: "Mountain Time (MT)" },
  { value: "America/Los_Angeles", label: "Pacific Time (PT)" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Paris", label: "Paris (CET/CEST)" },
  { value: "Europe/Berlin", label: "Berlin (CET/CEST)" },
  { value: "Asia/Tokyo", label: "Tokyo (JST)" },
  { value: "Asia/Shanghai", label: "Shanghai (CST)" },
  { value: "Asia/Kolkata", label: "India (IST)" },
  { value: "Australia/Sydney", label: "Sydney (AEST/AEDT)" },
  { value: "Asia/Dubai", label: "Dubai (GST)" },
  { value: "America/Sao_Paulo", label: "São Paulo (BRT)" }
];

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ 
      success: false, 
      message: "Method not allowed" 
    });
  }

  const { workspaceId, tenantId, frequency, timezone, time, day, dayOfMonth } = req.query;

  try {
    await connectDB();

    // If workspaceId and tenantId are provided, get actual workspace schedule
    if (workspaceId && tenantId) {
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

      const jobStatus = SchedulerService.getWorkspaceJobStatus(workspaceId);
      const previews = {};

      // Calculate next runs for each enabled frequency
      ['daily', 'weekly', 'monthly'].forEach(freq => {
        if (workspace.slack?.notifications?.frequency?.[freq]?.enabled) {
          const settings = workspace.slack.notifications.frequency[freq];
          previews[freq] = calculateNextRun(freq, settings, workspace.timezone);
        }
      });

      return res.status(200).json({
        success: true,
        workspaceId,
        timezone: workspace.timezone,
        jobStatus,
        previews,
        currentSettings: workspace.slack?.notifications || {}
      });
    }

    // If preview parameters are provided, calculate preview for hypothetical schedule
    if (frequency && time) {
      const settings = { time };
      
      if (frequency === 'weekly' && day) {
        settings.day = day;
      } else if (frequency === 'monthly' && dayOfMonth) {
        settings.day = parseInt(dayOfMonth);
      }

      const nextRun = calculateNextRun(frequency, settings, timezone || 'UTC');
      
      return res.status(200).json({
        success: true,
        preview: {
          frequency,
          settings,
          timezone: timezone || 'UTC',
          nextRun
        }
      });
    }

    // Return available timezones
    return res.status(200).json({
      success: true,
      timezones: COMMON_TIMEZONES
    });

  } catch (error) {
    console.error("Error in scheduler preview:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error"
    });
  }
}

function calculateNextRun(frequency, settings, timezone = 'UTC') {
  try {
    const now = new Date();
    const [hours, minutes] = settings.time.split(':').map(Number);
    
    if (isNaN(hours) || isNaN(minutes)) {
      return { error: "Invalid time format" };
    }

    let nextRun = new Date(now);
    
    // Convert to target timezone for calculation
    const timeZoneOffset = getTimezoneOffset(timezone);
    nextRun.setMinutes(nextRun.getMinutes() + timeZoneOffset);
    
    switch (frequency) {
      case 'daily':
        // Set the time for today
        nextRun.setHours(hours, minutes, 0, 0);
        
        // If time has passed, schedule for tomorrow
        if (nextRun <= now) {
          nextRun.setDate(nextRun.getDate() + 1);
        }
        break;
        
      case 'weekly':
        const dayMap = {
          'sunday': 0,
          'monday': 1,
          'tuesday': 2,
          'wednesday': 3,
          'thursday': 4,
          'friday': 5,
          'saturday': 6
        };
        
        const targetDay = dayMap[settings.day.toLowerCase()];
        if (targetDay === undefined) {
          return { error: "Invalid day" };
        }
        
        // Set the time for the target day
        nextRun.setHours(hours, minutes, 0, 0);
        
        // Find the next occurrence of the target day
        const currentDay = nextRun.getDay();
        let daysUntilTarget = (targetDay - currentDay + 7) % 7;
        
        // If today is the target day but time has passed, schedule for next week
        if (daysUntilTarget === 0 && nextRun <= now) {
          daysUntilTarget = 7;
        }
        
        nextRun.setDate(nextRun.getDate() + daysUntilTarget);
        break;
        
      case 'monthly':
        const targetDayOfMonth = parseInt(settings.day);
        if (isNaN(targetDayOfMonth) || targetDayOfMonth < 1 || targetDayOfMonth > 31) {
          return { error: "Invalid day of month" };
        }
        
        // Set the time for the target day
        nextRun.setHours(hours, minutes, 0, 0);
        nextRun.setDate(targetDayOfMonth);
        
        // If the date has passed, schedule for next month
        if (nextRun <= now) {
          nextRun.setMonth(nextRun.getMonth() + 1);
          // Handle cases where the day doesn't exist in the next month
          const lastDayOfMonth = new Date(nextRun.getFullYear(), nextRun.getMonth() + 1, 0).getDate();
          if (targetDayOfMonth > lastDayOfMonth) {
            nextRun.setDate(lastDayOfMonth);
          }
        }
        break;
        
      default:
        return { error: "Invalid frequency" };
    }
    
    // Convert back to UTC for display
    nextRun.setMinutes(nextRun.getMinutes() - timeZoneOffset);
    
    return {
      nextRun: nextRun.toISOString(),
      nextRunLocal: nextRun.toLocaleString('en-US', {
        timeZone: timezone,
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
      nextRunUTC: nextRun.toUTCString()
    };
    
  } catch (error) {
    console.error("Error calculating next run:", error);
    return { error: "Failed to calculate next run time" };
  }
}

function getTimezoneOffset(timezone) {
  // This is a simplified version. In production, you might want to use
  // a library like 'moment-timezone' or 'date-fns-tz' for accurate timezone handling
  try {
    const now = new Date();
    const utcTime = new Date(now.getTime() + now.getTimezoneOffset() * 60000);
    const localTime = new Date(utcTime.toLocaleString('en-US', { timeZone: timezone }));
    const offset = (localTime - utcTime) / (1000 * 60);
    return offset;
  } catch (error) {
    console.error("Error getting timezone offset:", error);
    return 0; // Default to UTC
  }
}
