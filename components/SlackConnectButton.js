import React from 'react';

const SlackConnectButton = ({ workspaceId, isConnected, slackWorkspaceName }) => {
  const handleConnect = () => {
    // Build OAuth URL
    const oauthUrl = new URL('https://slack.com/oauth/v2/authorize');
    oauthUrl.searchParams.append('client_id', process.env.NEXT_PUBLIC_SLACK_CLIENT_ID);
    oauthUrl.searchParams.append('scope', 'chat:write im:write users:read channels:read team:read users:read.email');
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
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M0 0h24v24H0z" fill="none"/>
        <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.527 2.527 0 0 1 8.834 24a2.527 2.527 0 0 1-2.521-2.522v-6.313zM8.834 6.313a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 1.27a2.527 2.527 0 0 1 2.521 2.522v2.52H8.834zM8.834 7.585a2.527 2.527 0 0 1 2.521 2.521 2.527 2.527 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 10.106a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 10.106a2.528 2.528 0 0 1 2.522-2.521 2.527 2.527 0 0 1 2.52 2.521 2.527 2.527 0 0 1-2.52 2.521h-2.522v-2.521zM17.685 10.106a2.528 2.528 0 0 1-2.522 2.521 2.527 2.527 0 0 1-2.52-2.521V3.792a2.527 2.527 0 0 1 2.52-2.521 2.528 2.528 0 0 1 2.522 2.521v6.314zM15.165 18.956a2.528 2.528 0 0 1 2.52 2.522 2.528 2.528 0 0 1-2.52 2.521 2.527 2.527 0 0 1-2.521-2.521v-2.522h2.521zM15.165 17.685a2.527 2.527 0 0 1-2.521-2.522 2.528 2.528 0 0 1 2.521-2.52h6.313a2.528 2.528 0 0 1 2.522 2.52 2.527 2.527 0 0 1-2.522 2.522h-6.313z"/>
      </svg>
      Connect to Slack
    </button>
  );
};

export default SlackConnectButton;
