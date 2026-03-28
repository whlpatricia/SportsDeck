'use client';

import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  CircularProgress,
  Container,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';

type Last10Result = 'W' | 'D' | 'L';

type TeamStanding = {
  id: number;
  name: string;
  logo: string | null;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  homeWon: number;
  homeDrawn: number;
  homeLost: number;
  awayWon: number;
  awayDrawn: number;
  awayLost: number;
  points: number;
  last10: Last10Result[];
  last10Wins: number;
  last10Losses: number;
};

type SortKey = 'points' | 'played' | 'won' | 'lost' | 'homeWon' | 'awayWon' | 'last10Wins';
type SortDir = 'asc' | 'desc';

interface Column {
  key: SortKey;
  label: string;
  sublabel?: string;
  align: 'left' | 'center' | 'right';
  minWidth?: number;
}

const COLUMNS: Column[] = [
  { key: 'points',    label: 'PTS',     sublabel: 'Points',       align: 'center', minWidth: 56 },
  { key: 'homeWon',   label: 'HOME',    sublabel: 'W-D-L',        align: 'center', minWidth: 80 },
  { key: 'awayWon',   label: 'AWAY',    sublabel: 'W-D-L',        align: 'center', minWidth: 80 },
  { key: 'won',       label: 'W',       sublabel: 'Wins',         align: 'center', minWidth: 48 },
  { key: 'lost',      label: 'L',       sublabel: 'Losses',       align: 'center', minWidth: 48 },
  { key: 'last10Wins',label: 'LAST 10', sublabel: 'Recent form',  align: 'center', minWidth: 144 },
  { key: 'played',    label: 'GP',      sublabel: 'Games Played', align: 'center', minWidth: 48 },
];

function Last10Badges({ results }: { results: Last10Result[] }) {
  const colorMap: Record<Last10Result, { bg: string; text: string }> = {
    W: { bg: 'rgba(16,185,129,0.15)', text: '#10b981' },
    D: { bg: 'rgba(234,179,8,0.15)',  text: '#ca8a04' },
    L: { bg: 'rgba(239,68,68,0.15)',  text: '#ef4444' },
  };

  return (
    <Box sx={{ display: 'flex', gap: 0.4, justifyContent: 'center', flexWrap: 'nowrap' }}>
      {results.map((r, i) => (
        <Box
          key={i}
          sx={{
            width: 20,
            height: 20,
            borderRadius: '50%',
            bgcolor: colorMap[r].bg,
            color: colorMap[r].text,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '0.6rem',
            fontWeight: 900,
            flexShrink: 0,
          }}
        >
          {r}
        </Box>
      ))}
      {/* pad empty slots so rows have consistent width */}
      {Array.from({ length: Math.max(0, 10 - results.length) }).map((_, i) => (
        <Box
          key={`empty-${i}`}
          sx={{
            width: 20,
            height: 20,
            borderRadius: '50%',
            bgcolor: 'action.disabledBackground',
            flexShrink: 0,
          }}
        />
      ))}
    </Box>
  );
}

function SortIcon({ column, sortKey, sortDir }: { column: SortKey; sortKey: SortKey; sortDir: SortDir }) {
  if (column !== sortKey) {
    return <UnfoldMoreIcon sx={{ fontSize: '0.9rem', opacity: 0.35, ml: 0.25 }} />;
  }
  return sortDir === 'desc'
    ? <ArrowDownwardIcon sx={{ fontSize: '0.9rem', ml: 0.25, color: 'primary.main' }} />
    : <ArrowUpwardIcon sx={{ fontSize: '0.9rem', ml: 0.25, color: 'primary.main' }} />;
}

function sortStandings(rows: TeamStanding[], key: SortKey, dir: SortDir): TeamStanding[] {
  return [...rows].sort((a, b) => {
    const diff = a[key] - b[key];
    return dir === 'desc' ? -diff : diff;
  });
}

