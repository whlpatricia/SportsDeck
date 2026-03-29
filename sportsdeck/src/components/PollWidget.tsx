'use client';

import React, { useState } from 'react';
import { Box, Typography, Button, LinearProgress, Paper, Radio, RadioGroup, FormControlLabel, FormControl, CircularProgress, TextField, Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Tooltip, Alert } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { useAuth } from '@/components/AuthProvider';

export default function PollWidget({ poll, onVoteSuccess }: { poll: any, onVoteSuccess: () => void }) {
  const { user } = useAuth();
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [isVoting, setIsVoting] = useState(false);
  const [error, setError] = useState('');

  // Edit states
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editQuestion, setEditQuestion] = useState(poll.question || '');
  const [editDeadline, setEditDeadline] = useState(poll.deadline ? new Date(poll.deadline).toISOString().slice(0, 16) : '');
  const [editOptions, setEditOptions] = useState<string[]>(poll.options?.map((opt: any) => opt.text) || ['', '']);
  const [isUpdating, setIsUpdating] = useState(false);
  const [editError, setEditError] = useState('');

  // Delete states
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const now = new Date();
  const deadline = new Date(poll.deadline);
  const isExpired = now > deadline;

  // Check if current user has already voted
  let userVotedOptionId: number | null = null;
  let totalVotes = 0;
  
  if (poll.options) {
    poll.options.forEach((opt: any) => {
      const votesCount = opt._count?.votes || 0;
      totalVotes += votesCount;
      if (user && opt.votes?.some((v: any) => v.userId === user.id)) {
        userVotedOptionId = opt.id;
      }
    });
  }

  const hasVoted = userVotedOptionId !== null;
  const showResults = hasVoted || isExpired;
  const isOwner = user && user.id === poll.authorId;
  const isAdmin = user && user.role === 'admin';
  const canModify = (isOwner || isAdmin) && totalVotes === 0;

  const handleVote = async () => {
    if (!selectedOption || !user) return;
    
    setIsVoting(true);
    setError('');

    try {
      const res = await fetch(`/api/polls/${poll.id}/options/${selectedOption}/vote`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to vote');
      }

      onVoteSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsVoting(false);
    }
  };

  const handleUpdatePoll = async () => {
    const validOptions = editOptions.filter(o => o.trim() !== '');
    if (!editQuestion.trim() || !editDeadline || validOptions.length < 2) {
      setEditError('Please provide a question, deadline, and at least 2 options.');
      return;
    }

    setIsUpdating(true);
    setEditError('');

    try {
      const res = await fetch(`/api/posts/${poll.postId}/polls`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          question: editQuestion,
          deadline: new Date(editDeadline).toISOString(),
          options: validOptions
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to update poll');
      }

      setEditModalOpen(false);
      onVoteSuccess();
    } catch (err: any) {
      setEditError(err.message);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeletePoll = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/posts/${poll.postId}/polls`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete poll');
      }

      setDeleteConfirmOpen(false);
      onVoteSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  const addOption = () => {
    if (editOptions.length < 15) {
      setEditOptions([...editOptions, '']);
    }
  };

  const updateOptionText = (index: number, value: string) => {
    const newOptions = [...editOptions];
    newOptions[index] = value;
    setEditOptions(newOptions);
  };

  return (
    <Paper variant="outlined" sx={{ mt: 2, mb: 1, p: 2, borderRadius: 2, bgcolor: 'background.default', position: 'relative' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
        <Typography variant="subtitle1" fontWeight="bold">
          📊 {poll.question}
        </Typography>
        {canModify && (
          <Box sx={{ display: 'flex', gap: 0.5, mt: -0.5, mr: -0.5 }}>
            <Tooltip title="Edit Poll (Allowed because no votes yet)">
              <IconButton 
                size="small" 
                onClick={(e) => {
                  e.stopPropagation();
                  setEditModalOpen(true);
                }}
              >
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Delete Poll (Allowed because no votes yet)">
              <IconButton 
                size="small" 
                color="error"
                onClick={(e) => {
                  e.stopPropagation();
                  setDeleteConfirmOpen(true);
                }}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        )}
      </Box>
      
      {error && <Typography color="error" variant="caption" display="block" gutterBottom>{error}</Typography>}

      <Box sx={{ mt: 1 }}>
        {!showResults ? (
          <FormControl component="fieldset" fullWidth>
            <RadioGroup
              value={selectedOption}
              onChange={(e) => setSelectedOption(e.target.value)}
            >
              {poll.options?.map((opt: any) => (
                <FormControlLabel 
                  key={opt.id} 
                  value={opt.id.toString()} 
                  control={<Radio size="small" />} 
                  label={opt.text} 
                  sx={{ mb: 0.5 }}
                />
              ))}
            </RadioGroup>
            
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Ends: {deadline.toLocaleDateString()} {deadline.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
              </Typography>
              
              <Button 
                variant="contained" 
                size="small" 
                disabled={!selectedOption || isVoting || !user}
                onClick={(e) => {
                  e.stopPropagation();
                  handleVote();
                }}
              >
                {isVoting ? <CircularProgress size={20} color="inherit" /> : 'Vote'}
              </Button>
            </Box>
            {!user && (
              <Typography variant="caption" color="warning.main" sx={{ mt: 1 }}>
                Please log in to vote.
              </Typography>
            )}
          </FormControl>
        ) : (
          <Box>
            {poll.options?.map((opt: any) => {
              const votes = opt._count?.votes || 0;
              const percentage = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
              const isSelected = opt.id === userVotedOptionId;

              return (
                <Box key={opt.id} sx={{ mb: 1.5, position: 'relative' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5, position: 'relative', zIndex: 1, px: 1 }}>
                    <Typography variant="body2" fontWeight={isSelected ? 'bold' : 'normal'}>
                      {opt.text} {isSelected && '✓'}
                    </Typography>
                    <Typography variant="body2" fontWeight={isSelected ? 'bold' : 'normal'}>
                      {percentage}%
                    </Typography>
                  </Box>
                  <LinearProgress 
                    variant="determinate" 
                    value={percentage} 
                    sx={{ 
                      height: 28, 
                      borderRadius: 1, 
                      bgcolor: 'action.hover',
                      mt: -3.5,
                      '& .MuiLinearProgress-bar': {
                        bgcolor: isSelected ? 'primary.light' : 'action.selected',
                        opacity: 0.7
                      }
                    }} 
                  />
                </Box>
              );
            })}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2 }}>
              <Typography variant="caption" color="text.secondary">
                {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
              </Typography>
              <Typography variant="caption" color={isExpired ? 'error.main' : 'text.secondary'}>
                {isExpired ? 'Poll ended' : `Ends: ${deadline.toLocaleDateString()}`}
              </Typography>
            </Box>
          </Box>
        )}
      </Box>

      {/* Edit Poll Modal */}
      <Dialog 
        open={editModalOpen} 
        onClose={() => setEditModalOpen(false)} 
        fullWidth 
        maxWidth="sm"
        onClick={(e) => e.stopPropagation()}
      >
        <DialogTitle>Edit Poll</DialogTitle>
        <DialogContent dividers>
          {editError && <Alert severity="error" sx={{ mb: 2 }}>{editError}</Alert>}
          <TextField 
            label="Question" 
            fullWidth 
            variant="outlined" 
            sx={{ mb: 2, mt: 1 }}
            value={editQuestion} 
            onChange={e => setEditQuestion(e.target.value)}
          />
          <TextField 
            label="Deadline" 
            type="datetime-local" 
            fullWidth 
            variant="outlined" 
            sx={{ mb: 3 }}
            InputLabelProps={{ shrink: true }}
            value={editDeadline} 
            onChange={e => setEditDeadline(e.target.value)}
          />
          <Typography variant="subtitle2" sx={{ mb: 1 }}>Options</Typography>
          {editOptions.map((opt, idx) => (
            <TextField 
              key={idx} 
              label={`Option ${idx + 1}`} 
              size="small" 
              fullWidth 
              variant="outlined" 
              sx={{ mb: 1 }}
              value={opt} 
              onChange={e => updateOptionText(idx, e.target.value)}
            />
          ))}
          {editOptions.length < 15 && (
            <Button size="small" onClick={addOption} sx={{ mt: 1 }}>+ Add Option</Button>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditModalOpen(false)}>Cancel</Button>
          <Button 
            variant="contained" 
            onClick={handleUpdatePoll} 
            disabled={isUpdating || !editQuestion.trim() || !editDeadline || editOptions.filter(o => o.trim()).length < 2}
          >
            {isUpdating ? <CircularProgress size={24} color="inherit" /> : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Poll Confirmation Dialog */}
      <Dialog 
        open={deleteConfirmOpen} 
        onClose={() => setDeleteConfirmOpen(false)}
        onClick={(e) => e.stopPropagation()}
      >
        <DialogTitle>Delete Poll?</DialogTitle>
        <DialogContent>
          <Typography>Are you sure you want to delete this poll? This action cannot be undone.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)} disabled={isDeleting}>Cancel</Button>
          <Button 
            onClick={handleDeletePoll} 
            color="error" 
            variant="contained" 
            disabled={isDeleting}
          >
            {isDeleting ? <CircularProgress size={24} color="inherit" /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
