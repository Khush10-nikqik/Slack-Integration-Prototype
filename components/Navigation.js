import { useState } from 'react';
import { useRouter } from 'next/router';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  Menu,
  MenuItem,
  IconButton,
  useTheme,
  useMediaQuery,
  Chip
} from '@mui/material';
import {
  Menu as MenuIcon,
  Settings,
  NotificationsActive,
  Dashboard,
  Workspaces,
  AccountCircle
} from '@mui/icons-material';

export default function Navigation({ currentWorkspace }) {
  const router = useRouter();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  
  const [anchorEl, setAnchorEl] = useState(null);
  const [mobileMenuAnchor, setMobileMenuAnchor] = useState(null);

  const handleMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleMobileMenuOpen = (event) => {
    setMobileMenuAnchor(event.currentTarget);
  };

  const handleMobileMenuClose = () => {
    setMobileMenuAnchor(null);
  };

  const navigateTo = (path) => {
    router.push(path);
    handleMenuClose();
    handleMobileMenuClose();
  };

  const menuItems = [
    { label: 'Dashboard', path: '/dashboard', icon: <Dashboard /> },
    { label: 'Reminders', path: '/reminders', icon: <NotificationsActive /> },
    { label: 'Reminder Dashboard', path: '/dashboard/reminders', icon: <NotificationsActive /> },
    { label: 'Workspaces', path: '/workspaces', icon: <Workspaces /> },
    { label: 'Settings', path: '/settings', icon: <Settings /> },
  ];

  return (
    <AppBar position="static" elevation={2}>
      <Toolbar>
        <Typography 
          variant="h6" 
          component="div" 
          sx={{ flexGrow: 1, cursor: 'pointer' }}
          onClick={() => navigateTo('/')}
        >
          Skarya.AI
        </Typography>

        {currentWorkspace && (
          <Chip 
            label={currentWorkspace.name} 
            color="primary" 
            variant="outlined"
            sx={{ mr: 2 }}
          />
        )}

        {isMobile ? (
          <>
            <IconButton
              edge="start"
              color="inherit"
              onClick={handleMobileMenuOpen}
            >
              <MenuIcon />
            </IconButton>
            <Menu
              anchorEl={mobileMenuAnchor}
              open={Boolean(mobileMenuAnchor)}
              onClose={handleMobileMenuClose}
            >
              {menuItems.map((item) => (
                <MenuItem 
                  key={item.path}
                  onClick={() => navigateTo(item.path)}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', mr: 1 }}>
                    {item.icon}
                  </Box>
                  {item.label}
                </MenuItem>
              ))}
            </Menu>
          </>
        ) : (
          <Box sx={{ display: 'flex', gap: 1 }}>
            {menuItems.map((item) => (
              <Button
                key={item.path}
                color="inherit"
                onClick={() => navigateTo(item.path)}
                startIcon={item.icon}
                sx={{ 
                  textTransform: 'none',
                  backgroundColor: router.pathname === item.path ? 'rgba(255,255,255,0.1)' : 'transparent'
                }}
              >
                {item.label}
              </Button>
            ))}
          </Box>
        )}

        <IconButton
          color="inherit"
          onClick={handleMenuOpen}
          sx={{ ml: 1 }}
        >
          <AccountCircle />
        </IconButton>
        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
        >
          <MenuItem onClick={() => navigateTo('/profile')}>
            Profile
          </MenuItem>
          <MenuItem onClick={() => navigateTo('/settings')}>
            Settings
          </MenuItem>
          <MenuItem onClick={() => {
            // Clear session and redirect to home
            if (typeof window !== 'undefined') {
              window.sessionStorage.clear();
            }
            router.push('/');
          }}>
            Sign Out
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  );
}