export default function StandingsPage() {
  const [standings, setStandings] = useState<TeamStanding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('points');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/standings');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load standings.');
        if (!cancelled) {
          setStandings(data.standings ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load standings.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => { cancelled = true; };
  }, []);

  const handleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const sorted = sortStandings(standings, sortKey, sortDir);

  return (
    <Box component="main" sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default' }}>
      <Container maxWidth="lg" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 1, md: 3 } }}>
        <Stack spacing={3}>
          <Typography
            variant="h2"
            fontWeight={900}
            sx={{ fontSize: { xs: '2.3rem', md: '3.2rem' }, letterSpacing: '-0.04em' }}
          >
            Standings
          </Typography>

          {error && <Alert severity="error">{error}</Alert>}

          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
              <CircularProgress />
            </Box>
          ) : standings.length === 0 ? (
            <Paper
              elevation={0}
              sx={{ p: 4, border: 1, borderColor: 'divider', borderRadius: 3, bgcolor: 'background.paper' }}
            >
              <Typography variant="h6" fontWeight={800}>
                No standings data available yet.
              </Typography>
            </Paper>
          ) : (
            <Paper
              elevation={0}
              sx={{
                border: 1,
                borderColor: 'divider',
                borderRadius: 3,
                bgcolor: 'background.paper',
                overflow: 'hidden',
              }}
            >
              <Box sx={{ overflowX: 'auto' }}>
                <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', minWidth: 680 }}>
                  {/* Header */}
                  <Box component="thead">
                    <Box component="tr" sx={{ borderBottom: 2, borderColor: 'divider' }}>
                      {/* Rank */}
                      <Box
                        component="th"
                        sx={{
                          px: 2,
                          py: 1.5,
                          textAlign: 'center',
                          width: 40,
                          color: 'text.secondary',
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          letterSpacing: '0.06em',
                          userSelect: 'none',
                        }}
                      >
                        #
                      </Box>

                      {/* Team */}
                      <Box
                        component="th"
                        sx={{
                          px: 2,
                          py: 1.5,
                          textAlign: 'left',
                          color: 'text.secondary',
                          fontSize: '0.7rem',
                          fontWeight: 800,
                          letterSpacing: '0.06em',
                          userSelect: 'none',
                        }}
                      >
                        TEAM
                      </Box>

                      {/* Sortable columns */}
                      {COLUMNS.map((col) => (
                        <Box
                          key={col.key}
                          component="th"
                          onClick={() => handleSort(col.key)}
                          sx={{
                            px: { xs: 1, md: 2 },
                            py: 1.5,
                            textAlign: col.align,
                            minWidth: col.minWidth,
                            cursor: 'pointer',
                            userSelect: 'none',
                            color: sortKey === col.key ? 'primary.main' : 'text.secondary',
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            letterSpacing: '0.06em',
                            whiteSpace: 'nowrap',
                            transition: 'color 0.15s ease',
                            '&:hover': { color: 'text.primary' },
                          }}
                        >
                          <Box
                            sx={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: col.align === 'center' ? 'center' : 'flex-start',
                            }}
                          >
                            {col.label}
                            <SortIcon column={col.key} sortKey={sortKey} sortDir={sortDir} />
                          </Box>
                        </Box>
                      ))}
                    </Box>
                  </Box>

                  {/* Body */}
                  <Box component="tbody">
                    {sorted.map((team, idx) => {
                      const rank = idx + 1;
                      const isTop = rank <= 4;
                      const isRelegation = rank > sorted.length - 3;

                      return (
                        <Box
                          key={team.id}
                          component="tr"
                          sx={{
                            borderBottom: 1,
                            borderColor: 'divider',
                            transition: 'background-color 0.15s ease',
                            '&:last-of-type': { borderBottom: 0 },
                            '&:hover': { bgcolor: 'action.hover' },
                          }}
                        >
                          {/* Rank */}
                          <Box
                            component="td"
                            sx={{
                              px: 2,
                              py: 1.5,
                              textAlign: 'center',
                              position: 'relative',
                            }}
                          >
                            {/* Colored bar on left edge for top 4 / relegation */}
                            <Box
                              sx={{
                                position: 'absolute',
                                left: 0,
                                top: 0,
                                bottom: 0,
                                width: 3,
                                borderRadius: '0 2px 2px 0',
                                bgcolor: isTop
                                  ? 'primary.main'
                                  : isRelegation
                                  ? 'error.main'
                                  : 'transparent',
                              }}
                            />
                            <Typography
                              sx={{
                                fontSize: '0.85rem',
                                fontWeight: isTop || isRelegation ? 900 : 600,
                                color: isTop
                                  ? 'primary.main'
                                  : isRelegation
                                  ? 'error.main'
                                  : 'text.secondary',
                              }}
                            >
                              {rank}
                            </Typography>
                          </Box>

                          {/* Team name + logo */}
                          <Box component="td" sx={{ px: 2, py: 1.25 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                              {team.logo ? (
                                <Box
                                  component="img"
                                  src={team.logo}
                                  alt={team.name}
                                  sx={{
                                    width: 26,
                                    height: 26,
                                    objectFit: 'contain',
                                    flexShrink: 0,
                                  }}
                                />
                              ) : (
                                <Box
                                  sx={{
                                    width: 26,
                                    height: 26,
                                    borderRadius: '50%',
                                    bgcolor: 'action.disabledBackground',
                                    flexShrink: 0,
                                  }}
                                />
                              )}
                              <Typography
                                fontWeight={700}
                                noWrap
                                sx={{ fontSize: { xs: '0.82rem', md: '0.95rem' } }}
                              >
                                {team.name}
                              </Typography>
                            </Box>
                          </Box>

                          {/* Points */}
                          <Box
                            component="td"
                            sx={{ px: { xs: 1, md: 2 }, py: 1.5, textAlign: 'center' }}
                          >
                            <Typography
                              fontWeight={900}
                              sx={{
                                fontSize: '1rem',
                                color: sortKey === 'points' ? 'primary.main' : 'text.primary',
                              }}
                            >
                              {team.points}
                            </Typography>
                          </Box>

                          {/* Home W-D-L */}
                          <Box
                            component="td"
                            sx={{ px: { xs: 1, md: 2 }, py: 1.5, textAlign: 'center' }}
                          >
                            <Typography
                              sx={{ fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap' }}
                            >
                              <Box component="span" sx={{ color: '#10b981', fontWeight: 800 }}>
                                {team.homeWon}
                              </Box>
                              <Box component="span" sx={{ color: 'text.disabled' }}>{' - '}</Box>
                              <Box component="span" sx={{ color: '#ca8a04', fontWeight: 800 }}>
                                {team.homeDrawn}
                              </Box>
                              <Box component="span" sx={{ color: 'text.disabled' }}>{' - '}</Box>
                              <Box component="span" sx={{ color: '#ef4444', fontWeight: 800 }}>
                                {team.homeLost}
                              </Box>
                            </Typography>
                          </Box>

                          {/* Away W-D-L */}
                          <Box
                            component="td"
                            sx={{ px: { xs: 1, md: 2 }, py: 1.5, textAlign: 'center' }}
                          >
                            <Typography
                              sx={{ fontSize: '0.85rem', fontWeight: 600, whiteSpace: 'nowrap' }}
                            >
                              <Box component="span" sx={{ color: '#10b981', fontWeight: 800 }}>
                                {team.awayWon}
                              </Box>
                              <Box component="span" sx={{ color: 'text.disabled' }}>{' - '}</Box>
                              <Box component="span" sx={{ color: '#ca8a04', fontWeight: 800 }}>
                                {team.awayDrawn}
                              </Box>
                              <Box component="span" sx={{ color: 'text.disabled' }}>{' - '}</Box>
                              <Box component="span" sx={{ color: '#ef4444', fontWeight: 800 }}>
                                {team.awayLost}
                              </Box>
                            </Typography>
                          </Box>

                          {/* Wins */}
                          <Box
                            component="td"
                            sx={{ px: { xs: 1, md: 2 }, py: 1.5, textAlign: 'center' }}
                          >
                            <Typography sx={{ fontSize: '0.9rem', fontWeight: 700 }}>
                              {team.won}
                            </Typography>
                          </Box>

                          {/* Losses */}
                          <Box
                            component="td"
                            sx={{ px: { xs: 1, md: 2 }, py: 1.5, textAlign: 'center' }}
                          >
                            <Typography sx={{ fontSize: '0.9rem', fontWeight: 700 }}>
                              {team.lost}
                            </Typography>
                          </Box>

                          {/* Last 10 */}
                          <Box
                            component="td"
                            sx={{ px: { xs: 1, md: 2 }, py: 1.5, textAlign: 'center' }}
                          >
                            <Last10Badges results={team.last10} />
                          </Box>

                          {/* Games Played */}
                          <Box
                            component="td"
                            sx={{ px: { xs: 1, md: 2 }, py: 1.5, textAlign: 'center' }}
                          >
                            <Typography sx={{ fontSize: '0.9rem', fontWeight: 700, color: 'text.secondary' }}>
                              {team.played}
                            </Typography>
                          </Box>
                        </Box>
                      );
                    })}
                  </Box>
                </Box>
              </Box>

              {/* Legend */}
              <Box
                sx={{
                  display: 'flex',
                  gap: 3,
                  px: 2,
                  py: 1.5,
                  borderTop: 1,
                  borderColor: 'divider',
                  flexWrap: 'wrap',
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: 'primary.main' }} />
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    Top 4 — Qualification
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: 'error.main' }} />
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    Bottom 3 — Relegation
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, ml: 'auto' }}>
                  {(['W', 'D', 'L'] as Last10Result[]).map((r) => {
                    const colors: Record<Last10Result, string> = {
                      W: '#10b981', D: '#ca8a04', L: '#ef4444',
                    };
                    const labels: Record<Last10Result, string> = {
                      W: 'Win', D: 'Draw', L: 'Loss',
                    };
                    return (
                      <Box key={r} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Box
                          sx={{
                            width: 14,
                            height: 14,
                            borderRadius: '50%',
                            bgcolor: `${colors[r]}22`,
                            color: colors[r],
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.55rem',
                            fontWeight: 900,
                          }}
                        >
                          {r}
                        </Box>
                        <Typography variant="caption" color="text.secondary" fontWeight={600}>
                          {labels[r]}
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            </Paper>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
