'use client';

import React, { useState } from 'react';
import { 
  Box, Paper, Avatar, Typography, Button, Collapse, TextField, CircularProgress 
} from '@mui/material';
import ReplyIcon from '@mui/icons-material/Reply';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString(undefined, { 
    year: 'numeric', month: 'short', day: 'numeric', 
    hour: '2-digit', minute:'2-digit' 
  });
};

export default function CommentNode({ 
  comment, 
  onReplySuccess, 
  isDigest = false,
  depth = 0 
}: { 
  comment: any, 
  onReplySuccess: () => void, 
  isDigest?: boolean,
  depth?: number 
}) {
  const { user } = useAuth();
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [replies, setReplies] = useState<any[]>([]);
  
  const [isReplying, setIsReplying] = useState(false);
  const [replyContent, setReplyContent] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);
  
  const MAX_DEPTH = 5; // 0 to 5 = 6 levels of nesting
  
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
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1, gap: 1.5 }}>
          <Avatar src={comment.author?.avatar} sx={{ width: 24, height: 24, fontSize: '0.8rem' }}>
             {comment.author?.username?.charAt(0).toUpperCase()}
          </Avatar>
          <Typography variant="subtitle2" fontWeight="bold">{comment.author?.username}</Typography>
          <Typography variant="caption" color="text.secondary">• {formatDate(comment.createdAt)}</Typography>
        </Box>
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', mb: 1 }}>
          {comment.history?.[0]?.content}
        </Typography>
        
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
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
          
          {replyCount > 0 && depth < MAX_DEPTH && (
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
        <Box sx={{ ml: { xs: 2, sm: 4 }, mt: 1, display: 'flex', gap: 1 }}>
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
                />
              ))
            )}
          </Box>
        </Collapse>
      )}
    </Box>
  );
}
