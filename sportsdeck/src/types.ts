export interface Team {
  id: number;
  name: string;
  logo: string | null;
  leagueId: number;
}

export interface PostHistory {
  id: number;
  title: string;
  content: string;
  translation: string | null;
  createdAt: Date;
  postId: number;
}

export interface Post {
  id: number;
  createdAt: Date;
  updatedAt: Date;
  authorId: number;
  threadId: number;
  isHidden: boolean;
  history?: PostHistory[];
}

export interface DiscussionThread {
  id: number;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  authorId: number;
  teamId: number | null;
  matchId: number | null;
  sentimentOverall: string | null;
  isModerated: boolean;
  isDeleted: boolean;
}

export interface Follow {
  id: number;
  followerId: number;
  followingId: number;
  createdAt: Date;
}

export interface User {
  id: number;
  email: string;
  password?: string | null;
  googleId?: string | null;
  username: string | null;
  avatar: string | null;
  favoriteTeamId?: number | null;
  favoriteTeam?: Team | null;
  role: string;
  isBanned: boolean;
  followers?: User[];
  following?: User[];
  discussionThreads?: DiscussionThread[];
  posts?: Post[];
}

export interface UserProfileResponse extends Omit<User, 'password' | 'googleId' | 'email'> {
  followers: Partial<User>[];
  following: Partial<User>[];
}

export interface PostCreationData {
  authorId: number;
  threadId: number;
  title: string | null;
  content: string;
  parentId: number | null;
}
