'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Container, Typography, Box, Paper, CircularProgress, 
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Button, IconButton, Tooltip, Dialog, DialogTitle, DialogContent, 
  DialogActions, Alert, Chip, Divider, Snackbar
} from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import { useAuth } from '@/components/AuthProvider';
import { useRouter } from 'next/navigation';

interface Appeal {
  id: number;
  reason: string;
  status: 'pending' | 'approved' | 'dismissed';
  createdAt: string;
  userId: number;
  user: {
    username: string;
    email: string;
  };
}

export default function AdminAppealsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [appeals, setAppeals] = useState<Appeal[]>([]);
  const [error, setError] = useState('');
  
  const [selectedAppeal, setSelectedAppeal] = useState<Appeal | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  
  const [submitting, setSubmitting] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' as 'success' | 'error' });

  const fetchAppeals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/appeals?status=pending', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      const data = await res.json();
      if (res.ok) {
        setAppeals(data.data || []);
      } else {
        setError(data.error || 'Failed to fetch appeals');
      }
    } catch (err) {
      setError('An unexpected error occurred');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && (!user || user.role !== 'admin')) {
      router.push('/');
      return;
    }
    if (user?.role === 'admin') {
      fetchAppeals();
    }
  }, [user, authLoading, router, fetchAppeals]);

  const handleOpenDetail = async (appeal: Appeal) => {
    try {
        const res = await fetch(`/api/appeals/${appeal.id}`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        const data = await res.json();
        if (res.ok) {
            setSelectedAppeal(data);
            setDetailModalOpen(true);
        } else {
            setSnackbar({ open: true, message: data.error || 'Failed to fetch appeal details', severity: 'error' });
        }
    } catch (e) {
        console.error(e);
    }
  };

  const handleAction = async (action: 'approve' | 'dismiss') => {
    if (!selectedAppeal) return;
    
    setSubmitting(true);
    try {
      const res = await fetch(`/api/appeals/${selectedAppeal.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ action })
      });

      if (res.ok) {
        setSnackbar({ 
          open: true, 
          message: action === 'approve' ? 'User unbanned and content restored' : 'Appeal rejected', 
          severity: 'success' 
        });
        setDetailModalOpen(false);
        fetchAppeals();
      } else {
        const data = await res.json();
        throw new Error(data.error || 'Failed to process appeal');
      }
    } catch (err: any) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <Container sx={{ py: 8, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" fontWeight="bold" gutterBottom>
        Ban Appeals
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Review appeals from banned users.
      </Typography>

      <TableContainer component={Paper} elevation={2} sx={{ borderRadius: 2 }}>
        <Table>
          <TableHead sx={{ bgcolor: 'action.hover' }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 'bold' }}>Appeal ID</TableCell>
              <TableCell sx={{ fontWeight: 'bold' }}>User</TableCell>
              <TableCell sx={{ fontWeight: 'bold' }}>Date Submitted</TableCell>
              <TableCell sx={{ fontWeight: 'bold' }}>Status</TableCell>
              <TableCell sx={{ fontWeight: 'bold' }} align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {appeals.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                  <Typography variant="body1" color="text.secondary">No pending appeals.</Typography>
                </TableCell>
              </TableRow>
            ) : (
              appeals.map((appeal) => (
                <TableRow key={appeal.id} hover>
                  <TableCell>{appeal.id}</TableCell>
                  <TableCell>{appeal.user?.username}</TableCell>
                  <TableCell>{new Date(appeal.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Chip label={appeal.status.toUpperCase()} size="small" color="warning" />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="View Details">
                      <IconButton onClick={() => handleOpenDetail(appeal)} color="primary">
                        <VisibilityIcon />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Detail Modal */}
      <Dialog open={detailModalOpen} onClose={() => setDetailModalOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Appeal Review - {selectedAppeal?.user?.username}</DialogTitle>
        <DialogContent dividers>
          {selectedAppeal && (
            <Box>
              <Typography variant="subtitle2" color="primary" gutterBottom>REASON FOR APPEAL</Typography>
              <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: 'action.hover' }}>
                <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                  {selectedAppeal.reason}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                  Submitted on {new Date(selectedAppeal.createdAt).toLocaleString()}
                </Typography>
              </Paper>

              <Typography variant="subtitle2" color="primary" gutterBottom>USER INFO</Typography>
              <Typography variant="body2" gutterBottom>
                <strong>Username:</strong> {selectedAppeal.user?.username}<br />
                <strong>Email:</strong> {selectedAppeal.user?.email}<br />
                <strong>User ID:</strong> {selectedAppeal.userId}
              </Typography>
              
              {/* Note: In a real app we'd show history of reports/bans here */}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button onClick={() => setDetailModalOpen(false)} disabled={submitting}>Cancel</Button>
          <Button 
            startIcon={<CancelIcon />} 
            color="error" 
            variant="outlined"
            onClick={() => handleAction('dismiss')}
            disabled={submitting}
          >
            Reject Appeal
          </Button>
          <Button 
            startIcon={<CheckCircleIcon />} 
            color="success" 
            variant="contained"
            onClick={() => handleAction('approve')}
            disabled={submitting}
          >
            Accept & Unban
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar 
        open={snackbar.open} 
        autoHideDuration={6000} 
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert severity={snackbar.severity} variant="filled">{snackbar.message}</Alert>
      </Snackbar>
    </Container>
  );
}
