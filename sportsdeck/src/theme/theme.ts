import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    mode: 'light', // Can be toggled to 'dark' later or dynamically based on user preference
    primary: {
      main: '#10b981', // Emerald 500 - a nice sporty green
    },
    secondary: {
      main: '#3b82f6', // Blue 500
    },
  },
  typography: {
    fontFamily: 'var(--font-geist-sans), sans-serif', // Aligning with the font set in layout.tsx
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none', // More modern look
          borderRadius: '8px',
        },
      },
    },
  },
});

export default theme;
