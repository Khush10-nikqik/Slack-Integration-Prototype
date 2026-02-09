import React from 'react';

const SlackConnectButton = ({ workspaceId, isConnected, slackWorkspaceName }) => {
  const handleConnect = () => {
    // Build OAuth URL
    const oauthUrl = new URL('https://slack.com/oauth/v2/authorize');
    oauthUrl.searchParams.append('client_id', process.env.NEXT_PUBLIC_SLACK_CLIENT_ID);
    oauthUrl.searchParams.append('scope', 'commands,chat:write,users:read,team:read,users:read.email,mpim:write,im:write');
    oauthUrl.searchParams.append('redirect_uri', `${process.env.NEXT_PUBLIC_BASE_URL}/api/slack/oauth/callback`);
    oauthUrl.searchParams.append('state', workspaceId); // Pass workspaceId as state
    
    // Open OAuth in popup
    const popup = window.open(
      oauthUrl.toString(), 
      'slack_oauth', 
      'width=600,height=700,scrollbars=yes,resizable=yes'
    );

    // Poll for popup closure
    const checkClosed = setInterval(() => {
      if (popup.closed) {
        clearInterval(checkClosed);
        // Refresh workspace list to show updated status
        window.location.reload();
      }
    }, 1000);
  };

  const handleDisconnect = async () => {
    try {
      const response = await fetch('/api/workspaces/disconnect-slack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId })
      });

      const data = await response.json();
      if (data.success) {
        window.location.reload();
      } else {
        alert('Failed to disconnect Slack: ' + data.message);
      }
    } catch (error) {
      alert('Error disconnecting Slack: ' + error.message);
    }
  };

  if (isConnected) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{ color: '#00a651', fontWeight: 'bold' }}>
          ✅ Connected to {slackWorkspaceName}
        </span>
        <button 
          onClick={handleDisconnect}
          style={{
            backgroundColor: '#dc3545',
            color: 'white',
            border: 'none',
            padding: '5px 10px',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <button 
      onClick={handleConnect}
      style={{
        backgroundColor: '#4a154b',
        color: 'white',
        border: 'none',
        padding: '8px 16px',
        borderRadius: '4px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="#00a651" style={{ marginRight: '6px' }}>
  <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/>
</svg>
      Connect to Slack
    </button>
  );
};

export default SlackConnectButton;
