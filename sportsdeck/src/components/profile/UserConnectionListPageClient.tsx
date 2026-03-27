'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Avatar,
  Box,
  Card,
  CardContent,
  List,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import type { User, UserProfilePageData } from '@/types';

type ConnectionListType = 'followers' | 'following';

interface UserConnectionListPageClientProps {
  userId: string;
  listType: ConnectionListType;
}

interface ProfileResponse {
  user: UserProfilePageData;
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

function getListTitle(listType: ConnectionListType): string {
  return listType === 'followers' ? 'Followers' : 'Following';
}

export default function UserConnectionListPageClient({
  userId,
  listType,
}: UserConnectionListPageClientProps) {
  const [profile, setProfile] = useState<UserProfilePageData | null>(null);
  const [users, setUsers] = useState<Partial<User>[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        setLoading(true);
        setError(null);

        const [profileResponse, listResponse] = await Promise.all([
          fetch(`/api/user/${userId}/profile`, {
            cache: 'no-store',
          }),
          fetch(`/api/user/${userId}/${listType}?page=1&pageSize=50`, {
            cache: 'no-store',
          }),
        ]);

        const profilePayload = (await profileResponse.json()) as ProfileResponse | { error?: string };
        const listPayload = (await listResponse.json()) as Record<ConnectionListType, UserListResponse> | { error?: string };

        if (!profileResponse.ok || !('user' in profilePayload)) {
          throw new Error(('error' in profilePayload && profilePayload.error) || 'Failed to load user list');
        }

        if (!listResponse.ok || !(listType in listPayload)) {
          throw new Error(('error' in listPayload && listPayload.error) || 'Failed to load user list');
        }

        if (active) {
          setProfile(profilePayload.user);
          setUsers(listPayload[listType].data);
          setPage(listPayload[listType].pagination.page);
          setHasMore(listPayload[listType].pagination.page < listPayload[listType].pagination.totalPages);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load user list');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [listType, userId]);

  const loadNextPage = useEffectEvent(async () => {
    if (loading || loadingMore || !hasMore) {
      return;
    }

    try {
      setLoadingMore(true);
      const nextPage = page + 1;
      const response = await fetch(`/api/user/${userId}/${listType}?page=${nextPage}&pageSize=50`, {
        cache: 'no-store',
      });
      const payload = (await response.json()) as Record<ConnectionListType, UserListResponse> | { error?: string };

      if (!response.ok || !(listType in payload)) {
        throw new Error(('error' in payload && payload.error) || 'Failed to load user list');
      }

      setUsers((currentUsers) => [...currentUsers, ...payload[listType].data]);
      setPage(payload[listType].pagination.page);
      setHasMore(payload[listType].pagination.page < payload[listType].pagination.totalPages);
    } catch (err) {
      setError((currentError) => currentError ?? (err instanceof Error ? err.message : 'Failed to load user list'));
    } finally {
      setLoadingMore(false);
    }
  });

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || !hasMore) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void loadNextPage();
        }
      },
      { rootMargin: '200px 0px' },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore]);
  const title = getListTitle(listType);

  return (
    <Box component="main" sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default' }}>
      <Box
        sx={{
          width: '100%',
          maxWidth: 980,
          mx: 'auto',
          px: { xs: 2, sm: 3, md: 5 },
          py: { xs: 4, md: 6 },
        }}
      >
        <Stack spacing={3}>
          <Typography
            component={Link}
            href={`/user/${userId}/profile`}
            variant="body2"
            color="text.secondary"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              textDecoration: 'none',
              width: 'fit-content',
              '&:hover': {
                color: 'text.primary',
              },
            }}
          >
            <ArrowBackIcon sx={{ fontSize: 18 }} />
            Back to profile
          </Typography>

          <Box>
            <Typography variant="h3" fontWeight={800} sx={{ letterSpacing: '-0.03em' }}>
              {profile?.username ?? `User ${userId}`} {title}
            </Typography>
            {!loading && profile ? (
              <Typography variant="body1" color="text.secondary" sx={{ mt: 1 }}>
                {users.length} {title.toLowerCase()}
              </Typography>
            ) : null}
          </Box>

          {error ? <Alert severity="error">{error}</Alert> : null}

          <Card elevation={0} sx={{ border: 1, borderColor: 'divider' }}>
            <CardContent sx={{ p: 0 }}>
              {loading ? (
                <Stack spacing={0}>
                  {Array.from({ length: 6 }).map((_, index) => (
                    <Box key={index} sx={{ p: 3, borderBottom: index < 5 ? 1 : 0, borderColor: 'divider' }}>
                      <Stack direction="row" spacing={2} alignItems="center">
                        <Skeleton variant="circular" width={48} height={48} />
                        <Box sx={{ flex: 1 }}>
                          <Skeleton variant="text" width="45%" height={28} />
                          <Skeleton variant="text" width="25%" height={22} />
                        </Box>
                      </Stack>
                    </Box>
                  ))}
                </Stack>
              ) : users.length === 0 ? (
                <Box sx={{ p: 4 }}>
                  <Typography variant="h6" fontWeight={700} gutterBottom>
                    No {title.toLowerCase()} yet
                  </Typography>
                  <Typography color="text.secondary">
                    This list will appear here once users are connected to this profile.
                  </Typography>
                </Box>
              ) : (
                <List disablePadding>
                  {users.map((entry, index) => (
                    <ListItemButton
                      key={entry.id}
                      component={Link}
                      href={`/user/${entry.id}/profile`}
                      sx={{
                        px: 3,
                        py: 2,
                        borderBottom: index < users.length - 1 ? 1 : 0,
                        borderColor: 'divider',
                      }}
                    >
                      <ListItemAvatar>
                        <Avatar src={getAvatarSrc(entry.avatar)}>
                          {buildInitials(entry.username)}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={entry.username ?? `User ${entry.id}`}
                        secondary="View profile"
                        primaryTypographyProps={{ fontWeight: 600 }}
                        secondaryTypographyProps={{ color: 'text.secondary' }}
                      />
                    </ListItemButton>
                  ))}
                </List>
              )}
              {hasMore ? (
                <Box ref={loadMoreRef} sx={{ p: 3 }}>
                  {loadingMore ? (
                    <Stack direction="row" spacing={2} alignItems="center">
                      <Skeleton variant="circular" width={48} height={48} />
                      <Box sx={{ flex: 1 }}>
                        <Skeleton variant="text" width="45%" height={28} />
                        <Skeleton variant="text" width="25%" height={22} />
                      </Box>
                    </Stack>
                  ) : null}
                </Box>
              ) : null}
            </CardContent>
          </Card>
        </Stack>
      </Box>
    </Box>
  );
}
