'use client';

import React, { useState, useEffect } from 'react';
import {
  Container,
  Typography,
  Box,
  Paper,
  Avatar,
  Chip,
  CircularProgress,
  Button,
  Stack,
  useTheme,
  Grid,
} from '@mui/material';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SportsSoccerIcon from '@mui/icons-material/SportsSoccer';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import GroupsIcon from '@mui/icons-material/Groups';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import ScoreboardIcon from '@mui/icons-material/Scoreboard';
import { useAuth } from '@/components/AuthProvider';

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export default function FeedPage() {
  const { user, loading: authLoading, authFetch } = useAuth();
  const [feedData, setFeedData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }

    const fetchFeed = async () => {
      setLoading(true);
      try {
        const res = await authFetch('/api/me/feed');
        if (!res.ok) {
          const errorData = await res.json();
          throw new Error(errorData.error || 'Failed to fetch feed');
        }
        const data = await res.json();
        setFeedData(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    
    fetchFeed();
  }, [user, authLoading, router, authFetch]);

  if (loading || authLoading) {
    return (
      <Box component="main" sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box component="main" sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default' }}>
        <Container maxWidth="lg" sx={{ py: { xs: 2.5, md: 4 } }}>
          <Typography color="error" variant="h6">{error}</Typography>
        </Container>
      </Box>
    );
  }

  if (!feedData) return null;

  const { communityFeed, dashboard } = feedData;
  const { following, teamThreads } = communityFeed;
  const { matches, interactions, team } = dashboard;

  const unifiedFeed = [
    ...following.map((p: any) => ({ ...p, type: 'post' })),
    ...teamThreads.map((t: any) => ({ ...t, type: 'thread' })),
  ]
  .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  .slice(0, 10);

  return (
    <Box component="main" sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default' }}>
    <Container maxWidth="lg" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 3 } }}>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h2" fontWeight={900} sx={{ fontSize: { xs: '2.3rem', md: '3.2rem' }, letterSpacing: '-0.04em' }}>
          Your Feed
        </Typography>
      </Box>

      <Box 
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          gap: 4,
          alignItems: 'flex-start' // Ensures columns don't stretch vertically unevenly
        }}
      >
        {/* === Left Column: Main Feed === */}
        <Box sx={{ width: { xs: '100%', md: '66.66%' }, display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, order: { xs: 2, md: 1 } }}>
          {unifiedFeed.length === 0 ? (
            <WelcomeCard />
          ) : (
            unifiedFeed.map((item: any) => (
              <FeedItem key={`${item.type}-${item.id}`} item={item} />
            ))
          )}
        </Box>

        {/* === Right Column: Dashboard === */}
        <Box sx={{ width: { xs: '100%', md: '33.33%' }, display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, order: { xs: 1, md: 2 } }}>
          {team ? <FavoriteTeamCard team={team} /> : <NoFavoriteTeamCard />}
          {matches && matches.length > 0 && <MatchScoresCard matches={matches} />}
          <InteractionsCard interactions={interactions ?? []} />
        </Box>
      </Box>
    </Container>
    </Box>
  );
}

// --- Components ---

function FeedItem({ item }: { item: any }) {
  const router = useRouter();
  const isPost = item.type === 'post';
  
  const history = item.history?.[0] || item.mainPost?.history?.[0];
  const title = history?.title;
  const content = history?.content;
  const author = item.author;

  const handleClick = () => router.push(isPost ? `/threads/${item.threadId}#post-${item.id}` : `/threads/${item.id}`);

  return (
    <Paper
      elevation={0}
      onClick={handleClick}
      sx={{
        p: { xs: 2, sm: 3 },
        borderRadius: 3,
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        cursor: 'pointer',
        transition: 'border-color 0.2s ease, transform 0.2s ease',
        overflow: 'hidden',
        '&:hover': {
          transform: 'translateY(-2px)',
          borderColor: 'primary.main',
        },
      }}
    >
      <Grid container wrap="nowrap" spacing={2}>
        <Grid sx={{ flexShrink: 0 }}>
          <Avatar src={author?.avatar} sx={{ width: 48, height: 48, bgcolor: 'primary.main', color: 'primary.contrastText', fontWeight: 700 }} onClick={(e) => { e.stopPropagation(); router.push(`/user/${author.id}/profile`); }}>
            {(author?.username?.charAt(0) ?? '?').toUpperCase()}
          </Avatar>
        </Grid>
        <Grid size={{ xs: 'grow' }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
              <Typography variant="subtitle2" fontWeight="bold" noWrap sx={{ '&:hover': { color: 'primary.main' } }} onClick={(e) => { e.stopPropagation(); router.push(`/user/${author.id}/profile`); }}>
                {author?.username}
              </Typography>
              {item.isModerated && (
                <Chip label="Moderated" color="error" size="small" sx={{ fontWeight: 700, fontSize: '0.7rem', height: 20, flexShrink: 0 }} />
              )}
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, ml: 1 }}>{formatDate(item.createdAt)}</Typography>
          </Box>
          {title && (
            <Typography 
              variant="h6" 
              fontWeight="bold" 
              sx={{ 
                mb: 1, 
                lineHeight: 1.3,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden'
              }}
            >
              {title}
            </Typography>
          )}
          <Typography 
            variant="body2" 
            color="text.secondary" 
            sx={{ 
              mb: 2, 
              display: '-webkit-box', 
              WebkitLineClamp: 3, 
              WebkitBoxOrient: 'vertical', 
              overflow: 'hidden' 
            }}
          >
            {content}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Chip 
              icon={<ChatBubbleOutlineIcon />} 
              label={item._count?.comments ?? item._count?.posts ?? 0} 
              size="small" 
              variant="outlined" 
              sx={{ 
                pl: 0.5,
                '& .MuiChip-icon': { 
                  ml: 1 
                } 
              }}
            />
            <Chip label={isPost ? 'Post' : 'Thread'} size="small" color={isPost ? 'secondary' : 'primary'} sx={{ fontWeight: 'bold' }} />
          </Box>
        </Grid>
      </Grid>
    </Paper>
  );
}

