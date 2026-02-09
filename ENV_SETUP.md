# Environment Variables Setup

## Required for Slack Integration

Add these to your `.env.local` file:

```bash
# Slack App Configuration
NEXT_PUBLIC_SLACK_CLIENT_ID=your_slack_client_id_here
SLACK_CLIENT_SECRET=your_slack_client_secret_here

# Application Base URL (update this for your deployment)
NEXT_PUBLIC_BASE_URL=http://localhost:3002

# Database
MONGODB_URI=mongodb://localhost:27017/slack-integration
```

## How to Get Slack Credentials:

1. Go to https://api.slack.com/apps
2. Select your app (or create one)
3. Go to "OAuth & Permissions" 
4. Copy the "Client ID" 
5. Copy the "Client Secret"
6. Add them to your .env.local file

## Important Notes:

- Make sure your redirect URI in Slack app settings matches:
  `http://localhost:3002/api/slack/oauth/callback`
- For production, update `NEXT_PUBLIC_BASE_URL` to your deployed URL
- Never commit .env.local to git!