import React, { useEffect, useState } from 'react';

const InstallSlack = () => {
  const [installUrl, setInstallUrl] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Build the install URL with proper scopes for slash commands and bot
    const url = new URL('https://slack.com/oauth/v2/authorize');
    url.searchParams.append('client_id', process.env.NEXT_PUBLIC_SLACK_CLIENT_ID);
    url.searchParams.append('scope', 'commands,chat:write,users:read,team:read,users:read.email,mpim:write,im:write,app_mentions:read');
    url.searchParams.append('redirect_uri', `${process.env.NEXT_PUBLIC_BASE_URL}/api/slack/oauth/callback`);
    url.searchParams.append('state', 'install_from_button'); // Optional state parameter
    
    setInstallUrl(url.toString());
    setIsLoading(false);
  }, []);

  if (isLoading) {
    return (
      <div style={{ padding: '40px', maxWidth: '600px', margin: '0 auto', textAlign: 'center' }}>
        <div>Loading...</div>
      </div>
    );
  }

  return (
    <div style={{ 
      padding: '40px', 
      maxWidth: '800px', 
      margin: '0 auto', 
      textAlign: 'center',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    }}>
      {/* Header */}
      <div style={{ marginBottom: '40px' }}>
        <svg width="64" height="64" viewBox="0 0 24 24" fill="#4a154b" style={{ marginBottom: '16px' }}>
          <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.527 2.527 0 0 1 8.834 24a2.527 2.527 0 0 1-2.521-2.522v-6.313zM8.834 6.313a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 1.27a2.527 2.527 0 0 1 2.521 2.522v2.52H8.834zM8.834 7.585a2.527 2.527 0 0 1 2.521 2.521 2.527 2.527 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 10.106a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 10.106a2.528 2.528 0 0 1 2.522-2.521 2.527 2.527 0 0 1 2.52 2.521 2.527 2.527 0 0 1-2.52 2.521h-2.522v-2.521zM17.685 10.106a2.528 2.528 0 0 1-2.522 2.521 2.527 2.527 0 0 1-2.52-2.521V3.792a2.527 2.527 0 0 1 2.52-2.521 2.528 2.528 0 0 1 2.522 2.521v6.314zM15.165 18.956a2.528 2.528 0 0 1 2.52 2.522 2.528 2.528 0 0 1-2.52 2.521 2.527 2.527 0 0 1-2.521-2.521v-2.522h2.521zM15.165 17.685a2.527 2.527 0 0 1-2.521-2.522 2.528 2.528 0 0 1 2.521-2.52h6.313a2.528 2.528 0 0 1 2.522 2.52 2.527 2.527 0 0 1-2.522 2.522h-6.313z"/>
        </svg>
        <h1 style={{ color: '#1a1a1a', marginBottom: '16px', fontSize: '32px', fontWeight: '600' }}>
          Add to Slack
        </h1>
        <p style={{ color: '#666', fontSize: '18px', marginBottom: '32px' }}>
          Install our Slack app to enable task creation and management in your workspace
        </p>
      </div>

      {/* Add to Slack Button */}
      <div style={{ marginBottom: '40px' }}>
        <a 
          href={installUrl}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '12px',
            backgroundColor: '#4a154b',
            color: 'white',
            padding: '16px 32px',
            borderRadius: '8px',
            textDecoration: 'none',
            fontSize: '18px',
            fontWeight: '600',
            transition: 'all 0.2s ease',
            boxShadow: '0 4px 12px rgba(74, 21, 75, 0.2)'
          }}
          onMouseOver={(e) => {
            e.target.style.backgroundColor = '#3d0f3e';
            e.target.style.transform = 'translateY(-2px)';
            e.target.style.boxShadow = '0 6px 20px rgba(74, 21, 75, 0.3)';
          }}
          onMouseOut={(e) => {
            e.target.style.backgroundColor = '#4a154b';
            e.target.style.transform = 'translateY(0)';
            e.target.style.boxShadow = '0 4px 12px rgba(74, 21, 75, 0.2)';
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
            <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.527 2.527 0 0 1 8.834 24a2.527 2.527 0 0 1-2.521-2.522v-6.313zM8.834 6.313a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 1.27a2.527 2.527 0 0 1 2.521 2.522v2.52H8.834zM8.834 7.585a2.527 2.527 0 0 1 2.521 2.521 2.527 2.527 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 10.106a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 10.106a2.528 2.528 0 0 1 2.522-2.521 2.527 2.527 0 0 1 2.52 2.521 2.527 2.527 0 0 1-2.52 2.521h-2.522v-2.521zM17.685 10.106a2.528 2.528 0 0 1-2.522 2.521 2.527 2.527 0 0 1-2.52-2.521V3.792a2.527 2.527 0 0 1 2.52-2.521 2.528 2.528 0 0 1 2.522 2.521v6.314zM15.165 18.956a2.528 2.528 0 0 1 2.52 2.522 2.528 2.528 0 0 1-2.52 2.521 2.527 2.527 0 0 1-2.521-2.521v-2.522h2.521zM15.165 17.685a2.527 2.527 0 0 1-2.521-2.522 2.528 2.528 0 0 1 2.521-2.52h6.313a2.528 2.528 0 0 1 2.522 2.52 2.527 2.527 0 0 1-2.522 2.522h-6.313z"/>
          </svg>
          Add to Slack
        </a>
      </div>

      {/* Features */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', 
        gap: '24px', 
        marginBottom: '40px',
        textAlign: 'left'
      }}>
        <div style={{ padding: '24px', backgroundColor: '#f8f9fa', borderRadius: '12px' }}>
          <h3 style={{ color: '#1a1a1a', marginBottom: '12px', fontSize: '18px' }}>✨ Slash Commands</h3>
          <p style={{ color: '#666', lineHeight: '1.5' }}>
            <strong>Task Management:</strong><br/>
            • <code style={{ backgroundColor: '#e9ecef', padding: '2px 6px', borderRadius: '4px' }}>/create-task</code> - Create a new task<br/>
            • <code style={{ backgroundColor: '#e9ecef', padding: '2px 6px', borderRadius: '4px' }}>/tasks</code> or <code style={{ backgroundColor: '#e9ecef', padding: '2px 6px', borderRadius: '4px' }}>/list-tasks</code> - Show all your tasks<br/>
            • <code style={{ backgroundColor: '#e9ecef', padding: '2px 6px', borderRadius: '4px' }}>/overdue</code> or <code style={{ backgroundColor: '#e9ecef', padding: '2px 6px', borderRadius: '4px' }}>/overdue-tasks</code> - Show overdue tasks<br/>
            • <code style={{ backgroundColor: '#e9ecef', padding: '2px 6px', borderRadius: '4px' }}>/priority</code> or <code style={{ backgroundColor: '#e9ecef', padding: '2px 6px', borderRadius: '4px' }}>/priority-tasks</code> - Show high priority tasks<br/><br/>
            <strong>Account:</strong><br/>
            • <code style={{ backgroundColor: '#e9ecef', padding: '2px 6px', borderRadius: '4px' }}>/link-account</code> - Link your Slack account<br/><br/>
            <strong>Help:</strong><br/>
            • <code style={{ backgroundColor: '#e9ecef', padding: '2px 6px', borderRadius: '4px' }}>/help</code> - Show available commands
          </p>
        </div>
        
        <div style={{ padding: '24px', backgroundColor: '#f8f9fa', borderRadius: '12px' }}>
          <h3 style={{ color: '#1a1a1a', marginBottom: '12px', fontSize: '18px' }}>🤖 Bot Integration</h3>
          <p style={{ color: '#666', lineHeight: '1.5' }}>
            Interactive bot that helps you create and manage tasks through conversations
          </p>
        </div>
        
        <div style={{ padding: '24px', backgroundColor: '#f8f9fa', borderRadius: '12px' }}>
          <h3 style={{ color: '#1a1a1a', marginBottom: '12px', fontSize: '18px' }}>🔔 Notifications</h3>
          <p style={{ color: '#666', lineHeight: '1.5' }}>
            Get real-time updates about task status changes and assignments
          </p>
        </div>
      </div>

      {/* Instructions */}
      <div style={{ 
        padding: '32px', 
        backgroundColor: '#f8f9fa', 
        borderRadius: '12px',
        textAlign: 'left'
      }}>
        <h3 style={{ color: '#1a1a1a', marginBottom: '20px', fontSize: '20px' }}>How to Install:</h3>
        <ol style={{ color: '#666', lineHeight: '1.8' }}>
          <li style={{ marginBottom: '12px' }}>Click the <strong>"Add to Slack"</strong> button above</li>
          <li style={{ marginBottom: '12px' }}>Choose your Slack workspace from the dropdown</li>
          <li style={{ marginBottom: '12px' }}>Review the permissions and click <strong>"Allow"</strong></li>
          <li style={{ marginBottom: '12px' }}>After installation, use <code style={{ backgroundColor: '#e9ecef', padding: '2px 6px', borderRadius: '4px' }}>/create-task</code> in any channel</li>
          <li style={{ marginBottom: '12px' }}>New users can run <code style={{ backgroundColor: '#e9ecef', padding: '2px 6px', borderRadius: '4px' }}>/link-account</code> to connect their account</li>
        </ol>
      </div>

      {/* Support */}
      <div style={{ marginTop: '32px', padding: '20px', backgroundColor: '#e8f4fd', borderRadius: '8px' }}>
        <p style={{ color: '#0066cc', margin: '0' }}>
          <strong>Need help?</strong> Contact your administrator or check our documentation.
        </p>
      </div>
    </div>
  );
};

export default InstallSlack;
