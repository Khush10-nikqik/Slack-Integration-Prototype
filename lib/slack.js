/**
 * Slack API Integration Module
 * 
 * This module provides core functions for interacting with the Slack API.
 * It handles message sending, user information retrieval, direct messaging,
 * and message updates using Slack's bot tokens and response URLs.
 * 
 * Key Features:
 * - Send messages via response URLs (for slash command responses)
 * - Update existing messages in channels
 * - Retrieve user information
 * - Send direct messages to users
 * - Send messages using bot tokens
 * 
 * Security:
 * - All bot tokens are encrypted and decrypted before use
 * - Comprehensive error handling and logging
 */

import axios from "axios";
import { decrypt } from "./encryption.js";

/**
 * Sends a message to Slack using a response URL
 * 
 * Response URLs are provided by Slack for responding to slash commands
 * and interactive components. This function posts messages to those URLs.
 * 
 * @param {string} responseUrl - The response URL provided by Slack
 * @param {Object} message - The message payload to send
 * @returns {Promise<Object>} The response data from Slack
 * @throws {Error} If the message fails to send
 */
export async function sendSlackMessage(responseUrl, message) {
  console.log('🚀 Sending Slack message to response URL');
  
  try {
    const response = await axios.post(responseUrl, message, {
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('✅ Slack message sent successfully');
    return response.data;
  } catch (error) {
    console.error('❌ Failed to send Slack message:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Updates an existing message in a Slack channel
 * 
 * This function modifies a message that was previously sent using the
 * chat.postMessage method. It requires the channel ID and message timestamp (ts).
 * 
 * @param {string} botToken - The encrypted bot token for authentication
 * @param {string} channelId - The ID of the channel containing the message
 * @param {string} ts - The timestamp of the message to update
 * @param {Object} message - The updated message content
 * @returns {Promise<Object>} The response data from Slack
 * @throws {Error} If the message update fails
 */
export async function updateSlackMessage(botToken, channelId, ts, message) {
  console.log('🔄 Updating Slack message');
  
  const decryptedToken = decrypt(botToken);
  if (!decryptedToken) {
    console.error("❌ Failed to decrypt bot token");
    return;
  }
  
  try {
    const response = await axios.post(
      "https://slack.com/api/chat.update",
      {
        channel: channelId,
        ts: ts,
        ...message
      },
      {
        headers: {
          Authorization: `Bearer ${decryptedToken}`,
          "Content-Type": "application/json"
        }
      }
    );

    console.log('✅ Slack message updated successfully');
    return response.data;
  } catch (error) {
    console.error('❌ Failed to update Slack message:', error.response?.data || error.message);
    throw error;
  }
}

/**
 * Retrieves user information from Slack using a user ID
 * 
 * This function fetches detailed profile information for a Slack user,
 * including their name, email, profile picture, and other metadata.
 * 
 * @param {string} botToken - The encrypted bot token for authentication
 * @param {string} userId - The Slack user ID to look up
 * @returns {Promise<Object|null>} The user object if found, null otherwise
 */
export async function getSlackUserInfo(botToken, userId) {
  console.log('🔍 Getting Slack user info for:', userId);
  
  const decryptedToken = decrypt(botToken);
  if (!decryptedToken) {
    console.error("❌ Failed to decrypt bot token");
    return null;
  }
  
  try {
    const response = await axios.get(
      "https://slack.com/api/users.info",
      {
        params: { user: userId },
        headers: {
          Authorization: `Bearer ${decryptedToken}`,
          "Content-Type": "application/json"
        }
      }
    );

    console.log('📋 User info response:', response.data);

    if (!response.data.ok) {
      console.error("❌ Failed to get user info:", response.data);
      return null;
    }

    return response.data.user;
  } catch (error) {
    console.error("❌ Error getting user info:", error.response?.data || error.message);
    return null;
  }
}

/**
 * Sends a direct message to a Slack user via email lookup
 * 
 * This function performs a multi-step process:
 * 1. Looks up the user by email to get their Slack user ID
 * 2. Opens a DM channel with that user
 * 3. Sends the message to the DM channel
 * 
 * This is useful for sending notifications to specific users when you
 * only have their email address.
 * 
 * @param {string} botToken - The encrypted bot token for authentication
 * @param {string} userEmail - The email address of the target user
 * @param {string} message - The message content to send
 * @returns {Promise<void>} No return value, logs success/failure
 */
export async function sendSlackDM(botToken, userEmail, message) {
  console.log('� Starting Slack DM send process');
  console.log('�📧 Target email:', userEmail);
  console.log('🔑 Bot token provided:', !!botToken);
  
  // Decrypt the bot token if it's encrypted
  const decryptedToken = decrypt(botToken);
  if (!decryptedToken) {
    console.error("❌ Failed to decrypt bot token");
    return;
  }
  
  console.log('✅ Bot token decrypted successfully');
  console.log('🔑 Decrypted token length:', decryptedToken.length);
  
  try {
    // 0️⃣ Look up user by email to get Slack user ID
    console.log('🔍 Looking up user by email...');
    const lookupRes = await axios.get(
      `https://slack.com/api/users.lookupByEmail`,
      {
        params: { email: userEmail },
        headers: {
          Authorization: `Bearer ${decryptedToken}`,
          "Content-Type": "application/json"
        }
      }
    );

    console.log('📋 User lookup response:', lookupRes.data);

    if (!lookupRes.data.ok) {
      console.error("❌ User not found by email:", lookupRes.data);
      console.error("🔍 Error details:", lookupRes.data.error);
      return;
    }

    const slackUserId = lookupRes.data.user.id;
    console.log(`✅ User found: ${lookupRes.data.user.name} (${lookupRes.data.user.real_name}) - Slack ID: ${slackUserId}`);

    // 1️⃣ Open DM channel
    console.log('💬 Opening DM channel...');
    const openRes = await axios.post(
      "https://slack.com/api/conversations.open",
      {
        users: slackUserId
      },
      {
        headers: {
          Authorization: `Bearer ${decryptedToken}`,
          "Content-Type": "application/json"
        }
      }
    );

    console.log('📋 Open DM response:', openRes.data);

    if (!openRes.data.ok) {
      console.error("❌ Failed to open DM:", openRes.data);
      console.error("🔍 Error details:", openRes.data.error);
      return;
    }

    const channelId = openRes.data.channel.id;
    console.log(`✅ DM channel opened: ${channelId}`);

    // 2️⃣ Send message to DM channel
    console.log('📤 Sending message to DM channel...');
    const msgRes = await axios.post(
      "https://slack.com/api/chat.postMessage",
      {
        channel: channelId,
        text: message
      },
      {
        headers: {
          Authorization: `Bearer ${decryptedToken}`,
          "Content-Type": "application/json"
        }
      }
    );

    console.log('📋 Send message response:', msgRes.data);

    if (!msgRes.data.ok) {
      console.error("❌ Failed to send message:", msgRes.data);
      console.error("🔍 Error details:", msgRes.data.error);
    } else {
      console.log("✅ Slack DM sent successfully");
      console.log(`📊 Message timestamp: ${msgRes.data.ts}`);
    }

  } catch (error) {
    console.error(
      "❌ Slack Message Error:",
      error.response?.data || error.message
    );
    if (error.response?.data) {
      console.error("🔍 Full error response:", JSON.stringify(error.response.data, null, 2));
    }
  }
}

/**
 * Sends a message to a Slack channel using a bot token
 * 
 * This is a general-purpose message sending function that can post
 * messages to any channel where the bot has permissions. It supports
 * rich formatting using Slack's block kit and other message features.
 * 
 * @param {string} botToken - The encrypted bot token for authentication
 * @param {Object} messagePayload - The complete message payload including channel, text, blocks, etc.
 * @returns {Promise<Object>} The response data from Slack
 * @throws {Error} If the message fails to send
 */
export async function sendSlackMessageWithToken(botToken, messagePayload) {
  console.log('🚀 Sending Slack message with bot token');
  
  const decryptedToken = decrypt(botToken);
  if (!decryptedToken) {
    console.error("❌ Failed to decrypt bot token");
    return;
  }
  
  try {
    const response = await axios.post(
      "https://slack.com/api/chat.postMessage",
      messagePayload,
      {
        headers: {
          Authorization: `Bearer ${decryptedToken}`,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log('✅ Slack message sent successfully');
    return response.data;
  } catch (error) {
    console.error('❌ Failed to send Slack message:', error.response?.data || error.message);
    throw error;
  }
}

