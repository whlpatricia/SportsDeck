'use client';

import React, { useState, useEffect } from 'react';
import { 
  Container, Typography, Box, Paper, CircularProgress, Avatar, Chip, Tooltip, Button, TextField,
  Dialog, DialogTitle, DialogContent, DialogActions, Collapse, IconButton, Alert
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import EditIcon from '@mui/icons-material/Edit';
import PollIcon from '@mui/icons-material/Poll';
import FlagIcon from '@mui/icons-material/Flag';
import DeleteIcon from '@mui/icons-material/Delete';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import CommentNode from '@/components/CommentNode';
import HistoryTimeline from '@/components/HistoryTimeline';
import FollowButton from '@/components/FollowButton';
import ReportModal from '@/components/ReportModal';
import PollWidget from '@/components/PollWidget';

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString(undefined, { 
    year: 'numeric', month: 'short', day: 'numeric', 
    hour: '2-digit', minute:'2-digit' 
  });
};

export default function PostDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, authFetch } = useAuth();
  const postId = params.postId;

  const [post, setPost] = useState<any>(null);
  const [replies, setReplies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Reply state
  const [replyContent, setReplyContent] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  // Edit Post State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [submittingEdit, setSubmittingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  // Translation State
  const [isTranslated, setIsTranslated] = useState(false);
  const [translatedContent, setTranslatedContent] = useState<{title: string | null, content: string} | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [previewVersion, setPreviewVersion] = useState<any>(null);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Poll State
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollDeadline, setPollDeadline] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [submittingPoll, setSubmittingPoll] = useState(false);

  const handleTranslate = async () => {
    if (isTranslated) {
      setIsTranslated(false);
      return;
    }

    if (translatedContent) {
      setIsTranslated(true);
      return;
    }

    setIsTranslating(true);
    try {
      const res = await fetch(`/api/posts/${post.id}/translation`);
      const data = await res.json();
      if (res.ok && data.translation) {
        setTranslatedContent(data.translation);
        setIsTranslated(true);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsTranslating(false);
    }
  };

  const fetchPostAndReplies = async () => {
    try {
      const [postRes, repliesRes] = await Promise.all([
        authFetch(`/api/posts/${postId}`),
        authFetch(`/api/posts/${postId}/comments`)
      ]);

      const postData = await postRes.json();
      const repliesData = await repliesRes.json();
      
      if (!postRes.ok) throw new Error(postData.error || 'Failed to load post');
      if (!repliesRes.ok) throw new Error(repliesData.error || 'Failed to load replies');

      // The backend GET /api/posts/[postId] does not include the author info by default in your current endpoint.
      // We'll need to fetch the author from the replies or if the endpoint was updated.
      // For now, we rely on what the endpoint returns.

      setPost(postData.post);
      setReplies(repliesData.data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (postId) {
      fetchPostAndReplies();
    }
  }, [postId]);

  if (loading) {
    return (
      <Container maxWidth="md" sx={{ py: 8, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  if (error || !post) {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Typography variant="h5" color="error">{error || 'Post not found'}</Typography>
        <Button startIcon={<ArrowBackIcon />} onClick={() => router.back()} sx={{ mt: 2 }}>
          Go Back
        </Button>
      </Container>
    );
  }

  const history = post.history?.[0];
  const isOwner = user && user.id === post.authorId;

  const submitReply = async () => {
    if (!replyContent.trim()) return;
    setSubmittingReply(true);
    try {
      const res = await fetch(`/api/posts/${post.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ content: replyContent })
      });
      if (res.ok) {
        setReplyContent('');
        fetchPostAndReplies();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleEditSubmit = async () => {
    if (!editContent.trim()) return;
    setSubmittingEdit(true);
    setEditError('');
    try {
      const res = await fetch(`/api/posts/${post.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ content: editContent })
      });
      const data = await res.json();
      if (res.ok) {
        setEditModalOpen(false);
        fetchPostAndReplies(); 
      } else {
        setEditError(data.error + (data.reason ? ` Reason: ${data.reason}` : ''));
      }
    } catch (e) {
      setEditError('An unexpected error occurred.');
      console.error(e);
    } finally {
      setSubmittingEdit(false);
    }
  };

  const openEditModal = () => {
    setEditContent(history?.content || '');
    setEditError('');
    setEditModalOpen(true);
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/posts/${post.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (res.ok) {
        router.back();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDeleting(false);
      setDeleteConfirmOpen(false);
    }
  };

  const handlePollSubmit = async () => {
    const validOptions = pollOptions.filter(o => o.trim() !== '');
    if (!pollQuestion.trim() || !pollDeadline || validOptions.length < 2) return;
    
    setSubmittingPoll(true);
    try {
      const res = await fetch(`/api/posts/${post.id}/polls`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ 
          question: pollQuestion, 
          deadline: new Date(pollDeadline).toISOString(),
          options: validOptions
        })
      });
      if (res.ok) {
        setPollModalOpen(false);
        setPollQuestion('');
        setPollDeadline('');
        setPollOptions(['', '']);
        fetchPostAndReplies();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmittingPoll(false);
    }
  };

  const addPollOption = () => {
    if (pollOptions.length < 15) {
      setPollOptions([...pollOptions, '']);
    }
  };

  const updatePollOption = (index: number, value: string) => {
    const newOptions = [...pollOptions];
    newOptions[index] = value;
    setPollOptions(newOptions);
  };

  return (
    <Container maxWidth="md" sx={{ py: { xs: 2.5, sm: 4 }, px: { xs: 2, sm: 3 } }}>
      <Button 
        startIcon={<ArrowBackIcon />} 
        onClick={() => router.back()} 
        sx={{ mb: 3 }}
        color="inherit"
      >
        Go Back
      </Button>
      
      <Paper elevation={2} sx={{ p: { xs: 2, sm: 4 }, mb: 4, borderRadius: 2, borderLeft: '4px solid', borderColor: 'primary.main' }}>
        <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', gap: 1.5, mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 2 }, minWidth: 0, flex: 1 }}>
            <Avatar 
              src={post.author?.avatar} 
              alt={post.author?.username} 
              sx={{ width: 48, height: 48, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: '1.1rem', fontWeight: 700, cursor: 'pointer' }}
              onClick={() => router.push(`/user/${post.authorId}/profile`)}
            >
              {(post.author?.username?.charAt(0) ?? '?').toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                <Typography 
                  variant="subtitle1" 
                  fontWeight="bold"
                  sx={{ 
                    cursor: 'pointer',
                    '&:hover': { color: 'primary.main', textDecoration: 'underline' }
                  }}
                  onClick={() => router.push(`/user/${post.authorId}/profile`)}
                >
                  {post.author?.username}
                </Typography>
                <FollowButton targetUserId={post.authorId} />
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary', mt: 0.5, flexWrap: 'wrap' }}>
                <AccessTimeIcon sx={{ fontSize: 16 }} />
                <Typography variant="caption">
                  {formatDate(post.createdAt)}
                </Typography>
              </Box>
            </Box>
          </Box>
          
          {isOwner && (
            <Box sx={{ flexShrink: 0 }}>
              <Tooltip title="Edit Comment">
                <IconButton onClick={openEditModal}><EditIcon /></IconButton>
              </Tooltip>
              <Tooltip title="Add Poll">
                <IconButton onClick={() => setPollModalOpen(true)}><PollIcon /></IconButton>
              </Tooltip>
              <Tooltip title="Delete Comment">
                <IconButton onClick={() => setDeleteConfirmOpen(true)} color="error">
                  <DeleteIcon />
                </IconButton>
              </Tooltip>
            </Box>
          )}

          {post.isModerated ? (
            <Box sx={{ flexShrink: 0 }}>
              <Chip label="Moderated" color="error" size="small" sx={{ fontWeight: 700, fontSize: '0.7rem', height: 20 }} />
            </Box>
          ) : (!isOwner && user && (
            <Box sx={{ flexShrink: 0 }}>
              <Tooltip title="Report Post">
                <IconButton onClick={() => setReportModalOpen(true)} color="error">
                  <FlagIcon />
                </IconButton>
              </Tooltip>
            </Box>
          ))}
        </Box>

        <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap', mb: 4, lineHeight: 1.6, fontSize: '1.1rem' }}>
          {previewVersion 
            ? previewVersion.content 
            : (isTranslated && translatedContent ? translatedContent.content : history?.content)}
        </Typography>

        {post.polls && post.polls.length > 0 && (
          <Box sx={{ mb: 3 }}>
            {post.polls.map((poll: any) => (
              <PollWidget 
                key={poll.id} 
                poll={poll} 
                onVoteSuccess={fetchPostAndReplies} 
              />
            ))}
          </Box>
        )}

        {historyOpen && (
          <HistoryTimeline 
            postId={post.id} 
            onVersionSelect={(v) => setPreviewVersion(v)} 
            onClose={() => {
              setHistoryOpen(false);
              setPreviewVersion(null);
            }} 
          />
        )}

        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
          <Button 
            variant="outlined" 
            size="small" 
            onClick={handleTranslate}
            disabled={isTranslating}
          >
            {isTranslating ? <CircularProgress size={16} /> : (isTranslated ? 'See Original' : 'Translate')}
          </Button>

          <Button 
            variant="outlined" 
            size="small" 
            onClick={() => {
              setHistoryOpen(!historyOpen);
              if (historyOpen) setPreviewVersion(null);
            }}
          >
            {historyOpen ? 'Close History' : 'View History'}
          </Button>
        </Box>

        <Button 
          variant="text" 
          onClick={() => router.push(`/threads/${post.threadId}`)}
          sx={{ mt: 2, display: 'block' }}
        >
          View Full Thread Context →
        </Button>
      </Paper>

      {/* Main Reply Box */}
      {user && (
        <Paper elevation={1} sx={{ p: 3, mb: 4, borderRadius: 2 }}>
          <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 2 }}>Add a Reply</Typography>
          <TextField 
            fullWidth 
            multiline 
            minRows={1} 
            maxRows={4} 
            variant="outlined"
            placeholder="Write a reply..."
            value={replyContent}
            onChange={e => setReplyContent(e.target.value)}
            sx={{ mb: 2 }}
          />
          <Collapse in={replyContent.trim().length > 0 || submittingReply}>
            <Box sx={{ display: 'flex', justifyContent: { xs: 'stretch', sm: 'flex-end' } }}>
              <Button 
                variant="contained" 
                onClick={submitReply} 
                disabled={submittingReply || !replyContent.trim()}
                sx={{ width: { xs: '100%', sm: 'auto' } }}
              >
                {submittingReply ? 'Posting...' : 'Post Reply'}
              </Button>
            </Box>
          </Collapse>
        </Paper>
      )}

      <Typography variant="h6" fontWeight="bold" sx={{ mb: 2 }}>
        Replies
      </Typography>

      {/* Render sub-comments */}
      {replies.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No replies yet.
        </Typography>
      ) : (
        <Box>
          {replies.map((comment: any) => (
             <CommentNode key={comment.id} comment={comment} onReplySuccess={fetchPostAndReplies} />
          ))}
        </Box>
      )}

      {/* Edit Modal */}
      <Dialog open={editModalOpen} onClose={() => setEditModalOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Edit Comment</DialogTitle>
        <DialogContent dividers>
          {editError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {editError}
            </Alert>
          )}
          <TextField 
            label="Content" fullWidth multiline rows={6} variant="outlined" sx={{ mt: 1 }}
            value={editContent} onChange={e => setEditContent(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditModalOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleEditSubmit} disabled={submittingEdit || !editContent.trim()}>
            {submittingEdit ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>

      <ReportModal 
        postId={Number(postId)} 
        open={reportModalOpen} 
        onClose={() => setReportModalOpen(false)} 
      />

      <Dialog open={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)}>
        <DialogTitle>Delete Post?</DialogTitle>
        <DialogContent>
          <Typography>Are you sure you want to delete this post? This action cannot be undone.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)} disabled={deleting}>Cancel</Button>
          <Button onClick={handleDelete} color="error" variant="contained" disabled={deleting}>
            {deleting ? <CircularProgress size={24} color="inherit" /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add Poll Modal */}
      <Dialog open={pollModalOpen} onClose={() => setPollModalOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Create a Poll</DialogTitle>
        <DialogContent dividers>
          <TextField 
            label="Question" fullWidth variant="outlined" sx={{ mb: 2, mt: 1 }}
            value={pollQuestion} onChange={e => setPollQuestion(e.target.value)}
          />
          <TextField 
            label="Deadline" type="datetime-local" fullWidth variant="outlined" sx={{ mb: 3 }}
            InputLabelProps={{ shrink: true }}
            value={pollDeadline} onChange={e => setPollDeadline(e.target.value)}
          />
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Options</Typography>
          {pollOptions.map((opt, idx) => (
            <TextField 
              key={idx} label={`Option ${idx + 1}`} size="small" fullWidth variant="outlined" sx={{ mb: 1 }}
              value={opt} onChange={e => updatePollOption(idx, e.target.value)}
            />
          ))}
          {pollOptions.length < 15 && (
            <Button size="small" onClick={addPollOption} sx={{ mt: 1 }}>+ Add Option</Button>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPollModalOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handlePollSubmit} disabled={submittingPoll || !pollQuestion.trim() || !pollDeadline || pollOptions.filter(o => o.trim()).length < 2}>
            Create Poll
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

