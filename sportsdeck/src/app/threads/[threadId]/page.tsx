'use client';

import React, { useState, useEffect } from 'react';
import { 
  Container, Typography, Box, Paper, CircularProgress, Avatar, Chip, Tooltip, Button, TextField,
  Dialog, DialogTitle, DialogContent, DialogActions, Alert, Collapse, IconButton
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import EditIcon from '@mui/icons-material/Edit';
import PollIcon from '@mui/icons-material/Poll';
import ReplyIcon from '@mui/icons-material/Reply';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import CommentNode from '@/components/CommentNode';

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString(undefined, { 
    year: 'numeric', month: 'short', day: 'numeric', 
    hour: '2-digit', minute:'2-digit' 
  });
};

export default function ThreadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const threadId = params.threadId;

  const [thread, setThread] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Main Reply State
  const [mainReply, setMainReply] = useState('');
  const [submittingMainReply, setSubmittingMainReply] = useState(false);

  // Edit Post State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // Poll State
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollDeadline, setPollDeadline] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [submittingPoll, setSubmittingPoll] = useState(false);

  const fetchThread = async () => {
    try {
      const res = await fetch(`/api/threads/${threadId}`);
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load thread');
      }
      
      setThread(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (threadId) {
      fetchThread();
    }
  }, [threadId]);

  if (loading) {
    return (
      <Container maxWidth="md" sx={{ py: 8, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress />
      </Container>
    );
  }

  if (error || !thread) {
    return (
      <Container maxWidth="md" sx={{ py: 8 }}>
        <Typography variant="h5" color="error">{error || 'Thread not found'}</Typography>
        <Button startIcon={<ArrowBackIcon />} onClick={() => router.push('/threads')} sx={{ mt: 2 }}>
          Back to Threads
        </Button>
      </Container>
    );
  }

  const mainPost = thread.mainPost;
  const history = mainPost.history[0];
  const author = mainPost.author;
  const polls = mainPost.polls || [];
  const isOwner = user && user.id === mainPost.authorId;
  const isDigest = thread.tags?.some((tag: any) => tag.name.toLowerCase() === 'daily digest');

  const submitMainReply = async () => {
    if (!mainReply.trim()) return;
    setSubmittingMainReply(true);
    try {
      const res = await fetch(`/api/posts/${mainPost.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ content: mainReply })
      });
      if (res.ok) {
        setMainReply('');
        fetchThread(); // Refresh main thread to get new top-level comment
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmittingMainReply(false);
    }
  };

  const handleEditSubmit = async () => {
    if (!editTitle.trim() || !editContent.trim()) return;
    setSubmittingEdit(true);
    try {
      const res = await fetch(`/api/posts/${mainPost.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ title: editTitle, content: editContent })
      });
      if (res.ok) {
        setEditModalOpen(false);
        fetchThread(); // Refresh to see updated content
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handlePollSubmit = async () => {
    const validOptions = pollOptions.filter(o => o.trim() !== '');
    if (!pollQuestion.trim() || !pollDeadline || validOptions.length < 2) return;
    
    setSubmittingPoll(true);
    try {
      const res = await fetch(`/api/posts/${mainPost.id}/polls`, {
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
        fetchThread(); // Refresh to see the new poll
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmittingPoll(false);
    }
  };

  const openEditModal = () => {
    setEditTitle(history.title || '');
    setEditContent(history.content || '');
    setEditModalOpen(true);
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
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Button 
        startIcon={<ArrowBackIcon />} 
        onClick={() => router.push('/threads')} 
        sx={{ mb: 3 }}
        color="inherit"
      >
        Back to Discussions
      </Button>
      
      <Paper elevation={2} sx={{ p: 4, mb: 4, borderRadius: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar src={author?.avatar} alt={author?.username} sx={{ width: 56, height: 56 }}>
              {author?.username?.charAt(0).toUpperCase()}
            </Avatar>
            <Box>
              <Typography variant="subtitle1" fontWeight="bold">
                {author?.username}
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', color: 'text.secondary' }}>
                <AccessTimeIcon sx={{ fontSize: 16, mr: 0.5 }} />
                <Typography variant="caption">
                  {formatDate(mainPost.createdAt)}
                </Typography>
              </Box>
            </Box>
          </Box>
          
          {isOwner && (
            <Box>
              <Tooltip title="Edit Post">
                <IconButton onClick={openEditModal}><EditIcon /></IconButton>
              </Tooltip>
              <Tooltip title="Add Poll">
                <IconButton onClick={() => setPollModalOpen(true)}><PollIcon /></IconButton>
              </Tooltip>
            </Box>
          )}
        </Box>

        <Typography variant="h4" fontWeight="bold" gutterBottom>
          {history?.title}
        </Typography>

        <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap', mb: 4, lineHeight: 1.6 }}>
          {history?.content}
        </Typography>

        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 3 }}>
          {thread.tags?.map((tag: any) => (
            <Chip key={tag.id} label={tag.name} variant="outlined" />
          ))}
        </Box>

        {/* Existing Polls */}
        {polls.length > 0 && (
          <Box sx={{ mt: 3, p: 2, bgcolor: 'background.default', borderRadius: 2 }}>
            <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 2 }}>Polls</Typography>
            {polls.map((poll: any) => (
              <Paper key={poll.id} variant="outlined" sx={{ p: 2, mb: 2 }}>
                <Typography fontWeight="bold" gutterBottom>{poll.question}</Typography>
                <Typography variant="caption" color="text.secondary" display="block" gutterBottom>
                  Ends: {formatDate(poll.deadline)}
                </Typography>
                {/* Note: Voting mechanism isn't fully built in this view yet, but we display the question */}
                <Typography variant="body2" color="text.secondary">
                  (Voting view to be implemented)
                </Typography>
              </Paper>
            ))}
          </Box>
        )}

      </Paper>

      {/* Main Reply Box */}
      {user && !isDigest && (
        <Paper elevation={1} sx={{ p: 3, mb: 4, borderRadius: 2 }}>
          <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 2 }}>Add a Comment</Typography>
          <TextField 
            fullWidth 
            multiline 
            minRows={1} 
            maxRows={4} 
            variant="outlined"
            placeholder="What are your thoughts?"
            value={mainReply}
            onChange={e => setMainReply(e.target.value)}
            sx={{ mb: 2 }}
          />
          <Collapse in={mainReply.trim().length > 0 || submittingMainReply}>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button 
                variant="contained" 
                onClick={submitMainReply} 
                disabled={submittingMainReply || !mainReply.trim()}
              >
                {submittingMainReply ? 'Posting...' : 'Post Comment'}
              </Button>
            </Box>
          </Collapse>
        </Paper>
      )}

      {!isDigest && (
        <Typography variant="h6" fontWeight="bold" sx={{ mb: 2 }}>
          Replies
        </Typography>
      )}

      {/* Render top-level comments */}
      {thread.comments?.data?.length === 0 ? (
        !isDigest && (
          <Typography variant="body2" color="text.secondary">
            No replies yet. Be the first to join the discussion!
          </Typography>
        )
      ) : (
        <Box>
          {thread.comments?.data?.map((comment: any) => (
             <CommentNode key={comment.id} comment={comment} onReplySuccess={fetchThread} isDigest={isDigest} />
          ))}
        </Box>
      )}

      {/* Edit Modal */}
      <Dialog open={editModalOpen} onClose={() => setEditModalOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Edit Post</DialogTitle>
        <DialogContent dividers>
          <TextField 
            label="Title" fullWidth variant="outlined" sx={{ mb: 2, mt: 1 }}
            value={editTitle} onChange={e => setEditTitle(e.target.value)}
          />
          <TextField 
            label="Content" fullWidth multiline rows={6} variant="outlined"
            value={editContent} onChange={e => setEditContent(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditModalOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleEditSubmit} disabled={submittingEdit || !editTitle.trim() || !editContent.trim()}>
            Save Changes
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
