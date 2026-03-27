'use client';

import React, { useState } from 'react';
import { 
  Dialog, DialogTitle, DialogContent, DialogActions, 
  Button, TextField, Typography, Alert, CircularProgress 
} from '@mui/material';

interface ReportModalProps {
  postId: number;
  open: boolean;
  onClose: () => void;
}

export default function ReportModal({ postId, open, onClose }: ReportModalProps) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    if (!reason.trim()) return;
    
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ postId, reason })
      });

      const data = await res.json();

      if (res.ok) {
        setSuccess(true);
        setTimeout(() => {
          handleClose();
        }, 2000);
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
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
      <DialogTitle>Report Content</DialogTitle>
      <DialogContent dividers>
        {success ? (
          <Alert severity="success">Report submitted successfully. Thank you for helping keep our community safe.</Alert>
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
