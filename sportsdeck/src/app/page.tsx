'use client';

import React, { useEffect, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Container,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import SportsSoccerIcon from '@mui/icons-material/SportsSoccer';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import ForumIcon from '@mui/icons-material/Forum';
import ArticleIcon from '@mui/icons-material/Article';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import { useAuth } from '@/components/AuthProvider';
import { useColorMode } from '@/components/ThemeRegistry/ThemeRegistry';

type TeamStanding = {
  id: number;
  name: string;
  logo: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  points: number;
};

type MatchItem = {
  id: number;
  matchDate: string;
  status: string;
  homeTeamScore: number | null;
  awayTeamScore: number | null;
  homeTeam: { id: number; name: string; logo: string | null };
  awayTeam: { id: number; name: string; logo: string | null };
};

function formatDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatStatus(status: string) {
  const s = status.toUpperCase();
  if (s === 'FINISHED' || s === 'TIMED') return 'FT';
  if (s === 'IN_PLAY' || s === 'LIVE') return 'LIVE';
  if (s === 'PAUSED') return 'HT';
  if (s === 'SCHEDULED') return 'UPCOMING';
  return s.replace(/_/g, ' ');
}

function isLive(status: string) {
  const s = status.toUpperCase();
  return s === 'IN_PLAY' || s === 'LIVE' || s === 'PAUSED';
}

function isFinished(status: string) {
  const s = status.toUpperCase();
  return s === 'FINISHED' || s === 'TIMED';
}

// ─── Feature card data ────────────────────────────────────────────────────────

const FEATURES = [
  {
    href: '/matches',
    icon: <CalendarMonthIcon sx={{ fontSize: 32 }} />,
    title: 'Matches',
    description: 'Follow live scores, upcoming fixtures, and full results — day by day.',
    color: '#3b82f6',
  },
  {
    href: '/standings',
    icon: <EmojiEventsIcon sx={{ fontSize: 32 }} />,
    title: 'Standings',
    description: 'Track the league table with points, home/away records, and recent form.',
    color: '#10b981',
  },
  {
    href: '/threads',
    icon: <ForumIcon sx={{ fontSize: 32 }} />,
    title: 'Threads',
    description: 'Join match threads, share opinions, and react to every goal in real time.',
    color: '#f59e0b',
  },
  {
    href: '/digests',
    icon: <ArticleIcon sx={{ fontSize: 32 }} />,
    title: 'Digests',
    description: 'AI-generated daily recaps covering results, fan sentiment, and standings.',
    color: '#8b5cf6',
  },
];

// ─── Sub-components ───────────────────────────────────────────────────────────

function FeatureCard({ href, icon, title, description, color }: (typeof FEATURES)[0]) {
  return (
    <Paper
      component={Link}
      href={href}
      elevation={0}
      sx={{
        p: 3,
        border: 1,
        borderColor: 'divider',
        borderRadius: 3,
        bgcolor: 'background.paper',
        textDecoration: 'none',
        color: 'text.primary',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        transition: 'border-color 0.2s ease, transform 0.2s ease',
        '&:hover': {
          borderColor: color,
          transform: 'translateY(-3px)',
        },
      }}
    >
      <Box sx={{ color, display: 'inline-flex' }}>{icon}</Box>
      <Typography fontWeight={800} sx={{ fontSize: '1.1rem' }}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
        {description}
      </Typography>
    </Paper>
  );
}

function StandingsPreview() {
  const [rows, setRows] = useState<TeamStanding[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/standings')
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setRows((d.standings ?? []).slice(0, 6));
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  return (
    <Paper
      elevation={0}
      sx={{ border: 1, borderColor: 'divider', borderRadius: 3, bgcolor: 'background.paper', overflow: 'hidden' }}
    >
      <Box sx={{ px: 2.5, py: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <EmojiEventsIcon sx={{ fontSize: 18, color: 'primary.main' }} />
          <Typography fontWeight={800} sx={{ fontSize: '0.95rem', letterSpacing: '0.03em' }}>
            STANDINGS
          </Typography>
        </Box>
        <Button
          component={Link}
          href="/standings"
          endIcon={<ArrowForwardIcon sx={{ fontSize: '0.9rem !important' }} />}
          size="small"
          sx={{ fontWeight: 700, fontSize: '0.78rem', color: 'primary.main', p: 0.5 }}
        >
          Full table
        </Button>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={24} />
        </Box>
      ) : rows.length === 0 ? (
        <Box sx={{ px: 2.5, py: 3 }}>
          <Typography variant="body2" color="text.secondary">No standings data available.</Typography>
        </Box>
      ) : (
        <>
          {/* Column headers */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '28px minmax(0,1fr) 36px 36px 36px 44px',
              px: 2,
              py: 0.75,
              borderBottom: 1,
              borderColor: 'divider',
            }}
          >
            {['#', 'Team', 'P', 'W', 'L', 'PTS'].map((h) => (
              <Typography
                key={h}
                sx={{
                  fontSize: '0.65rem',
                  fontWeight: 800,
                  color: 'text.disabled',
                  letterSpacing: '0.06em',
                  textAlign: h === 'Team' ? 'left' : 'center',
                }}
              >
                {h}
              </Typography>
            ))}
          </Box>

          {rows.map((team, idx) => {
            const rank = idx + 1;
            const isTop = rank <= 4;
            return (
              <Box
                key={team.id}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '28px minmax(0,1fr) 36px 36px 36px 44px',
                  px: 2,
                  py: 1,
                  alignItems: 'center',
                  borderBottom: idx < rows.length - 1 ? 1 : 0,
                  borderColor: 'divider',
                  '&:hover': { bgcolor: 'action.hover' },
                  transition: 'background-color 0.15s',
                  position: 'relative',
                }}
              >
                <Box
                  sx={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 3,
                    bgcolor: isTop ? 'primary.main' : 'transparent',
                    borderRadius: '0 2px 2px 0',
                  }}
                />
                <Typography
                  sx={{
                    fontSize: '0.8rem',
                    fontWeight: isTop ? 900 : 600,
                    color: isTop ? 'primary.main' : 'text.secondary',
                    textAlign: 'center',
                  }}
                >
                  {rank}
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                  {team.logo ? (
                    <Box
                      component="img"
                      src={team.logo}
                      alt={team.name}
                      sx={{ width: 20, height: 20, objectFit: 'contain', flexShrink: 0 }}
                    />
                  ) : (
                    <Box sx={{ width: 20, height: 20, borderRadius: '50%', bgcolor: 'action.disabledBackground', flexShrink: 0 }} />
                  )}
                  <Typography noWrap fontWeight={700} sx={{ fontSize: '0.85rem' }}>
                    {team.name}
                  </Typography>
                </Box>
                {[team.played, team.won, team.lost].map((val, i) => (
                  <Typography key={i} sx={{ fontSize: '0.82rem', fontWeight: 600, color: 'text.secondary', textAlign: 'center' }}>
                    {val}
                  </Typography>
                ))}
                <Typography sx={{ fontSize: '0.9rem', fontWeight: 900, color: 'primary.main', textAlign: 'center' }}>
                  {team.points}
                </Typography>
              </Box>
            );
          })}
        </>
      )}
    </Paper>
  );
}

