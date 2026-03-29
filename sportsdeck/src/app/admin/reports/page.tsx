'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Container, Typography, Box, Paper, CircularProgress, 
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Button, IconButton, Tooltip, Dialog, DialogTitle, DialogContent, 
  DialogActions, Alert, Chip, Divider, List, ListItem, ListItemText,
  Snackbar,
} from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import BlockIcon from '@mui/icons-material/Block';
import { useAuth } from '@/components/AuthProvider';
import { useRouter } from 'next/navigation';

interface Report {
  id: number;
  reason: string;
  createdAt: string;
  reporter: {
    username: string;
  };
  aiScore: number | null;
  aiVerdict: string | null;
}

interface ModerationItem {
  post: {
    id: number;
    authorId: number;
    author: {
        username: string;
    };
    history: Array<{
      content: string;
      title?: string | null;
      createdAt: string;
    }>;
  };
  reportCount: number;
  aiScore: number;
  aiVerdict: string;
}

export default function AdminReportsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<ModerationItem[]>([]);
  const [error, setError] = useState('');
  
  const [selectedItem, setSelectedItem] = useState<ModerationItem | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  
  const [confirmBanOpen, setConfirmBanOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' as 'success' | 'error' });

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/reports?status=pending', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      const data = await res.json();
      if (res.ok) {
        setReports(data.items || []);
      } else {
        setError(data.error || 'Failed to fetch reports');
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
      fetchReports();
    }
  }, [user, authLoading, router, fetchReports]);

  const handleOpenDetail = (item: ModerationItem) => {
    setSelectedItem(item);
    setDetailModalOpen(true);
  };

  const handleAction = async (action: 'approve' | 'dismiss', banUser = false) => {
    if (!selectedItem) return;
    
    setSubmitting(true);
    try {
      const res = await fetch('/api/reports', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ postId: selectedItem.post.id, action })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || `Failed to ${action} reports`);
      }

      if (banUser) {
        const banRes = await fetch(`/api/user/${selectedItem.post.authorId}/ban`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        });
        if (!banRes.ok) {
          const banData = await banRes.json();
          throw new Error(banData.error || 'Post hidden, but failed to ban user');
        }
      }

      setSnackbar({ 
        open: true, 
        message: banUser ? 'Post hidden and user banned' : `Reports ${action}ed successfully`, 
        severity: 'success' 
      });
      
      setDetailModalOpen(false);
      setConfirmBanOpen(false);
      fetchReports();
    } catch (err: any) {
      setSnackbar({ open: true, message: err.message, severity: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  // I realized I need to check GET /api/reports again to see if it supports filtering by postId.
  // And I might need a better way to bulk approve/dismiss.

  if (authLoading || loading) {
    return (
      <Container sx={{ py: 8, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  if (error) {
    return (
      <Container sx={{ py: 8 }}>
        <Alert severity="error">{error}</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" fontWeight="bold" gutterBottom>
        Moderation Queue
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Review reported posts. Items are sorted by AI toxicity score.
      </Typography>

      <TableContainer component={Paper} elevation={2} sx={{ borderRadius: 2 }}>
        <Table>
          <TableHead sx={{ bgcolor: 'action.hover' }}>
            <TableRow>
              <TableCell sx={{ fontWeight: 'bold' }}>Post ID</TableCell>
              <TableCell sx={{ fontWeight: 'bold' }}>Author</TableCell>
              <TableCell sx={{ fontWeight: 'bold' }}>Report Count</TableCell>
              <TableCell sx={{ fontWeight: 'bold' }}>AI Score</TableCell>
              <TableCell sx={{ fontWeight: 'bold' }}>AI Verdict</TableCell>
              <TableCell sx={{ fontWeight: 'bold' }} align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {reports.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                  <Typography variant="body1" color="text.secondary">No pending reports found.</Typography>
                </TableCell>
              </TableRow>
            ) : (
              reports.map((item) => (
                <TableRow key={item.post.id} hover>
                  <TableCell>{item.post.id}</TableCell>
                  <TableCell>{item.post.author?.username}</TableCell>
                  <TableCell>
                    <Chip label={item.reportCount} size="small" color={item.reportCount > 5 ? 'error' : 'default'} />
                  </TableCell>
                  <TableCell>
                    <Typography fontWeight="bold" color={item.aiScore > 7 ? 'error.main' : 'inherit'}>
                      {item.aiScore}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontStyle: 'italic' }}>
                      {item.aiVerdict || 'N/A'}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="View Details">
                      <IconButton onClick={() => handleOpenDetail(item)} color="primary">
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
        <DialogTitle>Report Details - Post #{selectedItem?.post.id}</DialogTitle>
        <DialogContent dividers>
          {selectedItem && (
            <Box>
              <Typography variant="subtitle2" color="primary" gutterBottom>POST CONTENT</Typography>
              <Paper variant="outlined" sx={{ p: 2, mb: 3, bgcolor: 'action.hover' }}>
                {selectedItem.post.history[0]?.title && (
                    <Typography variant="h6" gutterBottom>{selectedItem.post.history[0].title}</Typography>
                )}
                <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                  {selectedItem.post.history[0]?.content}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                  Posted by <strong>{selectedItem.post.author?.username}</strong> on {new Date(selectedItem.post.history[0]?.createdAt).toLocaleString()}
                </Typography>
              </Paper>

              <Typography variant="subtitle2" color="primary" gutterBottom>REPORTS</Typography>
              <Alert severity="info" sx={{ mb: 2 }}>
                This post has been reported {selectedItem.reportCount} times.
                AI Verdict: <strong>{selectedItem.aiVerdict || 'N/A'}</strong> (Score: {selectedItem.aiScore}/10)
              </Alert>
              
              {/* Note: In a real app we'd fetch and list all report reasons here */}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, gap: 1 }}>
          <Button onClick={() => setDetailModalOpen(false)} disabled={submitting}>Cancel</Button>
          <Button 
            startIcon={<CheckCircleIcon />} 
            color="success" 
            variant="outlined"
            onClick={() => handleAction('dismiss')}
            disabled={submitting}
          >
            Ignore Reports
          </Button>
          <Button 
            startIcon={<BlockIcon />} 
            color="error" 
            variant="contained"
            onClick={() => setConfirmBanOpen(true)}
            disabled={submitting}
          >
            Hide Post
          </Button>
        </DialogActions>
      </Dialog>

      {/* Ban Confirmation Modal */}
      <Dialog open={confirmBanOpen} onClose={() => setConfirmBanOpen(false)}>
        <DialogTitle>Action Confirmed: Post Hidden</DialogTitle>
        <DialogContent>
          <Typography variant="body1">
            The post has been hidden. Would you also like to <strong>ban</strong> the user <strong>{selectedItem?.post.author?.username}</strong>?
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Banning will prevent the user from posting and hide all their existing content.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => handleAction('approve', false)} color="inherit">Just Hide Post</Button>
          <Button onClick={() => handleAction('approve', true)} color="error" variant="contained">Hide & Ban User</Button>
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
