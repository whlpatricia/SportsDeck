'use client';

import React from 'react';
import { AppBar, Toolbar, Typography, Button, IconButton, Box, useTheme, Switch, Tooltip } from '@mui/material';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SportsSoccerIcon from '@mui/icons-material/SportsSoccer';
import LightModeIcon from '@mui/icons-material/LightMode';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LogoutIcon from '@mui/icons-material/Logout';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import { useColorMode } from '@/components/ThemeRegistry/ThemeRegistry';
import { useAuth } from '@/components/AuthProvider';

export default function Navbar() {
  const theme = useTheme();
  const router = useRouter();
  const { toggleColorMode, mode } = useColorMode();
  const { user, logout, loading } = useAuth();

  const handleLogout = () => {
    logout();
    router.push('/');
    router.refresh();
  };

  return (
    <AppBar position="sticky" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper', color: 'text.primary' }}>
      <Toolbar sx={{ justifyContent: 'space-between' }}>
        <Box component={Link} href="/" sx={{ display: 'flex', alignItems: 'center', textDecoration: 'none', color: 'inherit' }}>
          <SportsSoccerIcon sx={{ mr: 1, color: 'primary.main' }} />
          <Typography variant="h6" fontWeight="bold">
            SportsDeck
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Button component={Link} href="/threads" color="inherit">
            Threads
          </Button>
          <Button component={Link} href="/digests" color="inherit">
            Digests
          </Button>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            {mode === 'light' ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
            <Switch
              size="small"
              checked={mode === 'dark'}
              onChange={toggleColorMode}
              color="primary"
            />
          </Box>

          {!loading && (
            user ? (
              <>
                <Tooltip title="Profile">
                  <IconButton component={Link} href={`/user/${user.id}/profile`} color="inherit">
                    <AccountCircleIcon />
                  </IconButton>
                </Tooltip>
                <Button
                  variant="outlined"
                  color="inherit"
                  onClick={handleLogout}
                  startIcon={<LogoutIcon />}
                  size="small"
                >
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Button component={Link} href="/login" color="inherit">
                  Login
                </Button>
                <Button component={Link} href="/signup" variant="contained" color="primary">
                  Sign Up
                </Button>
              </>
            )
          )}
        </Box>
      </Toolbar>
    </AppBar>
  );
}
