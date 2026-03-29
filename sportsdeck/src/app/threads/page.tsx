'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Container, Typography, Box, Paper, CircularProgress, 
  Avatar, Chip, IconButton, Tooltip, Fab,
  Dialog, DialogTitle, DialogContent, DialogActions, 
  Button, TextField, Autocomplete, Alert,
  Accordion, AccordionSummary, AccordionDetails, Grid
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FilterListIcon from '@mui/icons-material/FilterList';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';

export default function ThreadsPage() {
  const { user } = useAuth();
  const [threads, setThreads] = useState<any[]>([]);
  const [digestThread, setDigestThread] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);

  // Filters state
  const [filterQuery, setFilterQuery] = useState('');
  const [filterAuthor, setFilterAuthor] = useState('');
  const [filterTeam, setFilterTeam] = useState('');
  const [filterTags, setFilterTags] = useState('');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  
  const [appliedFilters, setAppliedFilters] = useState({
    query: '', author: '', team: '', tags: '', dateFrom: '', dateTo: ''
  });
  
  const router = useRouter();
  
  // Create Modal state
  const [openModal, setOpenModal] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState('');

  const [teamOptions, setTeamOptions] = useState<any[]>([]);
  const [selectedTeam, setSelectedTeam] = useState<any | null>(null);
  const [teamSearch, setTeamSearch] = useState('');
  const [loadingTeams, setLoadingTeams] = useState(false);

  // Fetch Teams for Autocomplete
  useEffect(() => {
    if (teamSearch.length < 2) {
      setTeamOptions([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoadingTeams(true);
      try {
        const res = await fetch(`/api/teams?name=${encodeURIComponent(teamSearch)}&pageSize=20`);
        const data = await res.json();
        if (data.teams && data.teams.data) {
          setTeamOptions(data.teams.data);
        }
      } catch (err) {
        console.error("Failed to fetch teams", err);
      } finally {
        setLoadingTeams(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [teamSearch]);

  // Intersection Observer ref
  const observerRef = useRef<IntersectionObserver | null>(null);
  const lastThreadElementRef = useCallback((node: any) => {
    if (loading) return;
    if (observerRef.current) observerRef.current.disconnect();
    
    observerRef.current = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore) {
        setPage(prevPage => prevPage + 1);
      }
    });
    
    if (node) observerRef.current.observe(node);
  }, [loading, hasMore]);

  // Fetch Digest
  useEffect(() => {
    const fetchDigest = async () => {
      try {
        const res = await fetch('/api/threads?title=Daily%20Digest');
        const data = await res.json();
        if (data.threads && data.threads.data && data.threads.data.length > 0) {
           const digest = data.threads.data.find((t: any) => 
             t.tags.some((tag: any) => tag.name.toLowerCase() === 'daily digest')
           );
           if (digest) setDigestThread(digest);
        }
      } catch (err) {
        console.error("Failed to fetch digest thread", err);
      }
    };
    fetchDigest();
  }, []);

  const applyFilters = () => {
    setAppliedFilters({
      query: filterQuery.trim(),
      author: filterAuthor.trim(),
      team: filterTeam.trim(),
      tags: filterTags.trim(),
      dateFrom: filterDateFrom,
      dateTo: filterDateTo
    });
    setPage(1);
    setThreads([]);
    setHasMore(true);
  };

  const clearFilters = () => {
    setFilterQuery('');
    setFilterAuthor('');
    setFilterTeam('');
    setFilterTags('');
    setFilterDateFrom('');
    setFilterDateTo('');
    setAppliedFilters({ query: '', author: '', team: '', tags: '', dateFrom: '', dateTo: '' });
    setPage(1);
    setThreads([]);
    setHasMore(true);
  };

  // Fetch Threads
  useEffect(() => {
    const fetchThreads = async () => {
      setLoading(true);
      try {
        let url = `/api/threads?page=${page}&pageSize=10`;
        
        if (appliedFilters.query) url += `&query=${encodeURIComponent(appliedFilters.query)}`;
        if (appliedFilters.author) url += `&authorName=${encodeURIComponent(appliedFilters.author)}`;
        if (appliedFilters.team) url += `&teamName=${encodeURIComponent(appliedFilters.team)}`;
        if (appliedFilters.tags) url += `&tagNames=${encodeURIComponent(appliedFilters.tags)}`;
        if (appliedFilters.dateFrom) url += `&dateFrom=${encodeURIComponent(appliedFilters.dateFrom)}`;
        if (appliedFilters.dateTo) url += `&dateTo=${encodeURIComponent(appliedFilters.dateTo)}`;

        const res = await fetch(url);
        const data = await res.json();
        
        if (data.threads && data.threads.data) {
          const newThreads = data.threads.data;
          
          if (page === 1) {
            setThreads(newThreads);
          } else {
            setThreads(prev => {
              const existingIds = new Set(prev.map(t => t.id));
              const filteredNew = newThreads.filter((t: any) => !existingIds.has(t.id));
              return [...prev, ...filteredNew];
            });
          }
          
          setHasMore(data.threads.pagination.page < data.threads.pagination.totalPages);
        } else {
          setHasMore(false);
        }
      } catch (err) {
        console.error("Failed to fetch threads", err);
        setHasMore(false);
      } finally {
        setLoading(false);
      }
    };

    fetchThreads();
  }, [page, appliedFilters]);

  const handleCreateThread = async () => {
    if (!title.trim() || !content.trim()) {
      setCreateError("Title and content are required.");
      return;
    }

    setCreateLoading(true);
    setCreateError('');

    try {
      // Map tags to an array of strings. 
      // Existing tags from autocomplete are objects with { name: string },
      // FreeSolo custom inputs are raw strings.
      const tagStrings = tags.map((t: any) => typeof t === 'string' ? t : t?.name).filter(Boolean);

      const threadRes = await fetch('/api/threads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          tags: tagStrings,
          teamId: selectedTeam?.id
        })
      });

      const threadData = await threadRes.json();
      
      if (!threadRes.ok) {
        throw new Error(threadData.error || 'Failed to create thread');
      }

      setOpenModal(false);
      setTitle('');
      setContent('');
      setTags([]);
      
      router.push(`/threads/${threadData.thread.id}`);
    } catch (err: any) {
      setCreateError(err.message);
    } finally {
      setCreateLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, { 
      year: 'numeric', month: 'short', day: 'numeric', 
      hour: '2-digit', minute:'2-digit' 
    });
  };

  const ThreadCard = ({ thread, isDigest = false }: { thread: any, isDigest?: boolean }) => {
    const mainPost = thread.mainPost;
    const history = mainPost?.history?.[0];
    
    if (!mainPost || !history) return null;
    
    return (
      <Paper 
        elevation={0}
        onClick={() => router.push(isDigest ? "/digests" : `/threads/${thread.id}`)}
        sx={{ 
          p: { xs: 2, sm: 3 }, 
          mb: 2, 
          borderRadius: 3,
          border: isDigest ? 2 : 1,
          borderColor: isDigest ? 'primary.main' : 'divider',
          bgcolor: 'background.paper',
          transition: 'border-color 0.2s ease, transform 0.2s ease',
          cursor: 'pointer',
          '&:hover': {
            transform: 'translateY(-2px)',
            borderColor: isDigest ? 'primary.dark' : 'primary.main',
          }
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: { xs: 1.5, sm: 2 } }}>
          <Tooltip title={thread.author?.username || 'Unknown'}>
             <Avatar 
               src={thread.author?.avatar} 
               alt={thread.author?.username}
               sx={{ 
                 width: 40, 
                 height: 40,
                 bgcolor: 'primary.main',
                 color: 'primary.contrastText',
                 fontWeight: 700,
                 border: isDigest ? '2px solid' : 'none',
                 borderColor: 'primary.main',
                 cursor: 'pointer'
               }}
               onClick={(e) => {
                 e.stopPropagation();
                 router.push(`/user/${thread.authorId}/profile`);
               }}
             >
               {(thread.author?.username?.charAt(0) ?? '?').toUpperCase()}
             </Avatar>
          </Tooltip>
          
           <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Box sx={{ textDecoration: 'none', color: 'inherit' }}>
              <Typography variant="h6" fontWeight="bold" gutterBottom sx={{ 
                 color: isDigest ? 'primary.dark' : 'text.primary',
                 '&:hover': { textDecoration: 'underline' },
                 fontSize: { xs: '1rem', sm: '1.25rem' },
              }}>
                {isDigest && "📌 "}{history.title || 'Untitled Thread'}
              </Typography>
            </Box>            
            <Typography variant="body2" color="text.secondary" sx={{ 
              mb: 2, 
              display: '-webkit-box', 
              WebkitLineClamp: 2, 
              WebkitBoxOrient: 'vertical', 
              overflow: 'hidden' 
            }}>
              {history.content}
            </Typography>
            
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mt: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', mr: 2 }}>
                 <AccessTimeIcon sx={{ fontSize: 16, mr: 0.5, color: 'text.secondary' }} />
                 <Typography variant="caption" color="text.secondary">
                   {formatDate(thread.createdAt)}
                 </Typography>
              </Box>
              
              <Typography 
                variant="caption" 
                fontWeight="medium" 
                color="text.secondary" 
                sx={{ 
                  mr: 1, 
                  cursor: 'pointer',
                  '&:hover': { color: 'primary.main', textDecoration: 'underline' }
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(`/user/${thread.authorId}/profile`);
                }}
              >
                 By {thread.author?.username}
              </Typography>
              
              {thread.tags?.filter((tag: any) => !(thread.match && tag.name.toLowerCase() === 'match')).map((tag: any) => (
                <Chip 
                  key={tag.id} 
                  label={tag.name} 
                  size="small" 
                  color={isDigest && tag.name.toLowerCase() === 'daily digest' ? 'primary' : 'default'}
                  variant="outlined" 
                  sx={{ height: 20, fontSize: '0.7rem' }}
                />
              ))}
              {thread.team && (
                 <Chip label={`Team: ${thread.team.name}`} size="small" color="secondary" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
              )}
               {thread.match && (
                 <Chip label={`Match`} size="small" color="info" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
              )}
            </Box>
          </Box>
        </Box>
      </Paper>
    );
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      applyFilters();
    }
  };

  const hasActiveFilters = Boolean(
    appliedFilters.query ||
    appliedFilters.author || 
    appliedFilters.team || 
    appliedFilters.tags || 
    appliedFilters.dateFrom || 
    appliedFilters.dateTo
  );

  return (
    <Box component="main" sx={{ minHeight: 'calc(100vh - 64px)', bgcolor: 'background.default' }}>
      <Container maxWidth="md" sx={{ py: { xs: 2.5, md: 4 }, px: { xs: 2, md: 3 }, position: 'relative' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h2" fontWeight={900} sx={{ fontSize: { xs: '2.3rem', md: '3.2rem' }, letterSpacing: '-0.04em' }}>
          Discussions
        </Typography>
      </Box>

      {/* Main Search Bar */}
      <Paper 
        elevation={0} 
        sx={{ 
          p: 2, 
          mb: 3, 
          border: 1,
          borderColor: 'divider',
          borderRadius: 3, 
          display: 'flex', 
          alignItems: 'center',
          gap: 1,
          bgcolor: 'background.paper'
        }}
      >
        <TextField
          fullWidth
          placeholder="Search thread titles or content..."
          value={filterQuery}
          onChange={(e) => setFilterQuery(e.target.value)}
          onKeyDown={handleKeyPress}
          variant="outlined"
          sx={{ '& .MuiOutlinedInput-root': { height: 56 } }}
        />
        <Button 
          variant="contained" 
          color="primary" 
          onClick={applyFilters}
          sx={{ px: 4, fontWeight: 'bold', height: 56 }}
        >
          Search
        </Button>
      </Paper>

      {/* Filter Accordion */}
      <Accordion sx={{ mb: 4, borderRadius: 3, '&:before': { display: 'none' }, border: 1, borderColor: 'divider' }} elevation={0}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <FilterListIcon color="primary" />
            <Typography fontWeight="medium">Filter Discussions</Typography>
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          <Grid container spacing={2} alignItems="center">
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <TextField
                fullWidth
                size="small"
                label="Author Name"
                value={filterAuthor}
                onChange={(e) => setFilterAuthor(e.target.value)}
                onKeyDown={handleKeyPress}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <TextField
                fullWidth
                size="small"
                label="Team Name"
                value={filterTeam}
                onChange={(e) => setFilterTeam(e.target.value)}
                onKeyDown={handleKeyPress}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <TextField
                fullWidth
                size="small"
                label="Tags (comma-separated)"
                value={filterTags}
                onChange={(e) => setFilterTags(e.target.value)}
                onKeyDown={handleKeyPress}
                placeholder="e.g. transfers, injuries"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <TextField
                fullWidth
                size="small"
                label="From Date"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={filterDateFrom}
                onChange={(e) => setFilterDateFrom(e.target.value)}
                onKeyDown={handleKeyPress}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <TextField
                fullWidth
                size="small"
                label="To Date"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={filterDateTo}
                onChange={(e) => setFilterDateTo(e.target.value)}
                onKeyDown={handleKeyPress}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 9 }} sx={{ display: 'flex', justifyContent: { xs: 'stretch', md: 'flex-end' }, gap: 2, flexWrap: 'wrap' }}>
              <Button variant="outlined" color="inherit" onClick={clearFilters} sx={{ height: 40 }}>
                Clear
              </Button>
              <Button variant="contained" color="primary" onClick={applyFilters} sx={{ height: 40 }}>
                Apply Filters
              </Button>
            </Grid>
          </Grid>
        </AccordionDetails>
      </Accordion>

      {/* Daily Digest Pinned Thread */}
      {digestThread && !hasActiveFilters && (
        <Box sx={{ mb: 4 }}>
          <ThreadCard thread={digestThread} isDigest={true} />
        </Box>
      )}

      {/* Main Feed */}
      <Box>
        {threads.filter(t => t.id !== digestThread?.id).map((thread, index) => {
          if (threads.length === index + 1) {
            return (
              <div ref={lastThreadElementRef} key={thread.id}>
                <ThreadCard thread={thread} />
              </div>
            );
          } else {
            return <ThreadCard key={thread.id} thread={thread} />;
          }
        })}
      </Box>

      {loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      )}
      
      {!hasMore && threads.length > 0 && (
         <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 4 }}>
           You've reached the end of the line.
         </Typography>
      )}

      {/* Floating Action Button for Create Thread */}
      {user && (
        <Tooltip title="Create Thread" placement="left">
          <Fab 
            color="primary" 
            aria-label="add" 
            onClick={() => setOpenModal(true)}
            sx={{ position: 'fixed', bottom: { xs: 16, sm: 32 }, right: { xs: 16, sm: 32 } }}
          >
            <AddIcon />
          </Fab>
        </Tooltip>
      )}

      {/* Create Thread Modal */}
      <Dialog open={openModal} onClose={() => setOpenModal(false)} fullWidth maxWidth="sm">
        <DialogTitle fontWeight="bold">Create New Thread</DialogTitle>
        <DialogContent dividers>
          {createError && <Alert severity="error" sx={{ mb: 2 }}>{createError}</Alert>}
          <TextField
            autoFocus
            margin="dense"
            label="Thread Title"
            fullWidth
            variant="outlined"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            sx={{ mb: 2 }}
          />
          <TextField
            margin="dense"
            label="Initial Post Content"
            fullWidth
            multiline
            rows={4}
            variant="outlined"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            sx={{ mb: 2 }}
          />
          <Autocomplete
            id="team-autocomplete"
            options={teamOptions}
            getOptionLabel={(option) => option.name}
            loading={loadingTeams}
            value={selectedTeam}
            onChange={(event, newValue) => {
              setSelectedTeam(newValue);
            }}
            onInputChange={(event, newInputValue) => {
              setTeamSearch(newInputValue);
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Select Team (Optional)"
                variant="outlined"
                placeholder="Search for a team..."
                InputProps={{
                  ...params.InputProps,
                  endAdornment: (
                    <React.Fragment>
                      {loadingTeams ? <CircularProgress color="inherit" size={20} /> : null}
                      {params.InputProps.endAdornment}
                    </React.Fragment>
                  ),
                }}
              />
            )}
            sx={{ mb: 2 }}
          />
          <Autocomplete
            multiple
            freeSolo
            id="tags-autocomplete"
            options={[]}
            value={tags}
            onChange={(event, newValue) => {
              setTags(newValue as string[]);
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                variant="outlined"
                label="Tags (Optional)"
                placeholder="Type a tag and press Enter"
                sx={{ mt: 2 }}
              />
            )}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setOpenModal(false)} color="inherit" disabled={createLoading}>
            Cancel
          </Button>
          <Button 
            onClick={handleCreateThread} 
            variant="contained" 
            color="primary"
            disabled={createLoading || !title.trim() || !content.trim()}
          >
            {createLoading ? 'Creating...' : 'Post Thread'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
    </Box>
  );
}
