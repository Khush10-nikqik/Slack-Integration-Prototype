import { useEffect, useState } from "react";
import { Box, Button, Select, MenuItem, Typography, Chip, IconButton, Alert } from "@mui/material";
import { Edit, Delete, CheckCircle, LinkOff } from "@mui/icons-material";

export default function TeamsChannelLinker({ tenantId, workspaceId }) {
  console.log("TeamsChannelLinker tenantId:", tenantId); // Debug line
  const [teams, setTeams] = useState([]);
  const [channels, setChannels] = useState([]);
  const [linkedChannel, setLinkedChannel] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  const [teamId, setTeamId] = useState("");
  const [channelId, setChannelId] = useState("");

  useEffect(() => {
    // Load linked channel on component mount
    loadLinkedChannel();
    
    fetch(`/api/teams/teams?tenantId=${tenantId}`)
      .then(r => r.json())
      .then(data => {
        // Handle both array response and error response
        if (Array.isArray(data)) {
          setTeams(data);
        } else {
          console.error('Teams API error:', data);
          setTeams([]);
        }
      })
      .catch(error => {
        console.error('Failed to fetch teams:', error);
        setTeams([]);
      });
  }, [tenantId, workspaceId]);

  const loadLinkedChannel = async () => {
    try {
      const response = await fetch(`/api/teams/get-linked-channel?tenantId=${tenantId}&workspaceId=${workspaceId}`);
      const data = await response.json();
      
      if (data.success) {
        setLinkedChannel(data.linkedChannel);
        if (data.linkedChannel) {
          setTeamId(data.linkedChannel.teamsTeamId);
          setChannelId(data.linkedChannel.teamsChannelId);
        }
      }
    } catch (error) {
      console.error('Failed to load linked channel:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!teamId) return;
    fetch(`/api/teams/channels?tenantId=${tenantId}&teamId=${teamId}`)
      .then(r => r.json())
      .then(data => {
        // Handle both array response and error response
        if (Array.isArray(data)) {
          setChannels(data);
        } else {
          console.error('Teams channels API error:', data);
          setChannels([]);
        }
      })
      .catch(error => {
        console.error('Failed to fetch channels:', error);
        setChannels([]);
      });
  }, [teamId, tenantId]);

  const linkChannel = async () => {
    const team = teams.find(t => t.id === teamId);
    const channel = channels.find(c => c.id === channelId);

    try {
      const response = await fetch("/api/teams/link-channel", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "X-Tenant-Id": tenantId
        },
        body: JSON.stringify({
          tenantId,
          workspaceId,
          teamsTeamId: teamId,
          teamsChannelId: channelId,
          teamName: team.displayName,
          channelName: channel.displayName
        })
      });

      if (!response.ok) {
        const error = await response.json();
        console.error("Link channel error:", error);
        setError(`Failed to link channel: ${error.message || "Unknown error"}`);
        return;
      }

      setSuccess("Teams channel linked successfully!");
      setIsEditing(false);
      loadLinkedChannel(); // Refresh the linked channel data
    } catch (error) {
      console.error("Link channel error:", error);
      setError(`Failed to link channel: ${error.message}`);
    }
  };

  const unlinkChannel = async () => {
    try {
      const response = await fetch(`/api/teams/unlink-channel?tenantId=${tenantId}&workspaceId=${workspaceId}`, {
        method: "DELETE"
      });

      if (!response.ok) {
        const error = await response.json();
        console.error("Unlink channel error:", error);
        setError(`Failed to unlink channel: ${error.message || "Unknown error"}`);
        return;
      }

      setSuccess("Teams channel unlinked successfully!");
      setLinkedChannel(null);
      setTeamId("");
      setChannelId("");
      setChannels([]);
      setIsEditing(false);
    } catch (error) {
      console.error("Unlink channel error:", error);
      setError(`Failed to unlink channel: ${error.message}`);
    }
  };

  if (loading) {
    return (
      <Box mt={2}>
        <Typography variant="subtitle2">Teams Channel</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', py: 2 }}>
          <Typography variant="body2" color="text.secondary">Loading...</Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box mt={2}>
      <Typography variant="subtitle2">Teams Channel</Typography>

      {error && (
        <Alert severity="error" sx={{ mt: 1, mb: 1 }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" sx={{ mt: 1, mb: 1 }} onClose={() => setSuccess("")}>
          {success}
        </Alert>
      )}

      {linkedChannel && !isEditing ? (
        // Show linked channel status
        <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <CheckCircle color="success" sx={{ mr: 1, fontSize: 20 }} />
              <Box>
                <Typography variant="body2" fontWeight="medium">
                  {linkedChannel.channelName}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Team: {linkedChannel.teamName}
                </Typography>
              </Box>
            </Box>
            <Box>
              <IconButton 
                size="small" 
                onClick={() => setIsEditing(true)}
                sx={{ mr: 1 }}
                title="Change channel"
              >
                <Edit fontSize="small" />
              </IconButton>
              <IconButton 
                size="small" 
                onClick={unlinkChannel}
                color="error"
                title="Unlink channel"
              >
                <LinkOff fontSize="small" />
              </IconButton>
            </Box>
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
            Linked on {new Date(linkedChannel.linkedAt).toLocaleDateString()}
          </Typography>
        </Box>
      ) : (
        // Show linking interface
        <Box>
          <Select
            fullWidth
            value={teamId}
            onChange={e => {
              setTeamId(e.target.value);
              setChannelId("");
            }}
            displayEmpty
            sx={{ mt: 1 }}
          >
            <MenuItem value="">Select Team</MenuItem>
            {teams.map(t => (
              <MenuItem key={t.id} value={t.id}>
                {t.displayName}
              </MenuItem>
            ))}
          </Select>

          <Select
            fullWidth
            value={channelId}
            onChange={e => setChannelId(e.target.value)}
            displayEmpty
            sx={{ mt: 1 }}
            disabled={!teamId}
          >
            <MenuItem value="">Select Channel</MenuItem>
            {channels.map(c => (
              <MenuItem key={c.id} value={c.id}>
                {c.displayName}
              </MenuItem>
            ))}
          </Select>

          <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
            <Button
              variant="contained"
              fullWidth
              disabled={!channelId}
              onClick={linkChannel}
            >
              {linkedChannel ? "Update Channel" : "Link Channel"}
            </Button>
            {linkedChannel && (
              <Button
                variant="outlined"
                onClick={() => {
                  setIsEditing(false);
                  setTeamId(linkedChannel.teamsTeamId);
                  setChannelId(linkedChannel.teamsChannelId);
                }}
              >
                Cancel
              </Button>
            )}
          </Box>
        </Box>
      )}
    </Box>
  );
}
