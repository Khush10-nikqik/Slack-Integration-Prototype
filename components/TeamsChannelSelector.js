import React, { useState, useEffect } from 'react';
import {
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Box,
  Typography,
  CircularProgress,
  Chip,
  Button
} from '@mui/material';
import { Group, Forum } from '@mui/icons-material';

const TeamsChannelSelector = ({ workspaceId, onSelectionChange }) => {
  const [teams, setTeams] = useState([]);
  const [channels, setChannels] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState('');
  const [selectedChannel, setSelectedChannel] = useState('');
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [loadingChannels, setLoadingChannels] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (workspaceId) {
      fetchTeams();
    }
  }, [workspaceId]);

  useEffect(() => {
    if (selectedTeam) {
      fetchChannels(selectedTeam);
    }
  }, [selectedTeam]);

  const fetchTeams = async () => {
    try {
      setLoadingTeams(true);
      setError('');
      
      const response = await fetch(`/api/teams/teams?tenantId=${workspaceId}`);
      const data = await response.json();
      
      if (response.ok) {
        setTeams(data);
      } else {
        setError(data.error || 'Failed to fetch teams');
      }
    } catch (error) {
      setError('Network error while fetching teams');
      console.error('Error fetching teams:', error);
    } finally {
      setLoadingTeams(false);
    }
  };

  const fetchChannels = async (teamId) => {
    try {
      setLoadingChannels(true);
      setError('');
      
      const response = await fetch(`/api/teams/channels?tenantId=${workspaceId}&teamId=${teamId}`);
      const data = await response.json();
      
      if (response.ok) {
        setChannels(data);
        setSelectedChannel(''); // Reset channel selection when team changes
      } else {
        setError(data.error || 'Failed to fetch channels');
      }
    } catch (error) {
      setError('Network error while fetching channels');
      console.error('Error fetching channels:', error);
    } finally {
      setLoadingChannels(false);
    }
  };

  const handleTeamChange = (event) => {
    const teamId = event.target.value;
    setSelectedTeam(teamId);
    setSelectedChannel(''); // Reset channel
    setChannels([]); // Clear channels list
  };

  const handleChannelChange = (event) => {
    const channelId = event.target.value;
    setSelectedChannel(channelId);
    
    // Notify parent component of selection
    if (onSelectionChange) {
      const team = teams.find(t => t.id === selectedTeam);
      const channel = channels.find(c => c.id === channelId);
      onSelectionChange({
        teamId: selectedTeam,
        teamName: team?.displayName,
        channelId: channelId,
        channelName: channel?.displayName
      });
    }
  };

  const refreshTeams = () => {
    fetchTeams();
  };

  const refreshChannels = () => {
    if (selectedTeam) {
      fetchChannels(selectedTeam);
    }
  };

  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Group color="primary" />
        Teams & Channels Configuration
      </Typography>

      {error && (
        <Box sx={{ mb: 2 }}>
          <Typography color="error" variant="body2">
            {error}
          </Typography>
        </Box>
      )}

      {/* Teams Dropdown */}
      <FormControl fullWidth sx={{ mb: 2 }}>
        <InputLabel>Select Team</InputLabel>
        <Select
          value={selectedTeam}
          onChange={handleTeamChange}
          label="Select Team"
          disabled={loadingTeams}
          startAdornment={loadingTeams && <CircularProgress size={20} sx={{ mr: 1 }} />}
        >
          {teams.length === 0 && !loadingTeams ? (
            <MenuItem disabled>No teams available</MenuItem>
          ) : (
            teams.map((team) => (
              <MenuItem key={team.id} value={team.id}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Group fontSize="small" color="primary" />
                  {team.displayName}
                  {team.description && (
                    <Typography variant="caption" color="text.secondary">
                      - {team.description}
                    </Typography>
                  )}
                </Box>
              </MenuItem>
            ))
          )}
        </Select>
      </FormControl>

      {/* Channels Dropdown */}
      <FormControl fullWidth sx={{ mb: 2 }}>
        <InputLabel>Select Channel</InputLabel>
        <Select
          value={selectedChannel}
          onChange={handleChannelChange}
          label="Select Channel"
          disabled={!selectedTeam || loadingChannels}
          startAdornment={loadingChannels && <CircularProgress size={20} sx={{ mr: 1 }} />}
        >
          {channels.length === 0 && !loadingChannels && selectedTeam ? (
            <MenuItem disabled>No channels available</MenuItem>
          ) : !selectedTeam ? (
            <MenuItem disabled>Select a team first</MenuItem>
          ) : (
            channels.map((channel) => (
              <MenuItem key={channel.id} value={channel.id}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Forum fontSize="small" color="action" />
                  {channel.displayName}
                  {channel.description && (
                    <Typography variant="caption" color="text.secondary">
                      - {channel.description}
                    </Typography>
                  )}
                </Box>
              </MenuItem>
            ))
          )}
        </Select>
      </FormControl>

      {/* Selection Status */}
      {selectedTeam && selectedChannel && (
        <Box sx={{ mt: 2 }}>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Current Selection:
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Chip
              icon={<Group />}
              label={teams.find(t => t.id === selectedTeam)?.displayName || 'Selected Team'}
              color="primary"
              size="small"
            />
            <Chip
              icon={<Forum />}
              label={channels.find(c => c.id === selectedChannel)?.displayName || 'Selected Channel'}
              color="secondary"
              size="small"
            />
          </Box>
        </Box>
      )}

      {/* Refresh Buttons */}
      <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
        <Button
          variant="outlined"
          size="small"
          onClick={refreshTeams}
          disabled={loadingTeams}
          startIcon={<Group />}
        >
          Refresh Teams
        </Button>
        <Button
          variant="outlined"
          size="small"
          onClick={refreshChannels}
          disabled={!selectedTeam || loadingChannels}
          startIcon={<Forum />}
        >
          Refresh Channels
        </Button>
      </Box>
    </Box>
  );
};

export default TeamsChannelSelector;
