'use client';

import { useEffect, useEffectEvent, useRef, useState, startTransition } from 'react';
import Link from 'next/link';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Skeleton,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useAuth } from '@/components/AuthProvider';
import CommentNode from '@/components/CommentNode';
import type {
  ProfileActivityPoint,
  Team,
  User,
  UserProfileContentItem,
  UserProfilePageData,
} from '@/types';

interface ActivityResponse {
  userId: number;
  from: string;
  to: string;
  activity: ProfileActivityPoint[];
}

interface ProfilePageClientProps {
  userId: string;
}

interface TeamsResponse {
  teams: {
    data: Team[];
    pagination: {
      totalPages: number;
    };
  }
}

interface UserListResponse {
  data: Partial<User>[];
  pagination: {
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

interface ContentResponse {
  content: UserProfileContentItem[];
  pagination: {
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

interface ProfileResponse {
  user: UserProfilePageData;
}

function getToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }

  return localStorage.getItem('token');
}

function buildInitials(name: string | null | undefined): string {
  if (!name) {
    return 'U';
  }

  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('') || 'U';
}

function getAvatarSrc(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function isValidUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

function getFavoriteTeamLabel(profile: UserProfilePageData): string {
  if (profile.favoriteTeam?.name) {
    return profile.favoriteTeam.name;
  }

  return 'Not specified';
}

function getFollowerCount(profile: UserProfilePageData): number {
  return profile._count?.followers ?? 0;
}

function getFollowingCount(profile: UserProfilePageData): number {
  return profile._count?.following ?? 0;
}

function ProfileHeader({ username }: { username: string }) {
  return (
    <Box>
      <Typography
        component="h1"
        variant="h2"
        fontWeight={800}
        sx={{ letterSpacing: '-0.03em', fontSize: { xs: '2.25rem', md: '3.1rem' }, mb: 3 }}
      >
        {username}
      </Typography>
    </Box>
  );
}

function ProfileSection({
  title,
  emptyTitle,
  emptyBody,
  items,
  onContentChange,
}: {
  title: string;
  emptyTitle: string;
  emptyBody: string;
  items: UserProfileContentItem[];
  onContentChange: () => void;
}) {
  return (
    <Box>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 2 }}>
        {title}
      </Typography>
      {items.length > 0 ? (
        <Stack spacing={2}>
          {items.map((item) => (
            <Box key={`${item.kind}-${item.post.id}`}>
              {item.kind === 'reply' && item.parentPost ? (
                <Stack spacing={1.5}>
                  <Box sx={{ ml: { xs: 1, sm: 3 }, opacity: 0.9 }}>
                    <CommentNode comment={item.parentPost} onReplySuccess={onContentChange} hideReplies />
                  </Box>
                  <Box
                    sx={{
                      ml: { xs: 2, sm: 5 },
                      pl: { xs: 1.5, sm: 2.5 },
                      borderLeft: 2,
                      borderColor: 'divider',
                    }}
                  >
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                      Reply
                    </Typography>
                    <CommentNode comment={item.post} onReplySuccess={onContentChange} hideReplies />
                  </Box>
                </Stack>
              ) : (
                <CommentNode comment={item.post} onReplySuccess={onContentChange} hideReplies />
              )}
            </Box>
          ))}
        </Stack>
      ) : (
        <Card elevation={0} sx={{ border: 1, borderColor: 'divider' }}>
          <CardContent sx={{ p: { xs: 3, md: 4 } }}>
            <Typography variant="h5" fontWeight={700} gutterBottom>
              {emptyTitle}
            </Typography>
            <Typography color="text.secondary">{emptyBody}</Typography>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}

function ActivityCard({
  points,
  loading,
  error,
}: {
  points: ProfileActivityPoint[];
  loading: boolean;
  error: string | null;
}) {
  const max = Math.max(...points.map((point) => point.postcount), 1);
  const axisTicks = Array.from(new Set([max, Math.ceil(max / 2), 0])).sort((a, b) => b - a);
  const chartHeight = 180;

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" fontWeight={700}>
          Recent activity
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Posts published over the last 30 days.
        </Typography>
      </Box>

      {loading ? (
        <Stack direction="row" spacing={1.25} alignItems="flex-end" sx={{ height: 180 }}>
          {Array.from({ length: 10 }).map((_, index) => (
            <Skeleton key={index} variant="rounded" width="100%" height={60 + ((index % 4) * 20)} />
          ))}
        </Stack>
      ) : error ? (
        <Alert severity="warning">{error}</Alert>
      ) : (
        <Stack spacing={2}>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'stretch' }}>
            <Stack justifyContent="space-between" alignItems="flex-end" sx={{ height: 180, minWidth: 24, py: 0.5 }}>
              {axisTicks.map((tick) => (
                <Typography key={tick} variant="caption" color="text.secondary">
                  {tick}
                </Typography>
              ))}
            </Stack>
            <Box sx={{ flex: 1, position: 'relative' }}>
              <Box
                sx={{
                  height: chartHeight,
                  pl: 1.5,
                  borderLeft: 1,
                  borderBottom: 1,
                  borderColor: 'divider',
                  display: 'grid',
                  gridTemplateColumns: `repeat(${Math.max(points.length, 1)}, minmax(0, 1fr))`,
                  gap: 0.5,
                  alignItems: 'end',
                }}
              >
                {points.map((point) => (
                  <Box
                    key={point.date}
                    sx={{
                      minWidth: 0,
                      height: '100%',
                      display: 'flex',
                      alignItems: 'flex-end',
                    }}
                  >
                    <Tooltip title={`${point.postcount} posts on ${point.date}`} arrow placement="top">
                      <Box
                        sx={{
                          width: '100%',
                          height: `${Math.max((point.postcount / max) * 100, point.postcount > 0 ? 10 : 4)}%`,
                          borderRadius: '999px 999px 0 0',
                          bgcolor: point.postcount > 0 ? 'primary.main' : 'action.hover',
                          opacity: point.postcount > 0 ? 1 : 0.7,
                          transition: 'height 180ms ease, opacity 180ms ease',
                          '&:hover': {
                            opacity: 0.85,
                          },
                        }}
                      />
                    </Tooltip>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
          <Stack direction="row" justifyContent="space-between" color="text.secondary">
            <Typography variant="caption">{points[0]?.date ?? ''}</Typography>
            <Typography variant="caption">{points[points.length - 1]?.date ?? ''}</Typography>
          </Stack>
        </Stack>
      )}
    </Stack>
  );
}

function ProfileSidebar({
  profile,
  isOwnProfile,
  isFollowing,
  onFollowToggle,
  followPending,
  activity,
  activityLoading,
  activityError,
  isEditing,
  draftUsername,
  draftFavoriteTeamId,
  teams,
  savePending,
  onEditStart,
  onEditCancel,
  onSave,
  onUsernameChange,
  onFavoriteTeamChange,
  avatarDialogOpen,
  draftAvatar,
  avatarError,
  onAvatarDialogOpen,
  onAvatarDialogClose,
  onAvatarDraftChange,
  onAvatarApply,
}: {
  profile: UserProfilePageData;
  isOwnProfile: boolean;
  isFollowing: boolean | null;
  onFollowToggle: () => void;
  followPending: boolean;
  activity: ProfileActivityPoint[];
  activityLoading: boolean;
  activityError: string | null;
  isEditing: boolean;
  draftUsername: string;
  draftFavoriteTeamId: string;
  teams: Team[];
  savePending: boolean;
  onEditStart: () => void;
  onEditCancel: () => void;
  onSave: () => void;
  onUsernameChange: (value: string) => void;
  onFavoriteTeamChange: (value: string) => void;
  avatarDialogOpen: boolean;
  draftAvatar: string;
  avatarError: string | null;
  onAvatarDialogOpen: () => void;
  onAvatarDialogClose: () => void;
  onAvatarDraftChange: (value: string) => void;
  onAvatarApply: () => void;
}) {
  const [isFollowHovered, setIsFollowHovered] = useState(false);
  const followLabel = isFollowing && isFollowHovered ? 'Unfollow' : isFollowing ? 'Following' : 'Follow';

  return (
    <Stack spacing={3} sx={{ position: { md: 'sticky' }, top: { md: 88 }, alignSelf: 'start' }}>
      <Card elevation={0} sx={{ border: 1, borderColor: 'divider' }}>
        <CardContent sx={{ p: 4 }}>
          <Stack spacing={3}>
            <Avatar
              src={getAvatarSrc(profile.avatar)}
              sx={{
                width: 104,
                height: 104,
                bgcolor: 'primary.main',
                color: 'primary.contrastText',
                fontSize: '2rem',
                fontWeight: 700,
              }}
            >
              {buildInitials(profile.username)}
            </Avatar>

            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="h5" fontWeight={700}>
                  {profile.username ?? `User ${profile.id}`}
                </Typography>
                {profile.isBanned && (
                  <Chip label="Banned" color="error" size="small" sx={{ fontWeight: 700, fontSize: '0.7rem', height: 20 }} />
                )}
              </Box>
              <Box sx={{ display: 'none' }}>
                {getFollowerCount(profile)} followers / {getFollowingCount(profile)} following
              </Box>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1, flexWrap: 'wrap' }}>
                <Typography
                  component={Link}
                  href={`/user/${profile.id}/followers`}
                  variant="body2"
                  color="text.secondary"
                  sx={{
                    textDecoration: 'none',
                    '&:hover': {
                      color: 'text.primary',
                      textDecoration: 'underline',
                    },
                  }}
                >
                  {getFollowerCount(profile)} followers
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  /
                </Typography>
                <Typography
                  component={Link}
                  href={`/user/${profile.id}/following`}
                  variant="body2"
                  color="text.secondary"
                  sx={{
                    textDecoration: 'none',
                    '&:hover': {
                      color: 'text.primary',
                      textDecoration: 'underline',
                    },
                  }}
                >
                {getFollowingCount(profile)} following
                </Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                {getFavoriteTeamLabel(profile)}
              </Typography>
            </Box>

            {isOwnProfile ? (
              isEditing ? (
                <Stack spacing={2}>
                  <TextField
                    label="Display name"
                    value={draftUsername}
                    onChange={(event) => onUsernameChange(event.target.value)}
                    fullWidth
                  />
                  <FormControl fullWidth>
                    <InputLabel id="favorite-team-label">Favorite team</InputLabel>
                    <Select
                      labelId="favorite-team-label"
                      label="Favorite team"
                      value={draftFavoriteTeamId}
                      onChange={(event) => onFavoriteTeamChange(event.target.value)}
                    >
                      <MenuItem value="">None</MenuItem>
                      {teams.map((team) => (
                        <MenuItem key={team.id} value={String(team.id)}>
                          {team.name}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  <Button variant="outlined" onClick={onAvatarDialogOpen}>
                    Change avatar URL
                  </Button>
                  <Stack direction="row" spacing={1.5}>
                    <Button variant="contained" onClick={onSave} disabled={savePending}>
                      {savePending ? 'Saving...' : 'Save'}
                    </Button>
                    <Button variant="text" onClick={onEditCancel} disabled={savePending}>
                      Cancel
                    </Button>
                  </Stack>
                </Stack>
              ) : (
                <Button variant="outlined" onClick={onEditStart}>
                  Edit profile
                </Button>
              )
            ) : isFollowing !== null ? (
              <Button
                variant={isFollowing ? 'outlined' : 'contained'}
                color={isFollowing && isFollowHovered ? 'error' : 'primary'}
                onClick={onFollowToggle}
                disabled={followPending}
                onMouseEnter={() => setIsFollowHovered(true)}
                onMouseLeave={() => setIsFollowHovered(false)}
              >
                {followPending ? 'Updating...' : followLabel}
              </Button>
            ) : null}

            <ActivityCard points={activity} loading={activityLoading} error={activityError} />
          </Stack>
        </CardContent>
      </Card>

      <Dialog open={avatarDialogOpen} onClose={onAvatarDialogClose} fullWidth maxWidth="sm">
        <DialogTitle>Avatar URL</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Image URL"
              value={draftAvatar}
              onChange={(event) => onAvatarDraftChange(event.target.value)}
              placeholder="https://example.com/avatar.png"
              fullWidth
            />
            {avatarError ? <Alert severity="warning">{avatarError}</Alert> : null}
            <Stack direction="row" spacing={2} alignItems="center">
              <Avatar src={getAvatarSrc(draftAvatar)} sx={{ width: 72, height: 72 }}>
                {buildInitials(profile.username)}
              </Avatar>
              <Typography variant="body2" color="text.secondary">
                Paste an image URL to preview and apply it to the profile.
              </Typography>
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onAvatarDialogClose}>Cancel</Button>
          <Button onClick={onAvatarApply} variant="contained">
            Apply avatar
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

function ProfileSkeleton() {
  return (
    <Box sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default' }}>
      <Container maxWidth="lg" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 3 } }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 4, alignItems: 'flex-start' }}>
          <Box sx={{ width: { xs: '100%', md: '66.66%' }, minWidth: 0 }}>
            <Stack spacing={3}>
              <Skeleton variant="text" width="40%" height={72} />
              <Skeleton variant="rounded" height={48} />
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} variant="rounded" height={200} />
              ))}
            </Stack>
          </Box>
          <Box sx={{ width: { xs: '100%', md: '33.33%' }, minWidth: 0 }}>
            <Stack spacing={3}>
              <Skeleton variant="rounded" height={280} />
              <Skeleton variant="rounded" height={200} />
            </Stack>
          </Box>
        </Box>
      </Container>
    </Box>
  );
}

