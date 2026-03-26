'use client';

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';

interface AuthContextType {
  user: any | null;
  followingIds: Set<number>;
  login: (userData: any, token: string) => void;
  logout: () => void;
  followUser: (targetId: number) => void;
  unfollowUser: (targetId: number) => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [followingIds, setFollowingIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);

  const fetchFollowing = async (userId: number) => {
    try {
      const res = await fetch(`/api/user/${userId}/following`);
      const data = await res.json();
      if (res.ok && data.following && data.following.items) {
        setFollowingIds(new Set(data.following.items.map((u: any) => u.id)));
      }
    } catch (e) {
      console.error("Error fetching following list", e);
    }
  };

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
        fetchFollowing(parsedUser.id);
      } catch (e) {
        console.error("Error parsing user from localStorage", e);
        localStorage.removeItem('user');
        localStorage.removeItem('token');
      }
    }
    setLoading(false);
  }, []);

  const login = (userData: any, token: string) => {
    localStorage.setItem('user', JSON.stringify(userData));
    localStorage.setItem('token', token);
    setUser(userData);
    fetchFollowing(userData.id);
  };

  const logout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    setUser(null);
    setFollowingIds(new Set());
  };

  const followUser = (targetId: number) => {
    setFollowingIds(prev => new Set([...Array.from(prev), targetId]));
  };

  const unfollowUser = (targetId: number) => {
    setFollowingIds(prev => {
      const next = new Set(prev);
      next.delete(targetId);
      return next;
    });
  };

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

  return (
    <GoogleOAuthProvider clientId={clientId}>
      <AuthContext.Provider value={{ user, followingIds, login, logout, followUser, unfollowUser, loading }}>
        {children}
      </AuthContext.Provider>
    </GoogleOAuthProvider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
