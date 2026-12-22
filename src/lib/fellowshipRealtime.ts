/**
 * Real-Time Fellowship Sync & Content Ecosystem Hub
 * Backed directly by Supabase (public.posts, public.likes) with BroadcastChannel multi-tab sync.
 * Zero mock seed data.
 */
import { supabase, isSupabaseConfigured } from './supabase';

export interface RealtimePost {
  id: string;
  type: 'article' | 'podcast' | 'video' | 'debate' | 'community_post';
  author: string;
  authorEmail?: string;
  authorAvatar?: string;
  authorCountry?: string;
  title: string;
  summary: string;
  likes: number;
  comments: number;
  tags: string[];
  time: string;
  mediaUrl?: string | null;
  likedBy?: string[];
  createdAt: number;
}

export interface FellowProgressEvent {
  fellowName: string;
  fellowEmail?: string;
  eventType: 'assignment_passed' | 'capstone_passed' | 'module_completed' | 'certification_unlocked';
  score?: number;
  title: string;
  timestamp: number;
}

type RealtimeListener = (event: { type: string; payload: any }) => void;

const CHANNEL_NAME = 'gma_fellowship_realtime_channel';

function formatRelativeTime(iso?: string): string {
  if (!iso) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

class FellowshipRealtimeHub {
  private channel: BroadcastChannel | null = null;
  private listeners: Set<RealtimeListener> = new Set();
  private cachedPosts: RealtimePost[] = [];

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (event) => {
          this.handleIncoming(event.data);
        };
      } catch {
        // BroadcastChannel optional
      }
    }
  }

  public getPosts(): RealtimePost[] {
    return this.cachedPosts;
  }

  public async fetchPosts(): Promise<RealtimePost[]> {
    if (!isSupabaseConfigured) {
      this.cachedPosts = [];
      return [];
    }

    try {
      const [{ data: posts, error }, { data: likes }] = await Promise.all([
        supabase
          .from('posts')
          .select('id, author_id, title, content, tags, type, created_at, profiles:author_id(full_name, avatar_url)')
          .neq('type', 'admin_state')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase.from('likes').select('post_id, user_id'),
      ]);

      if (error || !posts) {
        if (error) console.warn('[Realtime] Failed to fetch posts:', error.message);
        return this.cachedPosts;
      }

      const likesByPost = new Map<string, string[]>();
      (likes || []).forEach((l: any) => {
        const list = likesByPost.get(l.post_id) || [];
        list.push(l.user_id);
        likesByPost.set(l.post_id, list);
      });

      const mapped: RealtimePost[] = posts.map((row: any) => {
        const likedBy = likesByPost.get(row.id) || [];
        const allowedTypes = ['article', 'podcast', 'video', 'debate', 'community_post'];
        const normalizedType = allowedTypes.includes(row.type) ? row.type : 'article';
        return {
          id: row.id,
          type: normalizedType,
          author: row.profiles?.full_name || 'Fellow',
          authorAvatar: row.profiles?.avatar_url || '',
          title: row.title,
          summary: row.content,
          likes: likedBy.length,
          comments: 0,
          tags: Array.isArray(row.tags) ? row.tags : [],
          time: formatRelativeTime(row.created_at),
          likedBy,
          createdAt: new Date(row.created_at).getTime(),
        };
      });

      this.cachedPosts = mapped;
      this.notify({ type: 'POSTS_UPDATED', payload: mapped });
      return mapped;
    } catch (err) {
      console.warn('[Realtime] Exception loading posts:', err);
      return this.cachedPosts;
    }
  }

  public publishPost(post: Omit<RealtimePost, 'id' | 'likes' | 'comments' | 'time' | 'createdAt'>): RealtimePost {
    const newPost: RealtimePost = {
      ...post,
      id: `pending-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      likes: 0,
      comments: 0,
      time: 'Just now',
      likedBy: [],
      createdAt: Date.now(),
    };

    this.cachedPosts = [newPost, ...this.cachedPosts];
    this.broadcast({ type: 'NEW_POST', payload: newPost });
    this.notify({ type: 'NEW_POST', payload: newPost });

    if (isSupabaseConfigured) {
      (async () => {
        try {
          const { data: authData } = await supabase.auth.getUser();
          const authorId = authData?.user?.id;
          if (!authorId) return;

          const { data: inserted, error } = await supabase
            .from('posts')
            .insert({
              author_id: authorId,
              title: post.title,
              content: post.summary,
              tags: post.tags || [],
              type: post.type,
            })
            .select('id, created_at')
            .single();

          if (error) {
            console.warn('[Realtime] Could not persist post to Supabase:', error.message);
            return;
          }

          if (inserted?.id) {
            this.cachedPosts = this.cachedPosts.map((p) =>
              p.id === newPost.id ? { ...p, id: inserted.id, createdAt: new Date(inserted.created_at).getTime() } : p
            );
            this.notify({ type: 'POSTS_UPDATED', payload: this.cachedPosts });
          }
        } catch (err) {
          console.warn('[Realtime] Exception publishing post:', err);
        }
      })();
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('gma_realtime_fellow_content', {
          detail: {
            id: newPost.id,
            fellowName: newPost.author,
            fellowEmail: newPost.authorEmail || '',
            contentType: newPost.type === 'article' ? 'Forum Post' : 'Portfolio Showcase',
            title: newPost.title,
            excerpt: newPost.summary,
            timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
            status: 'Active',
            track: newPost.tags[0] || 'Leadership',
          },
        })
      );
    }

    return newPost;
  }

  public toggleLike(postId: string, userId: string = 'current-fellow'): { likes: number; liked: boolean } {
    let result = { likes: 0, liked: false };

    this.cachedPosts = this.cachedPosts.map((p) => {
      if (p.id === postId) {
        const likedBy = p.likedBy || [];
        const isLiked = likedBy.includes(userId);
        const newLikedBy = isLiked ? likedBy.filter((id) => id !== userId) : [...likedBy, userId];
        const newLikes = isLiked ? Math.max(0, p.likes - 1) : p.likes + 1;
        result = { likes: newLikes, liked: !isLiked };
        return { ...p, likes: newLikes, likedBy: newLikedBy };
      }
      return p;
    });

    if (isSupabaseConfigured && !postId.startsWith('pending-')) {
      (async () => {
        try {
          const { data: authData } = await supabase.auth.getUser();
          const uid = authData?.user?.id;
          if (!uid) return;
          if (result.liked) {
            await supabase.from('likes').insert({ post_id: postId, user_id: uid });
          } else {
            await supabase.from('likes').delete().eq('post_id', postId).eq('user_id', uid);
          }
        } catch (err) {
          console.warn('[Realtime] Like sync notice:', err);
        }
      })();
    }

    this.broadcast({ type: 'POST_LIKED', payload: { postId, ...result } });
    this.notify({ type: 'POST_LIKED', payload: { postId, ...result } });
    return result;
  }

  public broadcastProgress(event: FellowProgressEvent) {
    this.broadcast({ type: 'FELLOW_PROGRESS', payload: event });
    this.notify({ type: 'FELLOW_PROGRESS', payload: event });
  }

  public subscribe(listener: RealtimeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private broadcast(data: { type: string; payload: any }) {
    if (this.channel) {
      try {
        this.channel.postMessage(data);
      } catch {
        // Ignore broadcast errors
      }
    }
  }

  private handleIncoming(data: any) {
    if (data && data.type) {
      this.notify(data);
    }
  }

  private notify(data: { type: string; payload: any }) {
    this.listeners.forEach((l) => l(data));
  }
}

export const fellowshipRealtime = new FellowshipRealtimeHub();
