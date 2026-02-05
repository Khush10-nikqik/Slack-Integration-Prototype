import { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Switch,
  TextField,
  Button,
  Box,
  Grid,
  Alert,
  Divider,
  Select,
  MenuItem,
  FormControl,
  InputLabel
} from '@mui/material';

// Common timezones for selection
const TIMEZONES = [
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Paris (CET/CEST)' },
  { value: 'Europe/Berlin', label: 'Berlin (CET/CEST)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Asia/Shanghai', label: 'Shanghai (CST)' },
  { value: 'Asia/Kolkata', label: 'India (IST)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)' },
];

export default function NotificationSettings({ workspaceId, tenantId }) {
  const [settings, setSettings] = useState({
    enabled: false,
    managerEmail: '',
    frequency: {
      daily: { enabled: false, time: '09:00' },
      weekly: { enabled: false, day: 'monday', time: '09:00' },
      monthly: { enabled: false, day: 1, time: '09:00' }
    }
  });
  const [timezone, setTimezone] = useState('UTC');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (workspaceId) {
      loadSettings();
    }
  }, [workspaceId]);

  async function loadSettings() {
    try {
      const res = await fetch(`/api/workspace/notifications?workspaceId=${workspaceId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setSettings(data.settings);
          // Also load workspace timezone
          const workspaceRes = await fetch(`/api/workspace/get?id=${workspaceId}`);
          if (workspaceRes.ok) {
            const workspaceData = await workspaceRes.json();
            if (workspaceData.success && workspaceData.workspace.slack?.timezone) {
              setTimezone(workspaceData.workspace.slack.timezone);
            }
          }
        }
      }
    } catch (error) {
      console.error('Failed to load notification settings:', error);
    }
  }

  async function saveSettings() {
    if (!workspaceId) return;
    
    setLoading(true);
    setMessage('');
    
    try {
      // Save notification settings
      const res = await fetch('/api/workspace/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          settings
        })
      });

      const data = await res.json();
      
      if (data.success) {
        // Also update workspace timezone
        const timezoneRes = await fetch('/api/workspace/update', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspaceId,
            timezone
          })
        });

        if (timezoneRes.ok) {
          setMessage('Notification settings and timezone saved successfully!');
        } else {
          setMessage('Notification settings saved, but timezone update failed.');
        }
      } else {
        setMessage(data.message || 'Failed to save settings');
      }
    } catch (error) {
      setMessage('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function testNotification(frequency) {
    if (!workspaceId) return;
    
    try {
      const res = await fetch('/api/workspace/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          tenantId,
          frequency
        })
      });

      const data = await res.json();
      
      if (data.success) {
        setMessage(`${frequency} test notification sent!`);
      } else {
        setMessage(data.message || 'Failed to send test notification');
      }
    } catch (error) {
      setMessage('Network error. Please try again.');
    }
  }

  function updateSettings(path, value) {
    setSettings(prev => {
      const newSettings = { ...prev };
      const keys = path.split('.');
      let current = newSettings;
      
      for (let i = 0; i < keys.length - 1; i++) {
        current = current[keys[i]];
      }
      
      current[keys[keys.length - 1]] = value;
      return newSettings;
    });
  }

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          📬 Notification Settings
        </Typography>
        
        {message && (
          <Alert severity={message.includes('success') ? 'success' : 'info'} sx={{ mb: 2 }}>
            {message}
          </Alert>
        )}

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Enable Notifications */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography>Enable Notifications</Typography>
            <Switch
              checked={settings.enabled}
              onChange={(e) => updateSettings('enabled', e.target.checked)}
            />
          </Box>

          {settings.enabled && (
            <>
              <Divider />
              
              {/* Manager Email */}
              <TextField
                label="Manager Email"
                type="email"
                value={settings.managerEmail}
                onChange={(e) => updateSettings('managerEmail', e.target.value)}
                fullWidth
                helperText="Email address to receive notification reports"
              />

              {/* Timezone Selection */}
              <FormControl fullWidth>
                <InputLabel>Timezone</InputLabel>
                <Select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  label="Timezone"
                >
                  {TIMEZONES.map((tz) => (
                    <MenuItem key={tz.value} value={tz.value}>
                      {tz.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Typography variant="caption" color="text.secondary">
                Schedule times will be converted from your local timezone to UTC for accurate scheduling
              </Typography>

              <Divider />

              {/* Daily Settings */}
              <Box>
                <Typography variant="subtitle1" gutterBottom>
                  Daily Reports
                </Typography>
                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={6}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography>Enable</Typography>
                      <Switch
                        checked={settings.frequency.daily.enabled}
                        onChange={(e) => updateSettings('frequency.daily.enabled', e.target.checked)}
                      />
                    </Box>
                  </Grid>
                  <Grid item xs={6}>
                    <TextField
                      label="Time"
                      type="time"
                      value={settings.frequency.daily.time}
                      onChange={(e) => updateSettings('frequency.daily.time', e.target.value)}
                      disabled={!settings.frequency.daily.enabled}
                      size="small"
                    />
                  </Grid>
                </Grid>
                {settings.frequency.daily.enabled && (
                  <Button
                    variant="outlined"
                    size="small"
                    onClick={() => testNotification('daily')}
                    sx={{ mt: 1 }}
                  >
                    Test Daily Report
                  </Button>
                )}
              </Box>

              <Divider />

              {/* Weekly Settings */}
              <Box>
                <Typography variant="subtitle1" gutterBottom>
                  Weekly Reports
                </Typography>
                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={4}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography>Enable</Typography>
                      <Switch
                        checked={settings.frequency.weekly.enabled}
                        onChange={(e) => updateSettings('frequency.weekly.enabled', e.target.checked)}
                      />
                    </Box>
                  </Grid>
                  <Grid item xs={4}>
                    <FormControl size="small" fullWidth>
                      <InputLabel>Day</InputLabel>
                      <Select
                        value={settings.frequency.weekly.day}
                        onChange={(e) => updateSettings('frequency.weekly.day', e.target.value)}
                        disabled={!settings.frequency.weekly.enabled}
                      >
                        <MenuItem value="monday">Monday</MenuItem>
                        <MenuItem value="tuesday">Tuesday</MenuItem>
                        <MenuItem value="wednesday">Wednesday</MenuItem>
                        <MenuItem value="thursday">Thursday</MenuItem>
                        <MenuItem value="friday">Friday</MenuItem>
                        <MenuItem value="saturday">Saturday</MenuItem>
                        <MenuItem value="sunday">Sunday</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={4}>
                    <TextField
                      label="Time"
                      type="time"
                      value={settings.frequency.weekly.time}
                      onChange={(e) => updateSettings('frequency.weekly.time', e.target.value)}
                      disabled={!settings.frequency.weekly.enabled}
                      size="small"
                    />
                  </Grid>
                </Grid>
                {settings.frequency.weekly.enabled && (
                  <Button
                    variant="outlined"
                    size="small"
                    onClick={() => testNotification('weekly')}
                    sx={{ mt: 1 }}
                  >
                    Test Weekly Report
                  </Button>
                )}
              </Box>

              <Divider />

              {/* Monthly Settings */}
              <Box>
                <Typography variant="subtitle1" gutterBottom>
                  Monthly Reports
                </Typography>
                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={4}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography>Enable</Typography>
                      <Switch
                        checked={settings.frequency.monthly.enabled}
                        onChange={(e) => updateSettings('frequency.monthly.enabled', e.target.checked)}
                      />
                    </Box>
                  </Grid>
                  <Grid item xs={4}>
                    <TextField
                      label="Day"
                      type="number"
                      value={settings.frequency.monthly.day}
                      onChange={(e) => updateSettings('frequency.monthly.day', parseInt(e.target.value))}
                      disabled={!settings.frequency.monthly.enabled}
                      size="small"
                      inputProps={{ min: 1, max: 31 }}
                    />
                  </Grid>
                  <Grid item xs={4}>
                    <TextField
                      label="Time"
                      type="time"
                      value={settings.frequency.monthly.time}
                      onChange={(e) => updateSettings('frequency.monthly.time', e.target.value)}
                      disabled={!settings.frequency.monthly.enabled}
                      size="small"
                    />
                  </Grid>
                </Grid>
                {settings.frequency.monthly.enabled && (
                  <Button
                    variant="outlined"
                    size="small"
                    onClick={() => testNotification('monthly')}
                    sx={{ mt: 1 }}
                  >
                    Test Monthly Report
                  </Button>
                )}
              </Box>
            </>
          )}

          <Box sx={{ display: 'flex', gap: 2, mt: 2 }}>
            <Button
              variant="contained"
              onClick={saveSettings}
              disabled={loading}
            >
              {loading ? 'Saving...' : 'Save Settings'}
            </Button>
            <Button
              variant="outlined"
              onClick={loadSettings}
            >
              Reset
            </Button>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
