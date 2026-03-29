'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import ReplyIcon from '@mui/icons-material/Reply';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import EditIcon from '@mui/icons-material/Edit';
import PollIcon from '@mui/icons-material/Poll';
import FlagIcon from '@mui/icons-material/Flag';
import DeleteIcon from '@mui/icons-material/Delete';
import { 
  Box, Paper, Avatar, Typography, Button, Collapse, TextField, CircularProgress,
  IconButton, Tooltip, Dialog, DialogTitle, DialogContent, DialogActions, Alert, Chip
} from '@mui/material';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import PollWidget from '@/components/PollWidget';
import HistoryTimeline from '@/components/HistoryTimeline';
import type { UserProfilePost } from '@/types';
import FollowButton from '@/components/FollowButton';
import ReportModal from '@/components/ReportModal';

const formatDate = (date: string | Date) => {
  return new Date(date).toLocaleDateString(undefined, { 
    year: 'numeric', month: 'short', day: 'numeric', 
    hour: '2-digit', minute:'2-digit' 
  });
};

const getAvatarSrc = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

export default function CommentNode({ 
  comment, 
  onReplySuccess, 
  isDigest = false,
  depth = 0,
  hideReplies = false,
  threadClosed = false,
}: { 
  comment: UserProfilePost, 
  onReplySuccess: () => void, 
  isDigest?: boolean,
  depth?: number,
  hideReplies?: boolean,
  threadClosed?: boolean,
}) {
  const { user } = useAuth();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [replies, setReplies] = useState<UserProfilePost[]>([]);
  
  const [isReplying, setIsReplying] = useState(false);
  const [replyContent, setReplyContent] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [submittingEdit, setSubmittingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollDeadline, setPollDeadline] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [submittingPoll, setSubmittingPoll] = useState(false);
  
  const [isTranslated, setIsTranslated] = useState(false);
  const [translatedContent, setTranslatedContent] = useState<{title: string | null, content: string} | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [previewVersion, setPreviewVersion] = useState<{ content: string } | null>(null);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  
  const MAX_DEPTH = 5; // 0 to 5 = 6 levels of nesting
  const isOwner = user && user.id === comment.authorId;
  const polls = comment.polls || [];
  
  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleting(true);
    try {
      const res = await fetch(`/api/posts/${comment.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (res.ok) {
        onReplySuccess();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDeleting(false);
      setDeleteConfirmOpen(false);
    }
  };

  const handleTranslate = async (e: React.MouseEvent) => {
    e.stopPropagation();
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
      const res = await fetch(`/api/posts/${comment.id}/translation`);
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

  const fetchReplies = async () => {
    setLoadingReplies(true);
    try {
      const res = await fetch(`/api/posts/${comment.id}/comments`);
      const data = await res.json();
      if (res.ok && data.data) {
        setReplies(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingReplies(false);
    }
  };

  const handleToggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!expanded && replies.length === 0) {
      fetchReplies();
    }
    setExpanded(!expanded);
  };

  const submitReply = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!replyContent.trim()) return;
    setSubmittingReply(true);
    try {
      const res = await fetch(`/api/posts/${comment.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ content: replyContent })
      });
      if (res.ok) {
        setReplyContent('');
        setIsReplying(false);
        fetchReplies(); // Refresh replies
        if (!expanded && depth < MAX_DEPTH) setExpanded(true);
        if (depth >= MAX_DEPTH) {
            onReplySuccess();
        }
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
      const res = await fetch(`/api/posts/${comment.id}`, {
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
        onReplySuccess();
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
      const res = await fetch(`/api/posts/${comment.id}/polls`, {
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
        onReplySuccess();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSubmittingPoll(false);
    }
  };

  const openEditModal = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditContent(comment.history?.[0]?.content || '');
    setEditError('');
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

  const replyCount = comment._count?.comments || 0;

  const navigateToPost = () => {
    router.push(`/posts/${comment.id}`);
  };

  return (
    <Box sx={{ mt: 2 }}>
      <Paper 
        sx={{ 
          p: 2, 
          borderRadius: 2, 
          cursor: 'pointer',
          transition: 'background-color 0.2s',
          '&:hover': { bgcolor: 'action.hover' }
        }} 
        variant="outlined"
        onClick={navigateToPost}
      >
        <Box sx={{ display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', gap: 1, mb: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
            <Avatar 
              src={getAvatarSrc(comment.author?.avatar)} 
              sx={{ width: 24, height: 24, fontSize: '0.75rem', fontWeight: 700, bgcolor: 'primary.main', color: 'primary.contrastText', cursor: 'pointer' }}
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/user/${comment.authorId}/profile`);
              }}
            >
              {(comment.author?.username?.charAt(0) ?? '?').toUpperCase()}
            </Avatar>
            <Typography 
              variant="subtitle2" 
              fontWeight="bold"
              sx={{ 
                cursor: 'pointer',
                '&:hover': { color: 'primary.main', textDecoration: 'underline' }
              }}
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/user/${comment.authorId}/profile`);
              }}
            >
              {comment.author?.username}
            </Typography>
            <FollowButton targetUserId={comment.authorId} />
            <Typography variant="caption" color="text.secondary">• {formatDate(comment.createdAt)}</Typography>
          </Box>
          
          {isOwner && !threadClosed && (
            <Box onClick={(e) => e.stopPropagation()} sx={{ flexShrink: 0 }}>
              <Tooltip title="Edit Comment">
                <IconButton size="small" onClick={openEditModal}><EditIcon fontSize="small" /></IconButton>
              </Tooltip>
              <Tooltip title="Add Poll">
                <IconButton size="small" onClick={() => setPollModalOpen(true)}><PollIcon fontSize="small" /></IconButton>
              </Tooltip>
              <Tooltip title="Delete Comment">
                <IconButton size="small" onClick={(e) => {
                  e.stopPropagation();
                  setDeleteConfirmOpen(true);
                }} color="error">
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          )}

          {comment.isModerated ? (
            <Box onClick={(e) => e.stopPropagation()} sx={{ flexShrink: 0 }}>
              <Chip label="Moderated" color="error" size="small" sx={{ fontWeight: 700, fontSize: '0.7rem', height: 20 }} />
            </Box>
          ) : (!isOwner && user && (
            <Box onClick={(e) => e.stopPropagation()} sx={{ flexShrink: 0 }}>
              <Tooltip title="Report Comment">
                <IconButton size="small" onClick={() => setReportModalOpen(true)} color="error">
                  <FlagIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          ))}
        </Box>

        {isDigest ? (
          <Box sx={{ mb: 1, '& p': { mb: 2, lineHeight: 1.6 }, '& h3': { mt: 3, mb: 1 } }}>
            <ReactMarkdown
              components={{
                h3: ({...props}) => <Typography variant="h6" fontWeight="bold" {...props} />,
                p: ({...props}) => <Typography variant="body2" {...props} />,
                hr: ({...props}) => <Box component="hr" sx={{ my: 2, borderColor: 'divider' }} {...props} />,
                li: ({...props}) => <Box component="li" sx={{ mb: 0.5 }}><Typography variant="body2" component="span" {...props} /></Box>,
                ul: ({...props}) => <Box component="ul" sx={{ mb: 1 }} {...props} />,
              }}
            >
              {previewVersion 
                ? previewVersion.content 
                : (isTranslated && translatedContent ? translatedContent.content : comment.history?.[0]?.content)}
            </ReactMarkdown>
          </Box>
        ) : (
          <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', mb: 1 }}>
            {previewVersion 
              ? previewVersion.content 
              : (isTranslated && translatedContent ? translatedContent.content : comment.history?.[0]?.content)}
          </Typography>
        )}

        {historyOpen && (
          <Box onClick={(e) => e.stopPropagation()}>
            <HistoryTimeline 
              postId={comment.id} 
              onVersionSelect={(v) => setPreviewVersion(v)} 
              onClose={() => {
                setHistoryOpen(false);
                setPreviewVersion(null);
              }} 
            />
          </Box>
        )}

        {polls.length > 0 && (
          <Box onClick={(e) => e.stopPropagation()} sx={{ mb: 2 }}>
            {polls.map((poll) => (
              <PollWidget key={poll.id} poll={poll} onVoteSuccess={onReplySuccess} />
            ))}
          </Box>
        )}
        
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          {user && !isDigest && (
            <Button 
              size="small" 
              startIcon={<ReplyIcon />} 
              onClick={(e) => {
                e.stopPropagation();
                setIsReplying(!isReplying);
              }}
            >
              Reply
            </Button>
          )}

          <Button 
            size="small" 
            onClick={handleTranslate}
            disabled={isTranslating}
          >
            {isTranslating ? <CircularProgress size={16} /> : (isTranslated ? 'See Original' : 'Translate')}
          </Button>

          <Button 
            size="small" 
            onClick={(e) => {
              e.stopPropagation();
              setHistoryOpen(!historyOpen);
              if (historyOpen) setPreviewVersion(null);
            }}
          >
            {historyOpen ? 'Close History' : 'View History'}
          </Button>
          
          {replyCount > 0 && depth < MAX_DEPTH && !hideReplies && (
            <Button 
              size="small" 
              color="secondary"
              startIcon={expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />} 
              onClick={handleToggleExpand}
            >
              {replyCount} {replyCount === 1 ? 'Reply' : 'Replies'}
            </Button>
          )}

          {replyCount > 0 && depth >= MAX_DEPTH && (
            <Button 
              size="small" 
              color="primary"
              onClick={(e) => {
                e.stopPropagation();
                navigateToPost();
              }}
            >
              Continue this thread →
            </Button>
          )}
        </Box>
      </Paper>

      {/* Reply input */}
      <Collapse in={isReplying}>
        <Box sx={{ ml: { xs: 2, sm: 4 }, mt: 1, display: 'flex', gap: 1, flexDirection: { xs: 'column', sm: 'row' } }}>
          <TextField 
            fullWidth size="small" multiline rows={2} 
            placeholder="Write a reply..."
            value={replyContent} 
            onChange={e => setReplyContent(e.target.value)} 
            onClick={(e) => e.stopPropagation()}
          />
          <Button variant="contained" disabled={submittingReply || !replyContent.trim()} onClick={submitReply}>
            Post
          </Button>
        </Box>
      </Collapse>

      {/* Render Sub-replies */}
      {depth < MAX_DEPTH && (
        <Collapse in={expanded}>
          <Box sx={{ ml: { xs: 1, sm: 4 }, borderLeft: '2px solid', borderColor: 'divider', pl: { xs: 1, sm: 2 } }}>
            {loadingReplies ? (
              <CircularProgress size={20} sx={{ mt: 2 }} />
            ) : (
              replies.map(reply => (
                <CommentNode 
                  key={reply.id} 
                  comment={reply} 
                  onReplySuccess={fetchReplies} 
                  isDigest={isDigest} 
                  depth={depth + 1}
                  hideReplies={hideReplies}
                  threadClosed={threadClosed}
                />
              ))
            )}
          </Box>
        </Collapse>
      )}

      {/* Edit Modal */}
      <Dialog open={editModalOpen} onClose={() => setEditModalOpen(false)} fullWidth maxWidth="sm" onClick={(e) => e.stopPropagation()}>
        <DialogTitle>Edit Comment</DialogTitle>
        <DialogContent dividers>
          {editError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {editError}
            </Alert>
          )}
          <TextField 
            label="Content" fullWidth multiline rows={4} variant="outlined" sx={{ mt: 1 }}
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

      {/* Add Poll Modal */}
      <Dialog open={pollModalOpen} onClose={() => setPollModalOpen(false)} fullWidth maxWidth="sm" onClick={(e) => e.stopPropagation()}>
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
        postId={comment.id} 
        open={reportModalOpen} 
        onClose={() => setReportModalOpen(false)} 
      />

      <Dialog open={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)} onClick={(e) => e.stopPropagation()}>
        <DialogTitle>Delete Comment?</DialogTitle>
        <DialogContent>
          <Typography>Are you sure you want to delete this comment? This action cannot be undone.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)} disabled={deleting}>Cancel</Button>
          <Button onClick={handleDelete} color="error" variant="contained" disabled={deleting}>
            {deleting ? <CircularProgress size={24} color="inherit" /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
