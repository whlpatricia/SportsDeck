'use client';

import React, { useState, useEffect } from 'react';
import { 
  Box, Slider, Typography, Paper, CircularProgress, IconButton, Tooltip 
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import HistoryIcon from '@mui/icons-material/History';

interface HistoryEntry {
  id: number;
  title: string | null;
  content: string;
  createdAt: string;
}

interface HistoryTimelineProps {
  postId: number;
  onVersionSelect: (version: HistoryEntry | null) => void;
  onClose: () => void;
}

export default function HistoryTimeline({ postId, onVersionSelect, onClose }: HistoryTimelineProps) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [value, setValue] = useState(0);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        // Fetch a large number to get full history for the timeline
        const res = await fetch(`/api/posts/${postId}/history?pageSize=100`);
        const data = await res.json();
        if (res.ok && data.history?.data) {
          // data.history.data is sorted desc (newest first)
          // We want oldest first for the timeline slider (0 = oldest)
          const sortedHistory = [...data.history.data].reverse();
          setHistory(sortedHistory);
          setValue(sortedHistory.length - 1); // Default to newest
        }
      } catch (err) {
        console.error('Failed to fetch history:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [postId]);

  const handleChange = (event: Event, newValue: number | number[]) => {
    const index = newValue as number;
    setValue(index);
    if (history[index]) {
      onVersionSelect(history[index]);
    }
  };

  if (loading) {
    return (
      <Paper elevation={3} sx={{ p: 2, position: 'relative', width: '100%', mt: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <CircularProgress size={24} sx={{ mr: 2 }} />
          <Typography variant="body2">Loading history...</Typography>
        </Box>
      </Paper>
    );
  }

  if (history.length <= 1) {
    return (
      <Paper elevation={3} sx={{ p: 2, position: 'relative', width: '100%', mt: 1 }}>
        <IconButton 
          size="small" 
          onClick={onClose} 
          sx={{ position: 'absolute', right: 8, top: 8 }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
        <Typography variant="body2" color="text.secondary">
          No previous versions available.
        </Typography>
      </Paper>
    );
  }

  const marks = history.map((entry, index) => ({
    value: index,
    label: index === history.length - 1 ? 'Latest' : (index === 0 ? 'Original' : ''),
  }));

  const currentVersion = history[value];

  return (
    <Paper 
      elevation={4} 
      sx={{ 
        p: 2, 
        mt: 1, 
        mb: 2,
        position: 'relative', 
        width: '100%',
        bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.95)' : 'rgba(255, 255, 255, 0.95)',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <HistoryIcon color="primary" fontSize="small" />
          <Typography variant="subtitle2" fontWeight="bold">
            History Timeline
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="caption" color="text.secondary">
            {new Date(currentVersion.createdAt).toLocaleString()}
          </Typography>
          <IconButton size="small" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>

      <Box sx={{ px: 2, pb: 1 }}>
        <Slider
          value={value}
          min={0}
          max={history.length - 1}
          step={1}
          marks={marks}
          onChange={handleChange}
          valueLabelDisplay="auto"
          valueLabelFormat={(index) => `Version ${index + 1}`}
        />
      </Box>
      
      {value < history.length - 1 && (
        <Typography variant="caption" color="warning.main" sx={{ display: 'block', textAlign: 'center', mt: 1 }}>
          Viewing an older version. Drag to the right for latest.
        </Typography>
      )}
    </Paper>
  );
}