function RecentMatches() {
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const today = formatDateKey(new Date());

    const tryDate = async (date: string) => {
      const res = await fetch(`/api/matches?date=${date}&pageSize=4`);
      const data = await res.json();
      return (data.items ?? []) as MatchItem[];
    };

    const load = async () => {
      try {
        let items = await tryDate(formatDateKey(new Date()));
        // walk backwards up to 7 days if today has no matches
        let offset = 1;
        while (items.length === 0 && offset <= 7) {
          const d = new Date();
          d.setDate(d.getDate() - offset);
          items = await tryDate(formatDateKey(d));
          offset++;
        }
        if (!cancelled) setMatches(items.slice(0, 4));
      } catch {
        // silently ignore
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => { cancelled = true; };
  }, []);

  return (
    <Paper
      elevation={0}
      sx={{ border: 1, borderColor: 'divider', borderRadius: 3, bgcolor: 'background.paper', overflow: 'hidden' }}
    >
      <Box sx={{ px: 2.5, py: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SportsSoccerIcon sx={{ fontSize: 18, color: 'primary.main' }} />
          <Typography fontWeight={800} sx={{ fontSize: '0.95rem', letterSpacing: '0.03em' }}>
            RECENT MATCHES
          </Typography>
        </Box>
        <Button
          component={Link}
          href="/matches"
          endIcon={<ArrowForwardIcon sx={{ fontSize: '0.9rem !important' }} />}
          size="small"
          sx={{ fontWeight: 700, fontSize: '0.78rem', color: 'primary.main', p: 0.5 }}
        >
          All matches
        </Button>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={24} />
        </Box>
      ) : matches.length === 0 ? (
        <Box sx={{ px: 2.5, py: 3 }}>
          <Typography variant="body2" color="text.secondary">No recent matches found.</Typography>
        </Box>
      ) : (
        matches.map((match, idx) => {
          const live = isLive(match.status);
          const finished = isFinished(match.status);
          const statusLabel = formatStatus(match.status);

          return (
            <Box
              key={match.id}
              sx={{
                px: 2,
                py: 1.25,
                borderBottom: idx < matches.length - 1 ? 1 : 0,
                borderColor: 'divider',
                display: 'grid',
                gridTemplateColumns: 'minmax(0,1fr) auto minmax(0,1fr)',
                gap: 1,
                alignItems: 'center',
                '&:hover': { bgcolor: 'action.hover' },
                transition: 'background-color 0.15s',
              }}
            >
              {/* Home team */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, justifyContent: 'flex-end' }}>
                <Typography noWrap fontWeight={700} sx={{ fontSize: '0.85rem' }}>
                  {match.homeTeam.name}
                </Typography>
                {match.homeTeam.logo && (
                  <Box
                    component="img"
                    src={match.homeTeam.logo}
                    alt={match.homeTeam.name}
                    sx={{ width: 20, height: 20, objectFit: 'contain', flexShrink: 0 }}
                  />
                )}
              </Box>

              {/* Score / status */}
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25, minWidth: 64 }}>
                {finished || live ? (
                  <Typography
                    fontWeight={900}
                    sx={{ fontSize: '1rem', lineHeight: 1, letterSpacing: '-0.02em' }}
                  >
                    {match.homeTeamScore ?? '-'} – {match.awayTeamScore ?? '-'}
                  </Typography>
                ) : (
                  <Typography fontWeight={700} sx={{ fontSize: '0.85rem', color: 'text.secondary' }}>
                    vs
                  </Typography>
                )}
                <Typography
                  sx={{
                    fontSize: '0.6rem',
                    fontWeight: 900,
                    letterSpacing: '0.06em',
                    px: 0.75,
                    py: 0.2,
                    borderRadius: 0.75,
                    bgcolor: live
                      ? 'rgba(239,68,68,0.12)'
                      : finished
                      ? 'action.hover'
                      : 'rgba(59,130,246,0.12)',
                    color: live ? '#ef4444' : finished ? 'text.secondary' : '#3b82f6',
                  }}
                >
                  {statusLabel}
                </Typography>
              </Box>

              {/* Away team */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {match.awayTeam.logo && (
                  <Box
                    component="img"
                    src={match.awayTeam.logo}
                    alt={match.awayTeam.name}
                    sx={{ width: 20, height: 20, objectFit: 'contain', flexShrink: 0 }}
                  />
                )}
                <Typography noWrap fontWeight={700} sx={{ fontSize: '0.85rem' }}>
                  {match.awayTeam.name}
                </Typography>
              </Box>
            </Box>
          );
        })
      )}
    </Paper>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function Home() {
  const { user, loading } = useAuth();
  const { mode } = useColorMode();
  const dark = mode === 'dark';

  return (
    <Box component="main" sx={{ bgcolor: 'background.default' }}>

      {/* ── Hero ── */}
      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          bgcolor: dark ? '#0a1628' : '#f0fdf9',
          py: { xs: 8, md: 12 },
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        {/* Background decoration */}
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            background: dark
              ? 'radial-gradient(ellipse 80% 60% at 60% 50%, rgba(16,185,129,0.12) 0%, transparent 70%), radial-gradient(ellipse 50% 70% at 90% 80%, rgba(59,130,246,0.08) 0%, transparent 60%)'
              : 'radial-gradient(ellipse 80% 60% at 60% 50%, rgba(16,185,129,0.18) 0%, transparent 70%), radial-gradient(ellipse 50% 70% at 90% 80%, rgba(59,130,246,0.08) 0%, transparent 60%)',
            pointerEvents: 'none',
          }}
        />
        {/* Grid lines */}
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            backgroundImage: dark
              ? 'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)'
              : 'linear-gradient(rgba(0,0,0,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.04) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
            pointerEvents: 'none',
          }}
        />
        {/* Faint circle accent */}
        <Box
          sx={{
            position: 'absolute',
            right: { xs: -120, md: -60 },
            top: '50%',
            transform: 'translateY(-50%)',
            width: { xs: 300, md: 480 },
            height: { xs: 300, md: 480 },
            borderRadius: '50%',
            border: dark ? '2px solid rgba(16,185,129,0.12)' : '2px solid rgba(16,185,129,0.25)',
            pointerEvents: 'none',
            display: { xs: 'none', sm: 'block', md: 'none' },
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            right: { xs: -160, md: -100 },
            top: '50%',
            transform: 'translateY(-50%)',
            width: { xs: 400, md: 640 },
            height: { xs: 400, md: 640 },
            borderRadius: '50%',
            border: dark ? '1px solid rgba(16,185,129,0.06)' : '1px solid rgba(16,185,129,0.15)',
            pointerEvents: 'none',
            display: { xs: 'none', sm: 'block', md: 'none' },
          }}
        />

        <Container maxWidth="lg" sx={{ position: 'relative' }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
              gap: { xs: 5, md: 6 },
              alignItems: 'center',
            }}
          >
          <Stack spacing={4}>
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25 }}>
              <Box
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  bgcolor: '#10b981',
                  boxShadow: '0 0 0 3px rgba(16,185,129,0.25)',
                  animation: 'pulse 2s cubic-bezier(0.4,0,0.6,1) infinite',
                  '@keyframes pulse': {
                    '0%, 100%': { opacity: 1 },
                    '50%': { opacity: 0.5 },
                  },
                }}
              />
              <Typography
                sx={{
                  fontSize: '0.75rem',
                  fontWeight: 800,
                  letterSpacing: '0.12em',
                  color: '#10b981',
                  textTransform: 'uppercase',
                }}
              >
                Live · Premier League
              </Typography>
            </Box>

            <Box>
              <Typography
                component="h1"
                sx={{
                  fontSize: { xs: '3rem', sm: '4rem', md: '5.5rem' },
                  fontWeight: 900,
                  lineHeight: 0.95,
                  letterSpacing: '-0.04em',
                  color: dark ? '#fff' : 'text.primary',
                }}
              >
                Sports
                <Box
                  component="span"
                  sx={{
                    display: 'block',
                    background: 'linear-gradient(90deg, #10b981, #3b82f6)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                  }}
                >
                  Deck
                </Box>
              </Typography>
            </Box>

            <Typography
              sx={{
                fontSize: { xs: '1rem', md: '1.2rem' },
                color: dark ? 'rgba(255,255,255,0.6)' : 'text.secondary',
                lineHeight: 1.7,
                maxWidth: 480,
              }}
            >
              Your home for live scores, league standings, match threads, and AI‑powered daily digests — all in one place.
            </Typography>

            {!loading && (
              <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                {user ? (
                  <>
                    <Button
                      component={Link}
                      href="/standings"
                      variant="contained"
                      size="large"
                      sx={{
                        px: 3.5,
                        py: 1.4,
                        fontSize: '1rem',
                        fontWeight: 800,
                        bgcolor: '#10b981',
                        '&:hover': { bgcolor: '#059669' },
                        borderRadius: 2,
                      }}
                    >
                      View Standings
                    </Button>
                    <Button
                      component={Link}
                      href="/matches"
                      variant="outlined"
                      size="large"
                      sx={{
                        px: 3.5,
                        py: 1.4,
                        fontSize: '1rem',
                        fontWeight: 800,
                        borderColor: dark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.2)',
                        color: dark ? '#fff' : 'text.primary',
                        borderRadius: 2,
                        '&:hover': {
                          borderColor: dark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.4)',
                          bgcolor: dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
                        },
                      }}
                    >
                      Today's Matches
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      component={Link}
                      href="/signup"
                      variant="contained"
                      size="large"
                      sx={{
                        px: 3.5,
                        py: 1.4,
                        fontSize: '1rem',
                        fontWeight: 800,
                        bgcolor: '#10b981',
                        '&:hover': { bgcolor: '#059669' },
                        borderRadius: 2,
                      }}
                    >
                      Join Free
                    </Button>
                    <Button
                      component={Link}
                      href="/standings"
                      variant="outlined"
                      size="large"
                      sx={{
                        px: 3.5,
                        py: 1.4,
                        fontSize: '1rem',
                        fontWeight: 800,
                        borderColor: dark ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.2)',
                        color: dark ? '#fff' : 'text.primary',
                        borderRadius: 2,
                        '&:hover': {
                          borderColor: dark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.4)',
                          bgcolor: dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)',
                        },
                      }}
                    >
                      View Standings
                    </Button>
                  </>
                )}
              </Stack>
            )}

            {/* Stats bar */}
            <Stack direction="row" spacing={4} sx={{ pt: 1 }}>
              {[
                { value: 'Live', label: 'Scores' },
                { value: 'AI', label: 'Digests' },
                { value: '24/7', label: 'Coverage' },
              ].map(({ value, label }) => (
                <Box key={label}>
                  <Typography
                    sx={{
                      fontSize: '1.4rem',
                      fontWeight: 900,
                      color: dark ? '#fff' : 'text.primary',
                      lineHeight: 1,
                    }}
                  >
                    {value}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: '0.75rem',
                      color: dark ? 'rgba(255,255,255,0.45)' : 'text.secondary',
                      fontWeight: 600,
                    }}
                  >
                    {label}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </Stack>

          {/* YouTube video embed */}
          <Box
            sx={{
              display: { xs: 'none', md: 'flex' },
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <Box
              sx={{
                width: '100%',
                borderRadius: 3,
                overflow: 'hidden',
                boxShadow: dark
                  ? '0 8px 40px rgba(0,0,0,0.5)'
                  : '0 8px 40px rgba(0,0,0,0.15)',
                border: 1,
                borderColor: dark ? 'rgba(255,255,255,0.08)' : 'divider',
                aspectRatio: '16 / 9',
              }}
            >
              <Box
                component="iframe"
                src="https://www.youtube.com/embed/3U169AYJY38"
                title="SportsDeck highlight video"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                sx={{
                  width: '100%',
                  height: '100%',
                  border: 'none',
                  display: 'block',
                }}
              />
            </Box>
          </Box>
          </Box>
        </Container>
      </Box>

      {/* ── Feature cards ── */}
      <Container maxWidth="lg" sx={{ py: { xs: 5, md: 7 } }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
            gap: { xs: 1.5, md: 2 },
          }}
        >
          {FEATURES.map((f) => (
            <FeatureCard key={f.href} {...f} />
          ))}
        </Box>
      </Container>

      {/* ── Live snapshot: standings + matches ── */}
      <Box sx={{ bgcolor: 'background.paper', borderTop: 1, borderBottom: 1, borderColor: 'divider', py: { xs: 5, md: 7 } }}>
        <Container maxWidth="lg">
          <Typography
            fontWeight={900}
            sx={{ fontSize: { xs: '1.6rem', md: '2rem' }, letterSpacing: '-0.03em', mb: 3 }}
          >
            League Snapshot
          </Typography>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
              gap: 3,
              alignItems: 'start',
            }}
          >
            <StandingsPreview />
            <RecentMatches />
          </Box>
        </Container>
      </Box>

      {/* ── Community CTA (shown only to guests) ── */}
      {!loading && !user && (
        <Box sx={{ py: { xs: 6, md: 9 } }}>
          <Container maxWidth="md">
            <Box
              sx={{
                textAlign: 'center',
                px: { xs: 2, md: 6 },
                py: { xs: 5, md: 7 },
                border: 1,
                borderColor: 'divider',
                borderRadius: 4,
                bgcolor: 'background.paper',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <Box
                sx={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'radial-gradient(ellipse 70% 60% at 50% 0%, rgba(16,185,129,0.06) 0%, transparent 70%)',
                  pointerEvents: 'none',
                }}
              />
              <SportsSoccerIcon sx={{ fontSize: 48, color: 'primary.main', mb: 2, opacity: 0.9 }} />
              <Typography
                fontWeight={900}
                sx={{ fontSize: { xs: '1.8rem', md: '2.4rem' }, letterSpacing: '-0.03em', mb: 1.5 }}
              >
                Join the conversation
              </Typography>
              <Typography
                color="text.secondary"
                sx={{ fontSize: '1.05rem', lineHeight: 1.7, mb: 4, maxWidth: 480, mx: 'auto' }}
              >
                Create a free account to post in match threads, vote in polls, follow other fans, and personalise your feed.
              </Typography>
              <Stack direction="row" spacing={2} justifyContent="center" flexWrap="wrap" useFlexGap>
                <Button
                  component={Link}
                  href="/signup"
                  variant="contained"
                  color="primary"
                  size="large"
                  sx={{ px: 4, py: 1.4, fontSize: '1rem', fontWeight: 800, borderRadius: 2 }}
                >
                  Create Account
                </Button>
                <Button
                  component={Link}
                  href="/login"
                  variant="outlined"
                  color="primary"
                  size="large"
                  sx={{ px: 4, py: 1.4, fontSize: '1rem', fontWeight: 800, borderRadius: 2 }}
                >
                  Sign In
                </Button>
              </Stack>
            </Box>
          </Container>
        </Box>
      )}

    </Box>
  );
}