export default function ProfilePageClient({ userId }: ProfilePageClientProps) {
  const { user, login, loading: authLoading, authFetch } = useAuth();
  const [profile, setProfile] = useState<UserProfilePageData | null>(null);
  const [profilePosts, setProfilePosts] = useState<UserProfileContentItem[]>([]);
  const [contentPage, setContentPage] = useState(1);
  const [hasMoreContent, setHasMoreContent] = useState(false);
  const [loadingMoreContent, setLoadingMoreContent] = useState(false);
  const [activity, setActivity] = useState<ProfileActivityPoint[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [activityLoading, setActivityLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [followPending, setFollowPending] = useState(false);
  const [isFollowing, setIsFollowing] = useState<boolean | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [savePending, setSavePending] = useState(false);
  const [draftUsername, setDraftUsername] = useState('');
  const [draftFavoriteTeamId, setDraftFavoriteTeamId] = useState('');
  const [draftAvatar, setDraftAvatar] = useState('');
  const [avatarDialogOpen, setAvatarDialogOpen] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const lastLoadKeyRef = useRef<string | null>(null);
  const loadMoreContentRef = useRef<HTMLDivElement | null>(null);

  const numericUserId = Number(userId);
  const isOwnProfile = Boolean(user?.id && user.id === numericUserId);

  const loadProfile = useEffectEvent(async () => {
    try {
      setLoading(true);
      setError(null);

      const [profileResponse, contentResponse] = await Promise.all([
        fetch(`/api/user/${userId}/profile`, {
          cache: 'no-store',
        }),
        authFetch(`/api/user/${userId}/content?page=1&pageSize=10`, {
          cache: 'no-store',
        }),
      ]);

      const profilePayload = (await profileResponse.json()) as ProfileResponse | { error?: string };
      const contentPayload = (await contentResponse.json()) as ContentResponse | { error?: string };

      if (!profileResponse.ok || !('user' in profilePayload) || !profilePayload.user?.id) {
        throw new Error(('error' in profilePayload && profilePayload.error) || 'Failed to load profile');
      }

      if (!contentResponse.ok || !('content' in contentPayload)) {
        throw new Error(('error' in contentPayload && contentPayload.error) || 'Failed to load content');
      }

      const baseProfile = profilePayload.user;
      const loadIsFollowing = async (): Promise<boolean> => {
        if (!user?.id || user.id === Number(userId)) {
          return false;
        }

        let page = 1;
        let totalPages = 1;

        while (page <= totalPages) {
          const response = await fetch(`/api/user/${userId}/followers?page=${page}&pageSize=10`, {
            cache: 'no-store',
          });
          const payload = (await response.json()) as Record<'followers', UserListResponse> | { error?: string };

          if (!response.ok || !('followers' in payload)) {
            throw new Error(('error' in payload && payload.error) || 'Failed to load followers');
          }

          if (payload.followers.data.some((follower) => follower.id === user.id)) {
            return true;
          }

          totalPages = payload.followers.pagination.totalPages;
          page += 1;
        }

        return false;
      };

      const nextIsFollowing = await loadIsFollowing();

      setProfile({
        ...baseProfile,
      });
      setProfilePosts(contentPayload.content);
      setContentPage(contentPayload.pagination.page);
      setHasMoreContent(contentPayload.pagination.page < contentPayload.pagination.totalPages);
      setDraftUsername(baseProfile.username ?? '');
      setDraftFavoriteTeamId(baseProfile.favoriteTeam?.id ? String(baseProfile.favoriteTeam.id) : '');
      setDraftAvatar(baseProfile.avatar ?? '');
      setIsFollowing(nextIsFollowing);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }

    try {
      setActivityLoading(true);
      setActivityError(null);

      const response = await authFetch(`/api/user/${userId}/activity`, {
        cache: 'no-store',
      });

      const payload = (await response.json()) as ActivityResponse | { error?: string };
      if (!response.ok || !('activity' in payload)) {
        throw new Error(('error' in payload && payload.error) || 'Failed to load activity');
      }

      setActivity(payload.activity);
    } catch (err) {
      setActivityError(err instanceof Error ? err.message : 'Failed to load activity');
    } finally {
      setActivityLoading(false);
    }
  });

  const reloadProfileRecord = async () => {
    const response = await fetch(`/api/user/${userId}/profile`, {
      cache: 'no-store',
    });
    const payload = (await response.json()) as ProfileResponse | { error?: string };

    if (!response.ok || !('user' in payload) || !payload.user?.id) {
      throw new Error(('error' in payload && payload.error) || 'Failed to load profile');
    }

    const refreshedProfile = payload.user;
    setProfile(refreshedProfile);
    setDraftUsername(refreshedProfile.username ?? '');
    setDraftFavoriteTeamId(refreshedProfile.favoriteTeam?.id ? String(refreshedProfile.favoriteTeam.id) : '');
    setDraftAvatar(refreshedProfile.avatar ?? '');
  };

  const reloadProfileContent = async () => {
    try {
      setError(null);
      const response = await authFetch(`/api/user/${userId}/content?page=1&pageSize=10`, {
        cache: 'no-store',
      });
      const payload = (await response.json()) as ContentResponse | { error?: string };

      if (!response.ok || !('content' in payload)) {
        throw new Error(('error' in payload && payload.error) || 'Failed to load content');
      }

      setProfilePosts(payload.content);
      setContentPage(payload.pagination.page);
      setHasMoreContent(payload.pagination.page < payload.pagination.totalPages);
    } catch (err) {
      setError((currentError) => currentError ?? (err instanceof Error ? err.message : 'Failed to load content'));
    }
  };

  const loadTeams = useEffectEvent(async () => {
    if (!isOwnProfile) {
      return;
    }

    try {
      const allTeams: Team[] = [];
      let page = 1;
      let totalPages = 1;

      while (page <= totalPages) {
        const response = await fetch(`/api/teams?page=${page}&pageSize=10`, {
          cache: 'no-store',
        });

        const payload = (await response.json()) as TeamsResponse;
        if (!response.ok) {
          throw new Error('Failed to load teams');
        }

        allTeams.push(...payload.teams.data);
        totalPages = payload.teams.pagination.totalPages || 1;
        page += 1;
      }

      setTeams(allTeams);
    } catch (err) {
      setError((currentError) => currentError ?? (err instanceof Error ? err.message : 'Failed to load teams'));
    }
  });

  const loadNextContentPage = useEffectEvent(async () => {
    if (loading || loadingMoreContent || !hasMoreContent) {
      return;
    }

    try {
      setLoadingMoreContent(true);
      const nextPage = contentPage + 1;
      const response = await authFetch(`/api/user/${userId}/content?page=${nextPage}&pageSize=10`, {
        cache: 'no-store',
      });
      const payload = (await response.json()) as ContentResponse | { error?: string };

      if (!response.ok || !('content' in payload)) {
        throw new Error(('error' in payload && payload.error) || 'Failed to load content');
      }

      setProfilePosts((currentPosts) => [...currentPosts, ...payload.content]);
      setContentPage(payload.pagination.page);
      setHasMoreContent(payload.pagination.page < payload.pagination.totalPages);
    } catch (err) {
      setError((currentError) => currentError ?? (err instanceof Error ? err.message : 'Failed to load content'));
    } finally {
      setLoadingMoreContent(false);
    }
  });

  useEffect(() => {
    if (authLoading) {
      return;
    }

    const loadKey = `${userId}:${isOwnProfile ? 'own' : 'other'}`;
    if (lastLoadKeyRef.current === loadKey) {
      return;
    }
    lastLoadKeyRef.current = loadKey;

    void loadProfile();
    if (isOwnProfile) {
      void loadTeams();
    } else {
      setTeams([]);
    }
  }, [authLoading, isOwnProfile, userId]);

  useEffect(() => {
    const target = loadMoreContentRef.current;
    if (!target || !hasMoreContent) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadNextContentPage();
        }
      },
      { rootMargin: '200px 0px' },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMoreContent]);

  const handleEditCancel = () => {
    setIsEditing(false);
    setAvatarDialogOpen(false);
    setAvatarError(null);
    setDraftUsername(profile?.username ?? '');
    setDraftFavoriteTeamId(profile?.favoriteTeam?.id ? String(profile.favoriteTeam.id) : '');
    setDraftAvatar(profile?.avatar ?? '');
  };

  const handleAvatarApply = () => {
    const trimmed = draftAvatar.trim();
    if (trimmed && !isValidUrl(trimmed)) {
      setAvatarError('Enter a valid image URL.');
      return;
    }

    setDraftAvatar(trimmed);
    setAvatarError(null);
    setAvatarDialogOpen(false);
  };

  const handleSaveProfile = () => {
    if (!profile) {
      return;
    }

    const token = getToken();
    if (!token) {
      setError('You must be logged in to edit your profile.');
      return;
    }

    const trimmedName = draftUsername.trim();
    if (!trimmedName) {
      setError('Display name cannot be empty.');
      return;
    }

    startTransition(() => {
      void (async () => {
        try {
          setSavePending(true);
          setError(null);

          const response = await fetch(`/api/user/${profile.id}/edit`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              username: trimmedName,
              favoriteTeamId: draftFavoriteTeamId || null,
              avatar: draftAvatar.trim() || null,
            }),
          });

          const payload = (await response.json()) as { error?: string; user?: Partial<UserProfilePageData> };
          if (!response.ok || !payload.user) {
            throw new Error(payload.error || 'Failed to update profile');
          }

          const nextProfile: UserProfilePageData = {
            ...profile,
            username: (payload.user.username as string | null | undefined) ?? trimmedName,
            avatar: (payload.user.avatar as string | null | undefined) ?? (draftAvatar.trim() || null),
            favoriteTeam:
              (payload.user.favoriteTeam as Team | null | undefined) ??
              teams.find((team) => String(team.id) === draftFavoriteTeamId) ??
              null,
            favoriteTeamId:
              (payload.user.favoriteTeamId as number | null | undefined) ??
              (draftFavoriteTeamId ? Number(draftFavoriteTeamId) : null),
          };

          setProfile(nextProfile);
          setIsEditing(false);
          setAvatarDialogOpen(false);
          setAvatarError(null);

          if (isOwnProfile && user) {
            const tokenValue = getToken();
            if (tokenValue) {
              login(
                {
                  ...user,
                  username: nextProfile.username,
                  avatar: nextProfile.avatar,
                  favoriteTeamId: nextProfile.favoriteTeamId ?? null,
                },
                tokenValue,
              );
            }
          }

          await reloadProfileRecord();
          await reloadProfileContent();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to update profile');
        } finally {
          setSavePending(false);
        }
      })();
    });
  };

  const handleFollowToggle = () => {
    if (!profile) {
      return;
    }

    const token = getToken();
    if (!token) {
      setError('You must be logged in to follow users.');
      return;
    }

    startTransition(() => {
      void (async () => {
        try {
          setFollowPending(true);
          setError(null);

          const endpoint = isFollowing ? 'unfollow' : 'follow';
          const response = await fetch(`/api/user/${profile.id}/${endpoint}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });

          const payload = (await response.json()) as { error?: string };
          if (!response.ok) {
            throw new Error(payload.error || 'Unable to update follow state');
          }

          setProfile((currentProfile) => {
            if (!currentProfile || !user) {
              return currentProfile;
            }

            return {
              ...currentProfile,
              _count: {
                ...currentProfile._count,
                followers: Math.max(0, (currentProfile._count?.followers ?? 0) + (isFollowing ? -1 : 1)), 

              },
            };
          });

          setIsFollowing((current) => !current);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Unable to update follow state');
        } finally {
          setFollowPending(false);
        }
      })();
    });
  };

  if (loading || authLoading) {
    return <ProfileSkeleton />;
  }

  if (error && !profile) {
    return (
      <Box sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default' }}>
        <Container maxWidth="lg" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 3 } }}>
          <Alert severity="error">{error}</Alert>
        </Container>
      </Box>
    );
  }

  if (!profile) {
    return null;
  }

  return (
    <Box component="main" sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default' }}>
      <Container maxWidth="lg" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 3 } }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 4, alignItems: 'flex-start' }}>

          {/* Left column: posts & content */}
          <Box sx={{ width: { xs: '100%', md: '66.66%' }, minWidth: 0, order: { xs: 2, md: 1 } }}>
            <Stack spacing={4}>
              <ProfileHeader username={profile.username ?? `User ${profile.id}`} />

              {error ? <Alert severity="warning">{error}</Alert> : null}

              <ProfileSection
                title="Posts"
                items={profilePosts}
                onContentChange={() => void reloadProfileContent()}
                emptyTitle="No content yet"
                emptyBody="Posts and comments published by this user will appear here."
              />
              {hasMoreContent ? (
                <Box ref={loadMoreContentRef} sx={{ py: 2 }}>
                  {loadingMoreContent ? <Skeleton variant="rounded" height={72} /> : null}
                </Box>
              ) : null}
            </Stack>
          </Box>

          {/* Right column: sidebar */}
          <Box sx={{ width: { xs: '100%', md: '33.33%' }, minWidth: 0, order: { xs: 1, md: 2 } }}>
            <ProfileSidebar
              profile={profile}
              isOwnProfile={isOwnProfile}
              isFollowing={isFollowing}
              onFollowToggle={handleFollowToggle}
              followPending={followPending}
              activity={activity}
              activityLoading={activityLoading}
              activityError={activityError}
              isEditing={isEditing}
              draftUsername={draftUsername}
              draftFavoriteTeamId={draftFavoriteTeamId}
              teams={teams}
              savePending={savePending}
              onEditStart={() => setIsEditing(true)}
              onEditCancel={handleEditCancel}
              onSave={handleSaveProfile}
              onUsernameChange={setDraftUsername}
              onFavoriteTeamChange={setDraftFavoriteTeamId}
              avatarDialogOpen={avatarDialogOpen}
              draftAvatar={draftAvatar}
              avatarError={avatarError}
              onAvatarDialogOpen={() => setAvatarDialogOpen(true)}
              onAvatarDialogClose={() => {
                setAvatarDialogOpen(false);
                setAvatarError(null);
                setDraftAvatar(profile.avatar ?? '');
              }}
              onAvatarDraftChange={setDraftAvatar}
              onAvatarApply={handleAvatarApply}
            />
          </Box>

        </Box>
      </Container>
    </Box>
  );
}
