import axios from "axios";
import TeamsInstallation from "./models/teams-installation";

export async function refreshTeamsToken(installation) {
  try {
    if (!installation.refreshToken) {
      throw new Error("No refresh token available");
    }

    const tokenRes = await axios.post(
      "https://login.microsoftonline.com/common/oauth2/v2.0/token",
      new URLSearchParams({
        client_id: process.env.AZURE_CLIENT_ID,
        client_secret: process.env.AZURE_CLIENT_SECRET,
        grant_type: "refresh_token",
        refresh_token: installation.refreshToken,
      }),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );

    const newAccessToken = tokenRes.data.access_token;
    const newRefreshToken = tokenRes.data.refresh_token || installation.refreshToken;

    // Update the installation with new tokens
    await TeamsInstallation.updateOne(
      { _id: installation._id },
      {
        $set: {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
          graphConnectedAt: new Date(),
        },
      }
    );

    return newAccessToken;
  } catch (error) {
    console.error("Token refresh failed:", error.response?.data || error.message);
    throw new Error("Failed to refresh Teams token");
  }
}

export async function getValidTeamsToken(installation) {
  // Check if token is older than 50 minutes (tokens expire after 60 minutes)
  const tokenAge = Date.now() - new Date(installation.graphConnectedAt).getTime();
  const fiftyMinutes = 50 * 60 * 1000;

  if (tokenAge > fiftyMinutes) {
    console.log("Teams token expired, refreshing...");
    return await refreshTeamsToken(installation);
  }

  return installation.accessToken;
}
