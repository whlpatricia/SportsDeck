'use client';

import React, { useState } from 'react';
import { Box, Typography, Button, LinearProgress, Paper, Radio, RadioGroup, FormControlLabel, FormControl, CircularProgress } from '@mui/material';
import { useAuth } from '@/components/AuthProvider';

export default function PollWidget({ poll, onVoteSuccess }: { poll: any, onVoteSuccess: () => void }) {
  const { user } = useAuth();
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [isVoting, setIsVoting] = useState(false);
  const [error, setError] = useState('');

  const now = new Date();
  const deadline = new Date(poll.deadline);
  const isExpired = now > deadline;

  // Check if current user has already voted
  let userVotedOptionId: number | null = null;
  let totalVotes = 0;
  
  if (poll.options) {
    poll.options.forEach((opt: any) => {
      totalVotes += opt._count?.votes || 0;
      if (user && opt.votes?.some((v: any) => v.userId === user.id)) {
        userVotedOptionId = opt.id;
      }
    });
  }

  const hasVoted = userVotedOptionId !== null;
  const showResults = hasVoted || isExpired;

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

  return (
    <Paper variant="outlined" sx={{ mt: 2, mb: 1, p: 2, borderRadius: 2, bgcolor: 'background.default' }}>
      <Typography variant="subtitle1" fontWeight="bold" gutterBottom>
        📊 {poll.question}
      </Typography>
      
      {error && <Typography color="error" variant="caption" display="block" gutterBottom>{error}</Typography>}

      <Box sx={{ mt: 2 }}>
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
    </Paper>
  );
}
