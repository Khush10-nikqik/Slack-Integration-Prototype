// Test script to verify Slack setup
console.log("🔍 Testing Slack Setup...");

// Check environment variables
const requiredEnvVars = [
  'SLACK_CLIENT_ID',
  'SLACK_CLIENT_SECRET', 
  'SLACK_SIGNING_SECRET',
  'NEXT_PUBLIC_BASE_URL'
];

console.log("📋 Environment Variables:");
requiredEnvVars.forEach(varName => {
  const value = process.env[varName];
  console.log(`  ${varName}: ${value ? '✅ SET' : '❌ MISSING'}`);
});

if (requiredEnvVars.every(varName => process.env[varName])) {
  console.log("✅ All environment variables are set!");
  console.log("🚀 Slack integration should work!");
  console.log("📱 Test these commands in Slack:");
  console.log("  /link-account");
  console.log("  /create-task");
} else {
  console.log("❌ Missing environment variables!");
  console.log("📝 Add these to your .env.local file:");
  requiredEnvVars.forEach(varName => {
    console.log(`  ${varName}=your_actual_value_here`);
  });
}
