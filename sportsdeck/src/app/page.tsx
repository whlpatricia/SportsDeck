'use client';

import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Paper from '@mui/material/Paper';
import SportsSoccerIcon from '@mui/icons-material/SportsSoccer';
import Link from 'next/link';

export default function Home() {
  return (
    <Box 
      component="main" 
      sx={{ 
        minHeight: 'calc(100vh - 64px)', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        py: 8,
        bgcolor: 'background.default'
      }}
    >
      <Container maxWidth="md">
        <Paper 
          elevation={0}
          sx={{ 
            p: { xs: 4, md: 8 }, 
            textAlign: 'center',
            borderRadius: 4,
            border: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper'
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 4, color: 'primary.main' }}>
            <SportsSoccerIcon sx={{ fontSize: 80 }} />
          </Box>
          
          <Typography variant="h2" component="h1" gutterBottom fontWeight="800" sx={{ letterSpacing: '-0.02em' }}>
            Welcome to SportsDeck
          </Typography>
          
          <Typography variant="h5" color="text.secondary" sx={{ mb: 6, maxWidth: '600px', mx: 'auto', lineHeight: 1.6 }}>
            The ultimate hub for sports fans. Get real-time updates, participate in polls, and join the conversation.
          </Typography>
          
          <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button 
              component={Link} 
              href="/signup" 
              variant="contained" 
              color="primary" 
              size="large" 
              sx={{ px: 4, py: 1.5, fontSize: '1.1rem' }}
            >
              Get Started
            </Button>
            <Button 
              variant="outlined" 
              color="secondary" 
              size="large" 
              sx={{ px: 4, py: 1.5, fontSize: '1.1rem' }}
            >
              Learn More
            </Button>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}
