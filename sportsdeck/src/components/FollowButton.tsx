'use client';

import React, { useState } from 'react';
import { Button, CircularProgress } from '@mui/material';
import { useAuth } from '@/components/AuthProvider';

interface FollowButtonProps {
  targetUserId: number;
}

export default function FollowButton({ targetUserId }: FollowButtonProps) {
  const { user, followingIds, followUser, unfollowUser } = useAuth();
  const [loading, setLoading] = useState(false);

  // Don't show if user is not logged in, or if it's the current user, or if it's the system account
  if (!user || user.id === targetUserId || targetUserId === 1) {
    return null;
  }

  const isFollowing = followingIds.has(targetUserId);

  const handleFollowToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setLoading(true);
    try {
      const endpoint = isFollowing ? `/api/user/${targetUserId}/unfollow` : `/api/user/${targetUserId}/follow`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (res.ok) {
        if (isFollowing) {
          unfollowUser(targetUserId);
        } else {
          followUser(targetUserId);
        }
      }
    } catch (e) {
      console.error("Follow error:", e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button 
      variant={isFollowing ? "outlined" : "contained"} 
      size="small" 
      onClick={handleFollowToggle}
      disabled={loading}
      sx={{ ml: 1, textTransform: 'none', height: 24, fontSize: '0.75rem' }}
    >
      {loading ? <CircularProgress size={16} /> : (isFollowing ? "Unfollow" : "Follow")}
    </Button>
  );
}