const WelcomeCard = () => (
  <Paper elevation={0} sx={{ p: 4, textAlign: 'center', borderRadius: 3, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
    <GroupsIcon sx={{ fontSize: 60, color: 'text.disabled', mb: 2 }} />
    <Typography variant="h6" gutterBottom>Your feed is quiet...</Typography>
    <Typography color="text.secondary" sx={{ mb: 3 }}>Follow other fans or pick a favorite team to see updates here.</Typography>
    <Button variant="contained" component={Link} href="/threads">Explore Discussions</Button>
  </Paper>
);

const NoFavoriteTeamCard = () => {
  const theme = useTheme();
  return (
    <Paper elevation={0} sx={{ p: 3, borderRadius: 3, bgcolor: theme.palette.mode === 'dark' ? 'rgba(16, 185, 129, 0.1)' : '#f0fdfa', border: 1, borderColor: 'primary.main' }}>
      <Typography variant="overline" color="primary.dark" fontWeight="bold">Favorite Team</Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, my: 1.5 }}>
        <Avatar sx={{ width: 56, height: 56, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
          <SportsSoccerIcon />
        </Avatar>
        <Box>
          <Typography variant="body2" fontWeight="bold">No team selected</Typography>
          <Typography variant="caption" color="text.secondary">Pick a team to see their threads and recent scores.</Typography>
        </Box>
      </Box>
      <Button variant="outlined" color="primary" size="small" component={Link} href="/threads">Browse Teams</Button>
    </Paper>
  );
};

const InteractionsCard = ({ interactions }: { interactions: any[] }) => (
  <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
    <Typography variant="h6" fontWeight="bold" sx={{ p: 1, mb: 1 }}>New Replies</Typography>
    {interactions.length > 0 ? (
      <Stack spacing={2}>
        {interactions.map((interaction: any) => (
          <InteractionItem key={interaction.id} interaction={interaction} />
        ))}
      </Stack>
    ) : (
      <Box sx={{ px: 1, pb: 1 }}>
        <Typography variant="body2" color="text.secondary">No replies yet. Start a discussion!</Typography>
      </Box>
    )}
  </Paper>
);

function InteractionItem({ interaction }: { interaction: any }) {
  const router = useRouter();
  const history = interaction.history?.[0];
  return (
    <Box onClick={() => router.push(`/threads/${interaction.threadId}#post-${interaction.id}`)} sx={{ display: 'flex', gap: 1.5, cursor: 'pointer', '&:hover .interaction-user': { color: 'primary.main' }}}>
      <Avatar src={interaction.author.avatar} sx={{ width: 32, height: 32, flexShrink: 0, bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: '0.875rem', fontWeight: 700 }}>{(interaction.author.username?.charAt(0) ?? '?').toUpperCase()}</Avatar>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" className="interaction-user" fontWeight="bold" noWrap sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{interaction.author.username}</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden', textOverflow: 'ellipsis' }}>{history?.content}</Typography>
      </Box>
    </Box>
  );
}

const FavoriteTeamCard = ({ team }: { team: any }) => {
  const theme = useTheme();
  return (
    <Paper elevation={0} sx={{ p: 3, borderRadius: 3, bgcolor: theme.palette.mode === 'dark' ? 'rgba(16, 185, 129, 0.1)' : '#f0fdfa', border: 1, borderColor: 'primary.main' }}>
      <Typography variant="overline" color="primary.dark" fontWeight="bold">Favorite Team</Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, my: 1.5, minWidth: 0 }}>
        <Avatar src={team.logo} sx={{ width: 56, height: 56, bgcolor: 'white', p: 0.5, flexShrink: 0 }}>{team.name.charAt(0)}</Avatar>
        <Typography variant="h5" fontWeight="bold" noWrap sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{team.name}</Typography>
      </Box>
    </Paper>
  );
};

const MatchScoresCard = ({ matches }: { matches: any[] }) => (
  <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, mb: 1 }}>
      <ScoreboardIcon color="secondary" />
      <Typography variant="h6" fontWeight="bold">Recent Scores</Typography>
    </Box>
    <Stack spacing={1.5}>
      {matches.map((match: any) => (
        <MatchScoreItem key={match.id} match={match} />
      ))}
    </Stack>
  </Paper>
);

function MatchScoreItem({ match }: { match: any }) {
  return (
    <Box sx={{ p: 1.5, borderRadius: 3, bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1, minWidth: 0 }}>
        <Avatar src={match.homeTeam.logo} sx={{ width: 24, height: 24, flexShrink: 0 }}>{match.homeTeam.name.charAt(0)}</Avatar>
        <Typography variant="body2" fontWeight="medium" noWrap sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{match.homeTeam.name}</Typography>
      </Box>
      <Box sx={{ px: 1, display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
        <Typography variant="body1" fontWeight="bold">{match.homeTeamScore}</Typography>
        <Typography variant="caption" color="text.disabled">-</Typography>
        <Typography variant="body1" fontWeight="bold">{match.awayTeamScore}</Typography>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1, minWidth: 0, justifyContent: 'flex-end' }}>
        <Typography variant="body2" fontWeight="medium" noWrap sx={{ textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis' }}>{match.awayTeam.name}</Typography>
        <Avatar src={match.awayTeam.logo} sx={{ width: 24, height: 24, flexShrink: 0 }}>{match.awayTeam.name.charAt(0)}</Avatar>
      </Box>
    </Box>
  );
}