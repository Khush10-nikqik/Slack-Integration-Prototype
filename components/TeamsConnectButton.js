import React, { useState, useEffect } from 'react';

const TeamsConnectButton = ({ workspaceId }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [teamsInfo, setTeamsInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkTeamsConnection();
  }, [workspaceId]);

  const checkTeamsConnection = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/teams/installations?tenantId=' + workspaceId);
      const data = await response.json();
      
      if (data.success && data.installation && data.installation.accessToken) {
        setIsConnected(true);
        setTeamsInfo(data.installation);
      } else {
        setIsConnected(false);
        setTeamsInfo(null);
      }
    } catch (error) {
      console.error('Error checking Teams connection:', error);
      setIsConnected(false);
      setTeamsInfo(null);
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async () => {
    try {
      // Get Teams installation data
      const res = await fetch(`/api/teams/installations?tenantId=${workspaceId}`);
      const data = await res.json();

      if (!data.success || !data.installation) {
        alert("Teams bot not installed. Please install the Teams bot first.");
        return;
      }

      // Use the teamsTenantId from the installation
      const teamsTenantId = data.installation.teamsTenantId;
      
      const connectRes = await fetch(`/api/teams/connect?tenantId=${teamsTenantId}`);
      const connectData = await connectRes.json();

      if (connectData.authUrl) {
        window.location.href = connectData.authUrl;
      } else {
        alert(connectData.message);
      }
    } catch (error) {
      console.error("Error connecting Teams:", error);
      alert("Failed to connect Teams. Please try again.");
    }
  };

  const handleDisconnect = async () => {
    try {
      const response = await fetch('/api/teams/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId })
      });

      const data = await response.json();
      if (data.success) {
        setIsConnected(false);
        setTeamsInfo(null);
        window.location.reload();
      } else {
        alert('Failed to disconnect Teams: ' + data.message);
      }
    } catch (error) {
      alert('Error disconnecting Teams: ' + error.message);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <div style={{ 
          width: '16px', 
          height: '16px', 
          border: '2px solid #f3f3f3', 
          borderTop: '2px solid #5e5ce6', 
          borderRadius: '50%', 
          animation: 'spin 1s linear infinite' 
        }}></div>
        <span>Checking Teams...</span>
      </div>
    );
  }

  if (isConnected && teamsInfo) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <span style={{ color: '#5e5ce6', fontWeight: 'bold' }}>
          ✅ Teams Connected
        </span>
        <span style={{ color: '#666', fontSize: '12px' }}>
          Tenant: {teamsInfo.teamsTenantId?.substring(0, 8)}...
        </span>
        {teamsInfo.graphConnectedAt && (
          <span style={{ color: '#666', fontSize: '12px' }}>
            Connected: {new Date(teamsInfo.graphConnectedAt).toLocaleDateString()}
          </span>
        )}
        <button 
          onClick={handleDisconnect}
          style={{
            backgroundColor: '#dc3545',
            color: 'white',
            border: 'none',
            padding: '5px 10px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '12px'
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
        backgroundColor: '#5e5ce6',
        color: 'white',
        border: 'none',
        padding: '8px 16px',
        borderRadius: '4px',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        fontSize: '14px'
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
        <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/>
      </svg>
      Connect Microsoft Teams
    </button>
  );
};

export default TeamsConnectButton;
