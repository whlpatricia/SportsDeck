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
import FlagIcon from '@mui/icons-material/Flag';
import DeleteIcon from '@mui/icons-material/Delete';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import SentimentSatisfiedAltIcon from '@mui/icons-material/SentimentSatisfiedAlt';
import SentimentVeryDissatisfiedIcon from '@mui/icons-material/SentimentVeryDissatisfied';
import SentimentNeutralIcon from '@mui/icons-material/SentimentNeutral';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import PollWidget from '@/components/PollWidget';
import CommentNode from '@/components/CommentNode';
import HistoryTimeline from '@/components/HistoryTimeline';
import FollowButton from '@/components/FollowButton';
import ReportModal from '@/components/ReportModal';

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString(undefined, { 
    year: 'numeric', month: 'short', day: 'numeric', 
    hour: '2-digit', minute:'2-digit' 
  });
};

const renderSentimentIcon = (sentiment: string | null) => {
  switch (sentiment?.toUpperCase()) {
    case 'POSITIVE':
      return <SentimentSatisfiedAltIcon sx={{ color: 'success.main' }} />;
    case 'NEGATIVE':
      return <SentimentVeryDissatisfiedIcon sx={{ color: 'error.main' }} />;
    case 'NEUTRAL':
    default:
      return <SentimentNeutralIcon sx={{ color: 'text.secondary' }} />;
  }
};

