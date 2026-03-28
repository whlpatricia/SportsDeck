'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  CircularProgress,
  Container,
  IconButton,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { useRouter } from 'next/navigation';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';

type MatchdayResponse = {
  selectedDate: string;
  weekStart: string;
  weekEnd: string;
  days: { date: string; matchCount: number }[];
};

type MatchItem = {
  id: number;
  matchDate: string;
  venue: string;
  status: string;
  homeTeamScore: number | null;
  awayTeamScore: number | null;
  homeTeam: { id: number; name: string; logo: string | null };
  awayTeam: { id: number; name: string; logo: string | null };
  league: { id: number; name: string };
};

function formatDateKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseLocalDate(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function shiftDate(dateKey: string, deltaDays: number) {
  const date = parseLocalDate(dateKey);
  date.setDate(date.getDate() + deltaDays);
  return formatDateKey(date);
}

function formatWeekRangeLabel(startDateKey: string, endDateKey: string) {
  const start = parseLocalDate(startDateKey);
  const end = parseLocalDate(endDateKey);
  const startMonth = start.toLocaleDateString(undefined, { month: 'short' });
  const endMonth = end.toLocaleDateString(undefined, { month: 'short' });
  const startDay = start.getDate();
  const endDay = end.getDate();

  if (startMonth === endMonth) {
    return `${startMonth} ${startDay} - ${endDay}`;
  }

  return `${startMonth} ${startDay} - ${endMonth} ${endDay}`;
}

function formatSelectedHeading(dateKey: string) {
  return parseLocalDate(dateKey).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

function formatDayShort(dateKey: string) {
  return parseLocalDate(dateKey).toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase();
}

function formatMonthDay(dateKey: string) {
  const date = parseLocalDate(dateKey);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function formatStatus(status: string) {
  const normalized = status.toUpperCase();
  if (normalized === 'FINISHED') return 'FINAL';
  if (normalized === 'TIMED') return 'FINAL';
  if (normalized === 'IN_PLAY' || normalized === 'LIVE') return 'LIVE';
  if (normalized === 'PAUSED') return 'HALF';
  if (normalized === 'SCHEDULED') return 'UPCOMING';
  return normalized.replaceAll('_', '/');
}

function formatKickoff(matchDate: string) {
  return new Date(matchDate).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function scoreValue(score: number | null) {
  return score ?? '-';
}

function TeamRow({
  name,
  logo,
  score,
}: {
  name: string;
  logo: string | null;
  score: number | null;
}) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr) auto', alignItems: 'center', gap: 1.5 }}>
      <Box
        component="img"
        src={logo ?? undefined}
        alt={name}
        sx={{ width: 34, height: 34, objectFit: 'contain', borderRadius: '50%', bgcolor: 'background.paper' }}
      />
      <Typography variant="h6" fontWeight={800} sx={{ fontSize: { xs: '1rem', sm: '1.15rem' }, lineHeight: 1.1 }}>
        {name}
      </Typography>
      <Typography variant="h4" fontWeight={900} sx={{ fontSize: { xs: '1.75rem', sm: '2.1rem' }, lineHeight: 1 }}>
        {scoreValue(score)}
      </Typography>
    </Box>
  );
}

const PAGE_SIZE = 10;
const TODAY_KEY = formatDateKey(new Date());

export default function MatchesPage() {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(() => TODAY_KEY);
  const [matchday, setMatchday] = useState<MatchdayResponse | null>(null);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [matchPage, setMatchPage] = useState(1);
  const [hasMoreMatches, setHasMoreMatches] = useState(false);
  const [loadingMatchday, setLoadingMatchday] = useState(false);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [loadingMoreMatches, setLoadingMoreMatches] = useState(false);
  const [error, setError] = useState('');

  const [navigatingMatchId, setNavigatingMatchId] = useState<number | null>(null);

  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  // Load matchday (week strip) whenever selectedDate changes
  useEffect(() => {
    if (!selectedDate) return;

    let cancelled = false;
    const loadMatchday = async () => {
      setLoadingMatchday(true);
      setError('');

      try {
        const response = await fetch(`/api/matchday?date=${selectedDate}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to load matchday.');
        }

        if (!cancelled) {
          setMatchday(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load matchday.');
          setMatchday(null);
        }
      } finally {
        if (!cancelled) {
          setLoadingMatchday(false);
        }
      }
    };

    void loadMatchday();

    return () => {
      cancelled = true;
    };
  }, [selectedDate]);

  // Load first page of matches when selectedDate changes
  useEffect(() => {
    if (!selectedDate) return;

    let cancelled = false;
    const loadMatches = async () => {
      setLoadingMatches(true);
      setError('');
      setMatches([]);
      setMatchPage(1);
      setHasMoreMatches(false);

      try {
        const response = await fetch(`/api/matches?date=${selectedDate}&page=1&pageSize=${PAGE_SIZE}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to load matches.');
        }

        if (!cancelled) {
          setMatches(data.items ?? []);
          setMatchPage(data.page ?? 1);
          setHasMoreMatches((data.page ?? 1) < (data.totalPages ?? 1));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load matches.');
          setMatches([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingMatches(false);
        }
      }
    };

    void loadMatches();

    return () => {
      cancelled = true;
    };
  }, [selectedDate]);

  // Load next page when scrolling near the bottom
  const loadNextMatchPage = useCallback(async () => {
    if (loadingMatches || loadingMoreMatches || !hasMoreMatches) return;

    setLoadingMoreMatches(true);
    try {
      const nextPage = matchPage + 1;
      const response = await fetch(
        `/api/matches?date=${selectedDate}&page=${nextPage}&pageSize=${PAGE_SIZE}`,
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to load matches.');
      }

      setMatches((prev) => [...prev, ...(data.items ?? [])]);
      setMatchPage(data.page ?? nextPage);
      setHasMoreMatches((data.page ?? nextPage) < (data.totalPages ?? 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load matches.');
    } finally {
      setLoadingMoreMatches(false);
    }
  }, [loadingMatches, loadingMoreMatches, hasMoreMatches, matchPage, selectedDate]);

  // IntersectionObserver on the sentinel div
  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasMoreMatches) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadNextMatchPage();
        }
      },
      { rootMargin: '200px 0px' },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMoreMatches, loadNextMatchPage]);

  const weekLabel = useMemo(() => {
    if (!matchday) return '';
    return formatWeekRangeLabel(matchday.weekStart, matchday.weekEnd);
  }, [matchday]);

  const shiftWeek = (direction: number) => {
    if (!matchday) return;
    setSelectedDate(shiftDate(matchday.selectedDate, direction * 7));
  };

  const handleMatchClick = async (matchId: number) => {
    if (navigatingMatchId !== null) return;
    setNavigatingMatchId(matchId);
    try {
      const res = await fetch(`/api/threads?matchId=${matchId}&pageSize=1`);
      const data = await res.json();
      const thread = data?.threads?.data?.[0];
      if (thread?.id) {
        router.push(`/threads/${thread.id}`);
      }
    } catch {
      // silently ignore — no thread for this match
    } finally {
      setNavigatingMatchId(null);
    }
  };

  const handleWeekBarClick = () => {
    const input = dateInputRef.current;
    if (!input) return;
    if (typeof input.showPicker === 'function') {
      input.showPicker();
    } else {
      input.click();
    }
  };

  const handleCalendarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    if (value) {
      setSelectedDate(value);
    }
  };

  const pageLoading = !selectedDate || (loadingMatchday && !matchday) || (loadingMatches && matches.length === 0);

  return (
    <Box
      component="main"
      sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default' }}
    >
      <Container maxWidth="md" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 3 } }}>
        <Stack spacing={4}>
          <Box>
            <Typography variant="h2" fontWeight={900} sx={{ fontSize: { xs: '2.3rem', md: '3.2rem' }, letterSpacing: '-0.04em' }}>
              Matches
            </Typography>
          </Box>

          {error ? <Alert severity="error">{error}</Alert> : null}

          {/* Week navigation bar */}
          <Paper
            elevation={0}
            sx={{
              display: 'inline-flex',
              alignSelf: 'flex-start',
              alignItems: 'center',
              gap: 1.5,
              border: 1,
              borderColor: 'divider',
              px: 1,
              py: 0.75,
              borderRadius: 3,
              bgcolor: 'background.paper',
              position: 'relative',
            }}
          >
            <IconButton onClick={() => shiftWeek(-1)} disabled={!matchday}>
              <ChevronLeftIcon />
            </IconButton>

            <Box
              onClick={handleWeekBarClick}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                cursor: 'pointer',
                px: 1,
                py: 0.5,
                borderRadius: 2,
                minWidth: 120,
                justifyContent: 'center',
                '&:hover': { bgcolor: 'action.hover' },
                transition: 'background-color 0.15s ease',
                position: 'relative',
              }}
            >
              <CalendarMonthOutlinedIcon fontSize="small" color="action" />
              <Typography variant="h6" fontWeight={800} sx={{ fontSize: '1rem' }}>
                {weekLabel || 'Loading'}
              </Typography>
              {/* Hidden native date input — opened programmatically via showPicker() */}
              <Box
                component="input"
                ref={dateInputRef}
                type="date"
                value={selectedDate}
                onChange={handleCalendarChange}
                sx={{
                  position: 'absolute',
                  opacity: 0,
                  pointerEvents: 'none',
                  width: '1px',
                  height: '1px',
                  overflow: 'hidden',
                }}
              />
            </Box>

            <IconButton onClick={() => shiftWeek(1)} disabled={!matchday}>
              <ChevronRightIcon />
            </IconButton>
          </Paper>

          {pageLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              {/* Day cards */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                  gap: { xs: 0.75, md: 1.5 },
                }}
              >
                {matchday?.days.map((day) => {
                  const isSelected = day.date === matchday.selectedDate;
                  const isToday = day.date === TODAY_KEY;
                  const dayNumber = parseLocalDate(day.date).getDate();
                  return (
                    <Paper
                      key={day.date}
                      elevation={0}
                      onClick={() => setSelectedDate(day.date)}
                      sx={{
                        p: { xs: 0.75, md: 1.5 },
                        minHeight: { xs: 'unset', md: 116 },
                        borderRadius: 2.5,
                        border: 1,
                        borderColor: isSelected ? 'primary.main' : 'divider',
                        bgcolor: isSelected ? 'rgba(16,185,129,0.08)' : 'background.paper',
                        cursor: 'pointer',
                        transition: 'border-color 0.2s ease, transform 0.2s ease, background-color 0.2s ease',
                        '&:hover': {
                          borderColor: 'primary.main',
                          transform: 'translateY(-2px)',
                        },
                      }}
                    >
                      {/* Mobile: date number + match count only */}
                      <Stack
                        alignItems="center"
                        justifyContent="center"
                        spacing={0.5}
                        sx={{ display: { xs: 'flex', md: 'none' }, py: 0.5 }}
                      >
                        <Typography fontWeight={900} sx={{ fontSize: '1.1rem', lineHeight: 1 }}>
                          {dayNumber}
                        </Typography>
                        <Typography sx={{ fontSize: '0.65rem', fontWeight: 700, color: 'text.secondary', lineHeight: 1 }}>
                          {day.matchCount}G
                        </Typography>
                      </Stack>

                      {/* Desktop: full card */}
                      <Stack
                        spacing={2.5}
                        sx={{ height: '100%', justifyContent: 'space-between', display: { xs: 'none', md: 'flex' } }}
                      >
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                          <Typography fontWeight={800}>{formatMonthDay(day.date)}</Typography>
                          <Typography fontWeight={800}>{formatDayShort(day.date)}</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                          <Typography fontWeight={800} sx={{ fontSize: '0.96rem' }}>
                            {day.matchCount} {day.matchCount === 1 ? 'Game' : 'Games'}
                          </Typography>
                          {isToday ? <CalendarMonthOutlinedIcon fontSize="small" color="action" /> : null}
                        </Box>
                      </Stack>
                    </Paper>
                  );
                })}
              </Box>

              <Typography variant="h3" fontWeight={900} sx={{ fontSize: { xs: '2rem', md: '2.75rem' }, letterSpacing: '-0.03em' }}>
                {formatSelectedHeading(matchday?.selectedDate ?? selectedDate)}
              </Typography>

              {loadingMatches ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                  <CircularProgress />
                </Box>
              ) : matches.length === 0 ? (
                <Paper
                  elevation={0}
                  sx={{ p: 4, border: 1, borderColor: 'divider', borderRadius: 3, bgcolor: 'background.paper' }}
                >
                  <Typography variant="h6" fontWeight={800}>
                    No matches scheduled for this day.
                  </Typography>
                </Paper>
              ) : (
                <>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: '1fr',
                        lg: 'repeat(3, minmax(0, 1fr))',
                      },
                      gap: { xs: 1.25, md: 2 },
                    }}
                  >
                    {matches.map((match) => {
                      const isNavigating = navigatingMatchId === match.id;
                      return (
                        <Tooltip key={match.id} title="View match thread" placement="top">
                          <Paper
                            elevation={0}
                            onClick={() => void handleMatchClick(match.id)}
                            sx={{
                              border: 1,
                              borderColor: 'divider',
                              borderRadius: 3,
                              bgcolor: 'background.paper',
                              cursor: 'pointer',
                              position: 'relative',
                              transition: 'border-color 0.2s ease, transform 0.2s ease',
                              '&:hover': {
                                borderColor: 'primary.main',
                                transform: 'translateY(-2px)',
                              },
                            }}
                          >
                            {isNavigating && (
                              <Box
                                sx={{
                                  position: 'absolute',
                                  inset: 0,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  borderRadius: 3,
                                  bgcolor: 'rgba(255,255,255,0.6)',
                                  zIndex: 1,
                                }}
                              >
                                <CircularProgress size={32} />
                              </Box>
                            )}

                            {/* Mobile layout: compact horizontal row */}
                            <Box
                              sx={{
                                display: { xs: 'flex', md: 'none' },
                                alignItems: 'center',
                                gap: 1.5,
                                px: 1.75,
                                py: 1.25,
                              }}
                            >
                              <Typography
                                component="span"
                                sx={{
                                  flexShrink: 0,
                                  px: 0.9,
                                  py: 0.3,
                                  borderRadius: 1,
                                  bgcolor: 'action.hover',
                                  fontWeight: 900,
                                  fontSize: '0.7rem',
                                  letterSpacing: '0.03em',
                                }}
                              >
                                {formatStatus(match.status)}
                              </Typography>

                              <Stack spacing={0.4} sx={{ flex: 1, minWidth: 0 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <Box
                                    component="img"
                                    src={match.homeTeam.logo ?? undefined}
                                    alt={match.homeTeam.name}
                                    sx={{ width: 18, height: 18, objectFit: 'contain', flexShrink: 0 }}
                                  />
                                  <Typography
                                    fontWeight={700}
                                    noWrap
                                    sx={{ fontSize: '0.85rem', flex: 1, minWidth: 0 }}
                                  >
                                    {match.homeTeam.name}
                                  </Typography>
                                  <Typography fontWeight={900} sx={{ fontSize: '0.95rem', flexShrink: 0 }}>
                                    {scoreValue(match.homeTeamScore)}
                                  </Typography>
                                </Box>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                  <Box
                                    component="img"
                                    src={match.awayTeam.logo ?? undefined}
                                    alt={match.awayTeam.name}
                                    sx={{ width: 18, height: 18, objectFit: 'contain', flexShrink: 0 }}
                                  />
                                  <Typography
                                    fontWeight={700}
                                    noWrap
                                    sx={{ fontSize: '0.85rem', flex: 1, minWidth: 0, color: 'text.secondary' }}
                                  >
                                    {match.awayTeam.name}
                                  </Typography>
                                  <Typography fontWeight={900} sx={{ fontSize: '0.95rem', flexShrink: 0, color: 'text.secondary' }}>
                                    {scoreValue(match.awayTeamScore)}
                                  </Typography>
                                </Box>
                              </Stack>

                              <Stack alignItems="flex-end" spacing={0.25} sx={{ flexShrink: 0 }}>
                                <Typography sx={{ fontSize: '0.72rem', color: 'text.secondary', fontWeight: 600 }}>
                                  {formatKickoff(match.matchDate)}
                                </Typography>
                                <Typography noWrap sx={{ fontSize: '0.68rem', color: 'text.disabled', maxWidth: 80 }}>
                                  {match.league.name}
                                </Typography>
                              </Stack>
                            </Box>

                            {/* Desktop layout: tall card */}
                            <Box
                              sx={{
                                display: { xs: 'none', md: 'flex' },
                                flexDirection: 'column',
                                gap: 3,
                                p: 2.25,
                                minHeight: 258,
                              }}
                            >
                              <Box>
                                <Typography
                                  component="span"
                                  sx={{
                                    display: 'inline-flex',
                                    px: 1.25,
                                    py: 0.4,
                                    borderRadius: 1,
                                    bgcolor: 'action.hover',
                                    fontWeight: 900,
                                    fontSize: '0.95rem',
                                  }}
                                >
                                  {formatStatus(match.status)}
                                </Typography>
                              </Box>

                              <Stack spacing={2.25}>
                                <TeamRow name={match.homeTeam.name} logo={match.homeTeam.logo} score={match.homeTeamScore} />
                                <TeamRow name={match.awayTeam.name} logo={match.awayTeam.logo} score={match.awayTeamScore} />
                              </Stack>

                              <Box sx={{ mt: 'auto' }}>
                                <Typography variant="h5" sx={{ fontSize: '1.05rem' }}>
                                  Venue: {match.venue || 'TBD'}
                                </Typography>
                                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                                  {match.league.name} • {formatKickoff(match.matchDate)}
                                </Typography>
                              </Box>
                            </Box>
                          </Paper>
                        </Tooltip>
                      );
                    })}
                  </Box>

                  {/* Infinite scroll sentinel */}
                  <Box ref={loadMoreRef} sx={{ py: 1 }}>
                    {loadingMoreMatches && (
                      <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                        <CircularProgress size={28} />
                      </Box>
                    )}
                  </Box>
                </>
              )}
            </>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
