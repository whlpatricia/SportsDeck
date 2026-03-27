'use client';

import React, { useState } from 'react';
import { 
  Container, Typography, Box, Paper, TextField, Button, Alert, 
  CircularProgress, Snackbar 
} from '@mui/material';
import { useAuth } from '@/components/AuthProvider';
import GavelIcon from '@mui/icons-material/Gavel';

export default function AppealPage() {
  const { user, loading: authLoading } = useAuth();
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  if (authLoading) {
    return (
      <Container sx={{ py: 8, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  if (!user) {
    return (
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <Alert severity="warning">Please log in to submit an appeal.</Alert>
      </Container>
    );
  }

  if (!user.isBanned) {
    return (
      <Container maxWidth="sm" sx={{ py: 8, textAlign: 'center' }}>
        <Paper elevation={3} sx={{ p: 4, borderRadius: 2 }}>
          <Typography variant="h5" fontWeight="bold" gutterBottom>
            You are not banned!
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Your account is in good standing. No appeal is necessary.
          </Typography>
        </Paper>
      </Container>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;

    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/appeals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ reason })
      });

      const data = await res.json();
      if (res.ok) {
        setSuccess(true);
        setReason('');
      } else {
        setError(data.error || 'Failed to submit appeal');
      }
    } catch (err) {
      setError('An unexpected error occurred');
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ py: 8 }}>
      <Paper elevation={3} sx={{ p: 4, borderRadius: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 3, color: 'error.main' }}>
          <GavelIcon sx={{ fontSize: 40, mr: 2 }} />
          <Typography variant="h4" fontWeight="bold">
            Appeal Your Ban
          </Typography>
        </Box>

        <Typography variant="body1" paragraph>
          We understand that mistakes can happen. If you believe your account was banned in error, please provide a detailed explanation of why you believe the ban should be lifted.
        </Typography>

        {success ? (
          <Alert severity="success" sx={{ mt: 2 }}>
            Your appeal has been submitted successfully. Our administrators will review it shortly.
          </Alert>
        ) : (
          <Box component="form" onSubmit={handleSubmit} sx={{ mt: 3 }}>
            {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}
            
            <TextField
              fullWidth
              multiline
              rows={6}
              variant="outlined"
              label="Reason for Appeal"
              placeholder="Explain why we should unban your account..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={submitting}
              required
            />

            <Button
              type="submit"
              variant="contained"
              color="error"
              size="large"
              fullWidth
              sx={{ mt: 3, py: 1.5, fontWeight: 'bold' }}
              disabled={submitting || !reason.trim()}
            >
              {submitting ? <CircularProgress size={24} color="inherit" /> : 'Submit Appeal'}
            </Button>
          </Box>
        )}
      </Paper>
    </Container>
  );
}