export default function ThreadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, authFetch } = useAuth();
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
  const [editError, setEditError] = useState('');

  // Poll State
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollDeadline, setPollDeadline] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [submittingPoll, setSubmittingPoll] = useState(false);

  // Translation State
  const [isTranslated, setIsTranslated] = useState(false);
  const [translatedContent, setTranslatedContent] = useState<{title: string | null, content: string} | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [previewVersion, setPreviewVersion] = useState<any>(null);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
      const res = await fetch(`/api/posts/${mainPost.id}/translation`);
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

  const fetchThread = async () => {
    try {
      const res = await authFetch(`/api/threads/${threadId}`);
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
      <Box component="main" sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !thread) {
    return (
      <Box component="main" sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default' }}>
        <Container maxWidth="md" sx={{ py: { xs: 2.5, md: 4 } }}>
          <Typography variant="h5" color="error">{error || 'Thread not found'}</Typography>
          <Button startIcon={<ArrowBackIcon />} onClick={() => router.push('/threads')} sx={{ mt: 2 }}>
            Back to Threads
          </Button>
        </Container>
      </Box>
    );
  }

  const mainPost = thread.mainPost;
  const history = mainPost.history[0];
  const author = mainPost.author;
  const polls = mainPost.polls || [];
  const isOwner = user && user.id === mainPost.authorId;
  const isDigest = thread.tags?.some((tag: any) => tag.name.toLowerCase() === 'daily digest');
  const isClosed = thread.isClosed === true;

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
    setEditError('');
    try {
      const res = await fetch(`/api/posts/${mainPost.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ title: editTitle, content: editContent })
      });
      const data = await res.json();
      if (res.ok) {
        setEditModalOpen(false);
        fetchThread(); // Refresh to see updated content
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
    setEditError('');
    setEditModalOpen(true);
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/posts/${mainPost.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (res.ok) {
        router.push('/threads');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDeleting(false);
      setDeleteConfirmOpen(false);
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
    <Box component="main" sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default' }}>
    <Container maxWidth="md" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 3 } }}>
      <Button 
        startIcon={<ArrowBackIcon />} 
        onClick={() => router.push('/threads')} 
        sx={{ mb: 3 }}
        color="inherit"
      >
        Back to Discussions
      </Button>
      
      <Paper elevation={0} sx={{ p: { xs: 2, sm: 4 }, mb: 4, borderRadius: 3, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', gap: 1.5, mb: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 2 }, minWidth: 0, flex: 1 }}>
            <Avatar 
              src={author?.avatar} 
              alt={author?.username} 
              sx={{ width: 56, height: 56, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: '1.25rem', fontWeight: 700, cursor: 'pointer' }}
              onClick={() => router.push(`/user/${mainPost.authorId}/profile`)}
            >
              {(author?.username?.charAt(0) ?? '?').toUpperCase()}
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
                  onClick={() => router.push(`/user/${mainPost.authorId}/profile`)}
                >
                  {author?.username}
                </Typography>
                <FollowButton targetUserId={mainPost.authorId} />
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary', flexWrap: 'wrap' }}>
                <AccessTimeIcon sx={{ fontSize: 16 }} />
                <Typography variant="caption">
                  {formatDate(mainPost.createdAt)}
                </Typography>
              </Box>
            </Box>
          </Box>
          
          {isOwner && !isClosed && (
            <Box sx={{ flexShrink: 0 }}>
              <Tooltip title="Edit Post">
                <IconButton onClick={openEditModal}><EditIcon /></IconButton>
              </Tooltip>
              <Tooltip title="Add Poll">
                <IconButton onClick={() => setPollModalOpen(true)}><PollIcon /></IconButton>
              </Tooltip>
              <Tooltip title="Delete Post">
                <IconButton onClick={() => setDeleteConfirmOpen(true)} color="error">
                  <DeleteIcon />
                </IconButton>
              </Tooltip>
            </Box>
          )}

          {mainPost.isModerated ? (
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

        <Typography variant="h4" fontWeight="bold" gutterBottom sx={{ fontSize: { xs: '1.6rem', sm: '2.125rem' } }}>
          {previewVersion 
            ? (previewVersion.title || history?.title) 
            : (isTranslated && translatedContent?.title ? translatedContent.title : history?.title)}
        </Typography>

        <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap', mb: 4, lineHeight: 1.6 }}>
          {previewVersion 
            ? previewVersion.content 
            : (isTranslated && translatedContent ? translatedContent.content : history?.content)}
        </Typography>

        {historyOpen && (
          <HistoryTimeline 
            postId={mainPost.id} 
            onVersionSelect={(v) => setPreviewVersion(v)} 
            onClose={() => {
              setHistoryOpen(false);
              setPreviewVersion(null);
            }} 
          />
        )}

        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 3 }}>
          {thread.tags?.filter((tag: any) => !(thread.match && tag.name.toLowerCase() === 'match')).map((tag: any) => (
            <Chip key={tag.id} label={tag.name} variant="outlined" />
          ))}
          {thread.match && (
            <Chip label="Match" size="small" color="info" variant="outlined" />
          )}
        </Box>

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

        {/* Existing Polls */}
        {polls.length > 0 && (
          <Box sx={{ mt: 3, mb: 2 }}>
            <Typography variant="subtitle1" fontWeight="bold" sx={{ mb: 1 }}>Polls</Typography>
            {polls.map((poll: any) => (
              <PollWidget key={poll.id} poll={poll} onVoteSuccess={fetchThread} />
            ))}
          </Box>
        )}

      </Paper>

      {/* Sentiment Analysis for Match Threads */}
      {thread.match && (thread.sentimentOverall || thread.sentimentHome || thread.sentimentAway) && (
        <Paper elevation={0} sx={{ p: 3, mb: 4, borderRadius: 3, border: 1, borderColor: 'divider', bgcolor: 'action.hover' }}>
          <Typography variant="subtitle2" fontWeight="bold" color="text.secondary" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            AI Sentiment Analysis
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr 1fr' }, gap: 2, mt: 1.5 }}>
            <Box>
              <Typography variant="caption" color="text.secondary" display="block">Overall Mood</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {renderSentimentIcon(thread.sentimentOverall)}
                <Typography variant="body2" fontWeight="medium">{thread.sentimentOverall || 'NEUTRAL'}</Typography>
              </Box>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary" display="block">{thread.match.homeTeam.name} Fans</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {renderSentimentIcon(thread.sentimentHome)}
                <Typography variant="body2" fontWeight="medium">{thread.sentimentHome || 'NEUTRAL'}</Typography>
              </Box>
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary" display="block">{thread.match.awayTeam.name} Fans</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {renderSentimentIcon(thread.sentimentAway)}
                <Typography variant="body2" fontWeight="medium">{thread.sentimentAway || 'NEUTRAL'}</Typography>
              </Box>
            </Box>
          </Box>
        </Paper>
      )}

      {/* Main Reply Box */}
      {user && !isDigest && (
        <Paper elevation={0} sx={{ p: 3, mb: 4, borderRadius: 3, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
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
            <Box sx={{ display: 'flex', justifyContent: { xs: 'stretch', sm: 'flex-end' } }}>
              <Button 
                variant="contained" 
                onClick={submitMainReply} 
                disabled={submittingMainReply || !mainReply.trim()}
                sx={{ width: { xs: '100%', sm: 'auto' } }}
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
             <CommentNode key={comment.id} comment={comment} onReplySuccess={fetchThread} isDigest={isDigest} threadClosed={isClosed} />
          ))}
        </Box>
      )}

      {/* Edit Modal */}
      <Dialog open={editModalOpen} onClose={() => setEditModalOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Edit Post</DialogTitle>
        <DialogContent dividers>
          {editError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {editError}
            </Alert>
          )}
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
            {submittingEdit ? 'Saving...' : 'Save Changes'}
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

      <ReportModal 
        postId={mainPost.id} 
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
    </Container>
    </Box>
  );
}
