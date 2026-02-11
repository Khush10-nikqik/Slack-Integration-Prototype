// Generate installation URL for other workspaces
const clientId = process.env.SLACK_CLIENT_ID;
const redirectUri = `${process.env.NEXT_PUBLIC_BASE_URL}/install-slack`;

const installUrl = `https://slack.com/oauth/v2/authorize?client_id=${clientId}&scope=commands,chat:write,chat:write.public,users:read,users:read.email,app_mentions:read,channels:history,groups:history,im:history,mpim:history&redirect_uri=${redirectUri}`;

console.log('Share this URL with other workspace admins:');
console.log(installUrl);
