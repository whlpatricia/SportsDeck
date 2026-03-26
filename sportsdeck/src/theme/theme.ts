import { createTheme, PaletteMode } from '@mui/material/styles';

export const getTheme = (mode: PaletteMode) => createTheme({
  palette: {
    mode,
    primary: {
      main: '#10b981', // Emerald 500 - a nice sporty green
    },
    secondary: {
      main: '#3b82f6', // Blue 500
    },
    background: {
      default: mode === 'light' ? '#f8fafc' : '#0f172a',
      paper: mode === 'light' ? '#ffffff' : '#1e293b',
    },
  },
  typography: {
    fontFamily: 'var(--font-geist-sans), sans-serif',
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: '8px',
        },
      },
    },
    MuiTextField: {
      defaultProps: {
        variant: 'outlined',
        fullWidth: true,
        margin: 'normal',
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: '12px',
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: '8px',
        },
        standardError: ({ theme }: { theme: any }) => ({
          ...(theme.palette.mode === 'dark' && {
            backgroundColor: 'rgba(239, 68, 68, 0.2)', 
            color: '#fca5a5',
            border: '1px solid rgba(239, 68, 68, 0.5)',
          }),
        }),
      },
    },
  },
});

const theme = getTheme('light');
export default theme;
