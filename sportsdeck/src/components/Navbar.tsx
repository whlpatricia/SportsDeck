'use client';

import React from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  Box,
  Switch,
  Tooltip,
  Drawer,
  Stack,
  Avatar,
} from '@mui/material';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SportsSoccerIcon from '@mui/icons-material/SportsSoccer';
import LightModeIcon from '@mui/icons-material/LightMode';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import { useColorMode } from '@/components/ThemeRegistry/ThemeRegistry';
import { useAuth } from '@/components/AuthProvider';

export default function Navbar() {
  const router = useRouter();
  const { toggleColorMode, mode } = useColorMode();
  const { user, logout, loading } = useAuth();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    router.push('/');
    router.refresh();
  };

  const closeMobileMenu = () => setMobileOpen(false);

  const desktopBtnSx = {};
  const mobileBtnSx = { justifyContent: 'flex-start', py: 1, px: 1.5 };

  const navLinks = (isMobile: boolean) => {
    const sx = isMobile ? mobileBtnSx : desktopBtnSx;
    return (
      <>
        {user && (
          <Button fullWidth={isMobile} component={Link} href="/feed" color="inherit" onClick={closeMobileMenu} sx={sx}>
            My Feed
          </Button>
        )}
        <Button fullWidth={isMobile} component={Link} href="/matches" color="inherit" onClick={closeMobileMenu} sx={sx}>
          Matches
        </Button>
        <Button fullWidth={isMobile} component={Link} href="/standings" color="inherit" onClick={closeMobileMenu} sx={sx}>
          Standings
        </Button>
        <Button fullWidth={isMobile} component={Link} href="/threads" color="inherit" onClick={closeMobileMenu} sx={sx}>
          Threads
        </Button>
        <Button fullWidth={isMobile} component={Link} href="/digests" color="inherit" onClick={closeMobileMenu} sx={sx}>
          Digests
        </Button>
        {isMobile && user?.role === 'admin' && (
          <>
            <Button fullWidth component={Link} href="/admin/reports" color="error" onClick={closeMobileMenu} sx={{ ...mobileBtnSx, fontWeight: 'bold' }}>
              Admin Reports
            </Button>
            <Button fullWidth component={Link} href="/admin/appeals" color="error" onClick={closeMobileMenu} sx={{ ...mobileBtnSx, fontWeight: 'bold' }}>
              Admin Appeals
            </Button>
          </>
        )}
      </>
    );
  };

  const adminLinks = user?.role === 'admin' ? (
    <>
      <Button component={Link} href="/admin/reports" color="error" onClick={closeMobileMenu} sx={{ fontWeight: 'bold' }}>
        Admin Reports
      </Button>
      <Button component={Link} href="/admin/appeals" color="error" onClick={closeMobileMenu} sx={{ fontWeight: 'bold' }}>
        Admin Appeals
      </Button>
    </>
  ) : null;

  const authLinks = !loading ? (
    user ? (
      <>
        <Tooltip title="Profile">
          <IconButton component={Link} href={`/user/${user.id}/profile`} color="inherit" onClick={closeMobileMenu} sx={{ p: 0.5 }}>
            <Avatar
              src={user.avatar || undefined}
              alt={user.username || 'Profile'}
              sx={{ width: 32, height: 32, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: '0.875rem', fontWeight: 700 }}
            >
              {(user.username?.charAt(0) ?? 'U').toUpperCase()}
            </Avatar>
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
        <Button component={Link} href="/login" color="inherit" onClick={closeMobileMenu}>
          Login
        </Button>
        <Button component={Link} href="/signup" variant="contained" color="primary" onClick={closeMobileMenu}>
          Sign Up
        </Button>
      </>
    )
  ) : null;

  const drawerBtnSx = { justifyContent: 'flex-start', py: 1, px: 1.5 };

  const mobileProfileLink = !loading && user ? (
    <Button fullWidth component={Link} href={`/user/${user.id}/profile`} color="inherit" onClick={closeMobileMenu} sx={drawerBtnSx}>
      My Profile
    </Button>
  ) : null;

  const mobileGuestLinks = !loading && !user ? (
    <>
      <Button fullWidth component={Link} href="/login" color="inherit" onClick={closeMobileMenu} sx={drawerBtnSx}>
        Login
      </Button>
      <Button fullWidth component={Link} href="/signup" variant="contained" color="primary" onClick={closeMobileMenu}>
        Sign Up
      </Button>
    </>
  ) : null;

  const mobileLogout = !loading && user ? (
    <Button fullWidth color="inherit" onClick={handleLogout} startIcon={<LogoutIcon />} sx={drawerBtnSx}>
      Logout
    </Button>
  ) : null;

  return (
    <AppBar position="sticky" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper', color: 'text.primary' }}>
      {user?.isBanned && (
        <Box sx={{ bgcolor: 'error.main', color: 'white', py: 0.5, px: 2, textAlign: 'center' }}>
          <Typography variant="caption" fontWeight="bold">
            YOUR ACCOUNT IS BANNED. YOU HAVE LIMITED ACCESS.
            <Button component={Link} href="/appeal" size="small" sx={{ color: 'white', ml: 1, textDecoration: 'underline', '&:hover': { bgcolor: 'rgba(255,255,255,0.1)' } }}>
              Appeal Ban
            </Button>
          </Typography>
        </Box>
      )}
      <Toolbar sx={{ gap: 1, minHeight: { xs: 64, sm: 72 } }}>
        <Box component={Link} href="/" sx={{ display: 'flex', alignItems: 'center', textDecoration: 'none', color: 'inherit', minWidth: 0, flexShrink: 0 }}>
          <SportsSoccerIcon sx={{ mr: 1, color: 'primary.main' }} />
          <Typography variant="h6" fontWeight="bold" sx={{ fontSize: { xs: '1rem', sm: '1.25rem' } }}>
            SportsDeck
          </Typography>
        </Box>

        <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 0.5, flex: 1 }}>
          {navLinks(false)}
        </Box>

        <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 2, flexShrink: 0 }}>
          {adminLinks}
          <IconButton color="inherit" onClick={toggleColorMode} aria-label="Toggle color mode">
            {mode === 'light' ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
          </IconButton>
          {authLinks}
        </Box>

        <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', gap: 0.5, ml: 'auto' }}>
          <IconButton color="inherit" onClick={toggleColorMode} aria-label="Toggle color mode">
            {mode === 'light' ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
          </IconButton>
          <IconButton color="inherit" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
            <MenuIcon />
          </IconButton>
        </Box>
      </Toolbar>

      <Drawer anchor="right" open={mobileOpen} onClose={closeMobileMenu}>
        <Stack sx={{ width: 280, p: 2.5 }}>
          <Box component={Link} href="/" onClick={closeMobileMenu} sx={{ display: 'flex', alignItems: 'center', textDecoration: 'none', color: 'inherit', mb: 1.5 }}>
            <SportsSoccerIcon sx={{ mr: 1, color: 'primary.main' }} />
            <Typography variant="h6" fontWeight={700}>
              SportsDeck
            </Typography>
          </Box>
          {navLinks(true)}
          {mobileProfileLink}
          {mobileGuestLinks}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1.5, py: 1, mt: 0.5 }}>
            <Typography variant="body2">Dark Mode</Typography>
            <Switch size="small" checked={mode === 'dark'} onChange={toggleColorMode} color="primary" />
          </Box>
          {mobileLogout}
        </Stack>
      </Drawer>
    </AppBar>
  );
}
