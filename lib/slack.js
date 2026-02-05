import axios from "axios";
import { decrypt } from "./encryption.js";

export async function sendSlackDM(botToken, userEmail, message) {
  console.log('🚀 Starting Slack DM send process');
  console.log('📧 Target email:', userEmail);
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

