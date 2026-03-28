'use client';

import React, { useState } from 'react';
import { 
  Dialog, DialogTitle, DialogContent, DialogActions, 
  Button, TextField, Typography, Alert, CircularProgress 
} from '@mui/material';
import { useAuth } from '@/components/AuthProvider';

interface ReportModalProps {
  postId: number;
  open: boolean;
  onClose: () => void;
}

export default function ReportModal({ postId, open, onClose }: ReportModalProps) {
  const { authFetch } = useAuth();
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const handleSubmit = async () => {
    if (!reason.trim()) return;

    setSubmitting(true);
    setError('');
    try {
      const res = await authFetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ postId, reason })
      });

      const data = await res.json();

      if (res.ok) {
        setSuccess(true);
        setSuccessMessage('Report submitted successfully. Thank you for helping keep our community safe.');
        setTimeout(() => {
          handleClose();
        }, 2000);
      } else if (res.status === 409) {
        // Already reported
        setSuccess(true);
        setSuccessMessage(data.error || 'You have already reported this content.');
        setTimeout(() => {
          handleClose();
        }, 3000);
      } else {
        setError(data.error || 'Failed to submit report');
      }
    } catch (err) {
      setError('An unexpected error occurred');
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setReason('');
    setError('');
    setSuccess(false);
    setSuccessMessage('');
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
      <DialogTitle>Report Content</DialogTitle>
      <DialogContent dividers>
        {success ? (
          <Alert severity="success">{successMessage}</Alert>
        ) : (
          <>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Please provide a reason for reporting this content. Our moderators will review it shortly.
            </Typography>
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <TextField
              fullWidth
              multiline
              rows={4}
              variant="outlined"
              placeholder="Explain why you are reporting this..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              sx={{ mt: 1 }}
              autoFocus
            />
          </>
        )}
      </DialogContent>
      {!success && (
        <DialogActions>
          <Button onClick={handleClose} disabled={submitting}>Cancel</Button>
          <Button 
            variant="contained" 
            color="error" 
            onClick={handleSubmit} 
            disabled={submitting || !reason.trim()}
          >
            {submitting ? <CircularProgress size={24} color="inherit" /> : 'Submit Report'}
          </Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
