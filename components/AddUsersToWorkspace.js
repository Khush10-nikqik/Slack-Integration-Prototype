import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Checkbox,
  Typography,
  Box,
  Alert,
  CircularProgress,
  Chip
} from '@mui/material';
import { PersonAdd, Person } from '@mui/icons-material';

const AddUsersToWorkspace = ({ 
  open, 
  onClose, 
  tenantId, 
  workspaceId, 
  onUsersAdded 
}) => {
  const [availableUsers, setAvailableUsers] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (open && tenantId && workspaceId) {
      loadAvailableUsers();
    }
  }, [open, tenantId, workspaceId]);

  const loadAvailableUsers = async () => {
    setLoading(true);
    setError('');
    setAvailableUsers([]);
    setSelectedUsers([]);

    try {
      const response = await fetch('/api/users/tenant-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, workspaceId })
      });

      const data = await response.json();
      setLoading(false);

      if (data.success) {
        setAvailableUsers(data.users);
      } else {
        setError(data.message || 'Failed to load available users');
      }
    } catch (err) {
      setLoading(false);
      setError('Network error. Please try again.');
    }
  };

  const handleToggleUser = (userId) => {
    setSelectedUsers(prev => {
      if (prev.includes(userId)) {
        return prev.filter(id => id !== userId);
      } else {
        return [...prev, userId];
      }
    });
  };

  const handleAddUsers = async () => {
    if (selectedUsers.length === 0) {
      setError('Please select at least one user');
      return;
    }

    setAdding(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('/api/users/add-to-workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          workspaceId,
          userIds: selectedUsers
        })
      });

      const data = await response.json();
      setAdding(false);

      if (data.success) {
        setSuccess(data.message);
        if (onUsersAdded) {
          onUsersAdded();
        }
        // Close dialog after a short delay
        setTimeout(() => {
          handleClose();
        }, 1500);
      } else {
        setError(data.message || 'Failed to add users');
      }
    } catch (err) {
      setAdding(false);
      setError('Network error. Please try again.');
    }
  };

  const handleClose = () => {
    setError('');
    setSuccess('');
    setSelectedUsers([]);
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box display="flex" alignItems="center" gap={1}>
          <PersonAdd />
          Add Users to Workspace
        </Box>
      </DialogTitle>
      
      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {success}
          </Alert>
        )}

        {loading ? (
          <Box display="flex" justifyContent="center" py={4}>
            <CircularProgress />
          </Box>
        ) : availableUsers.length > 0 ? (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Select users from your tenant to add to this workspace:
            </Typography>
            
            <List sx={{ maxHeight: 300, overflow: 'auto' }}>
              {availableUsers.map((user) => (
                <ListItem 
                  key={user.id} 
                  button 
                  onClick={() => handleToggleUser(user.id)}
                  dense
                >
                  <ListItemIcon>
                    <Checkbox
                      checked={selectedUsers.includes(user.id)}
                      tabIndex={-1}
                      disableRipple
                    />
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Box display="flex" alignItems="center" gap={1}>
                        <Person fontSize="small" />
                        {user.name}
                      </Box>
                    }
                    secondary={user.email}
                  />
                </ListItem>
              ))}
            </List>

            {selectedUsers.length > 0 && (
              <Box mt={2}>
                <Chip 
                  label={`${selectedUsers.length} user${selectedUsers.length > 1 ? 's' : ''} selected`}
                  color="primary" 
                  size="small"
                />
              </Box>
            )}
          </>
        ) : (
          <Box textAlign="center" py={4}>
            <Typography color="text.secondary">
              No additional users available from your tenant
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              All users from your tenant are already in this workspace
            </Typography>
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose} disabled={adding}>
          Cancel
        </Button>
        <Button 
          onClick={handleAddUsers}
          variant="contained"
          disabled={adding || selectedUsers.length === 0}
          startIcon={adding ? <CircularProgress size={16} /> : <PersonAdd />}
        >
          {adding ? 'Adding...' : `Add ${selectedUsers.length} User${selectedUsers.length !== 1 ? 's' : ''}`}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddUsersToWorkspace;
