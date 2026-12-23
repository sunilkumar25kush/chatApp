import { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import PropTypes from 'prop-types';
import UserAvatar from '../common/UserAvatar';
import storyService from '../../services/storyService';
import { socket } from '../../services/socket';
import { useAuth } from '../../context/useAuth';
import { DashRing } from '../dash-ring';
import './stories.css';

const StoryViewer = lazy(() => import('./StoryViewer'));
const CreateStatusModal = lazy(() => import('./CreateStatusModal'));

function formatFullTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function StatusPage({ onBack }) {
  const { user: currentUser } = useAuth();
  const currentUserId = (currentUser?._id || currentUser?.id)?.toString();

  const [loading, setLoading] = useState(true);
  const [myGroup, setMyGroup] = useState(null);
  const [friendGroups, setFriendGroups] = useState([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [selectedGroupIndex, setSelectedGroupIndex] = useState(0);

  const fetchFeed = useCallback(async () => {
    try {
      const data = await storyService.getFeed();
      setMyGroup(data.myGroup || null);
      setFriendGroups(data.friendGroups || []);
    } catch {
      /* ignore gracefully */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFeed();
  }, [fetchFeed]);

  // Real-time socket events for stories lifecycle and multi-tab synchronization
  useEffect(() => {
    // 1. New story created by author or eligible friend
    const handleNewStory = () => {
      fetchFeed();
    };

    // 2. Story viewed: update view count and sync seen/unseen state across tabs in real-time
    const handleStoryViewed = (payload = {}) => {
      const { storyId, isOwnView, totalViews, viewer } = payload;
      if (!storyId) {
        fetchFeed();
        return;
      }

      if (isOwnView) {
        // Multi-tab sync: mark story as seen so it moves from Recent to Viewed updates
        setFriendGroups((prev) =>
          prev.map((fg) => {
            const hasTarget = (fg.stories || []).some((s) => (s._id || s.id) === storyId);
            if (!hasTarget) return fg;
            const updatedStories = fg.stories.map((s) =>
              (s._id || s.id) === storyId ? { ...s, viewed: true } : s
            );
            const hasUnseen = updatedStories.some((s) => !s.viewed);
            return { ...fg, stories: updatedStories, hasUnseen };
          })
        );
      } else if (viewer) {
        // A viewer viewed the user's story: update view count live
        setMyGroup((prev) => {
          if (!prev || !prev.stories) return prev;
          const updated = prev.stories.map((s) => {
            if ((s._id || s.id) === storyId) {
              const currentViewers = s.viewers || [];
              const viewerId = viewer.user?._id || viewer.user?.id;
              const exists = currentViewers.some((v) => (v.user?._id || v.user?.id) === viewerId);
              return {
                ...s,
                viewsCount: totalViews || (s.viewsCount || 0) + 1,
                viewers: exists ? currentViewers : [...currentViewers, viewer]
              };
            }
            return s;
          });
          return { ...prev, stories: updated };
        });
      }
    };

    // 3. Story deleted or expired: remove from UI immediately without page refresh
    const handleStoryRemoved = ({ storyId } = {}) => {
      if (!storyId) {
        fetchFeed();
        return;
      }
      setMyGroup((prev) => {
        if (!prev || !prev.stories) return prev;
        const filtered = prev.stories.filter((s) => (s._id || s.id) !== storyId);
        return filtered.length > 0 ? { ...prev, stories: filtered } : null;
      });
      setFriendGroups((prev) =>
        prev
          .map((fg) => {
            const filtered = (fg.stories || []).filter((s) => (s._id || s.id) !== storyId);
            if (filtered.length === 0) return null;
            const hasUnseen = filtered.some((s) => !s.viewed);
            return { ...fg, stories: filtered, hasUnseen };
          })
          .filter(Boolean)
      );
    };

    // 4. Story privacy updated: re-sync feed for accurate audience
    const handleStoryUpdated = () => {
      fetchFeed();
    };

    // 5. Reconnection & online sync: catch up on any missed events while disconnected
    const handleSync = () => {
      fetchFeed();
    };

    // Bind canonical and legacy event names
    socket.on('story:created', handleNewStory);
    socket.on('story_new', handleNewStory);
    socket.on('story:viewed', handleStoryViewed);
    socket.on('story_viewed', handleStoryViewed);
    socket.on('story:deleted', handleStoryRemoved);
    socket.on('story_deleted', handleStoryRemoved);
    socket.on('story:expired', handleStoryRemoved);
    socket.on('story_expired', handleStoryRemoved);
    socket.on('story:updated', handleStoryUpdated);
    socket.on('story_privacy_updated', handleStoryUpdated);
    socket.on('connect', handleSync);
    window.addEventListener('online', handleSync);

    // Periodic client-side sweep for stories passing their 24h expiration timestamp
    const sweepInterval = setInterval(() => {
      const now = new Date();
      setMyGroup((prev) => {
        if (!prev || !prev.stories) return prev;
        const valid = prev.stories.filter((s) => new Date(s.expiresAt) > now);
        return valid.length > 0 ? { ...prev, stories: valid } : null;
      });
      setFriendGroups((prev) =>
        prev
          .map((fg) => {
            const valid = (fg.stories || []).filter((s) => new Date(s.expiresAt) > now);
            if (valid.length === 0) return null;
            const hasUnseen = valid.some((s) => !s.viewed);
            return { ...fg, stories: valid, hasUnseen };
          })
          .filter(Boolean)
      );
    }, 60000);

    return () => {
      socket.off('story:created', handleNewStory);
      socket.off('story_new', handleNewStory);
      socket.off('story:viewed', handleStoryViewed);
      socket.off('story_viewed', handleStoryViewed);
      socket.off('story:deleted', handleStoryRemoved);
      socket.off('story_deleted', handleStoryRemoved);
      socket.off('story:expired', handleStoryRemoved);
      socket.off('story_expired', handleStoryRemoved);
      socket.off('story:updated', handleStoryUpdated);
      socket.off('story_privacy_updated', handleStoryUpdated);
      socket.off('connect', handleSync);
      window.removeEventListener('online', handleSync);
      clearInterval(sweepInterval);
    };
  }, [fetchFeed]);

  const viewerGroups = useMemo(() => {
    const list = [];
    if (myGroup && myGroup.stories?.length > 0) {
      list.push({ ...myGroup, isMe: true });
    }
    (friendGroups || []).forEach((fg) => {
      if (fg.stories?.length > 0) {
        list.push(fg);
      }
    });
    return list;
  }, [myGroup, friendGroups]);

  const recentUpdates = useMemo(() => {
    return friendGroups.filter((g) => g.hasUnseen);
  }, [friendGroups]);

  const viewedUpdates = useMemo(() => {
    return friendGroups.filter((g) => !g.hasUnseen);
  }, [friendGroups]);

  const handleOpenViewer = (group) => {
    const idx = viewerGroups.findIndex(
      (g) => (g.user?._id || g.user?.id) === (group.user?._id || group.user?.id)
    );
    if (idx !== -1) {
      setSelectedGroupIndex(idx);
      setViewerOpen(true);
    }
  };

  const myHasStories = Boolean(myGroup && myGroup.stories?.length > 0);

  return (
    <div style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--theme-chat-bg, #181a20)', overflowY: 'auto' }}>
      {/* Top Header */}
      <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color, rgba(255,255,255,0.07))', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              style={{ background: 'none', border: 'none', color: 'var(--text-main, #fff)', fontSize: 20, cursor: 'pointer', padding: 4 }}
              title="Back"
            >
              ←
            </button>
          )}
          <div>
            <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--text-main, #fff)' }}>
              Status & Stories
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--text-muted, #9ca3af)' }}>
              Share photos, videos and text updates that disappear after 24 hours.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          style={{
            padding: '10px 18px',
            borderRadius: 10,
            background: 'var(--color-primary, var(--theme-primary, #7c3aed))',
            color: '#fff',
            border: 'none',
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            boxShadow: '0 4px 12px rgba(124, 58, 237, 0.35)'
          }}
        >
          <span>➕</span>
          <span>Add Status</span>
        </button>
      </div>

      <div style={{ maxWidth: 840, width: '100%', margin: '0 auto', padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: 28, boxSizing: 'border-box' }}>
        {/* ── My Status Card ── */}
        <div style={{ background: 'var(--bg-surface, #1e222b)', border: '1px solid var(--border-color, rgba(255,255,255,0.08))', borderRadius: 16, padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div
              style={{ display: 'flex', alignItems: 'center', gap: 14, cursor: myHasStories ? 'pointer' : 'default' }}
              onClick={myHasStories ? () => handleOpenViewer(myGroup) : undefined}
            >
              <div className={`story-ring-wrapper ${myHasStories ? 'story-ring-my-active' : 'story-ring-none'}`} style={{ width: 56, height: 56 }}>
                <div className={myHasStories ? 'story-ring-inner' : ''}>
                  <UserAvatar
                    src={currentUser?.avatar}
                    name={currentUser?.fullName || currentUser?.username}
                    size={48}
                  />
                </div>
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-main, #fff)' }}>
                  My Status
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-muted, #9ca3af)', marginTop: 2 }}>
                  {myHasStories
                    ? `${myGroup.stories.length} active update${myGroup.stories.length > 1 ? 's' : ''} • Latest at ${formatFullTime(myGroup.latestTimestamp)}`
                    : 'No active updates. Tap to share with your friends.'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              {myHasStories && (
                <button
                  type="button"
                  onClick={() => handleOpenViewer(myGroup)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    background: 'rgba(255,255,255,0.08)',
                    border: '1px solid rgba(255,255,255,0.12)',
                    color: '#fff',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  View Status
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(true)}
                style={{
                  padding: '8px 16px',
                  borderRadius: 8,
                  background: 'var(--color-primary, var(--theme-primary, #7c3aed))',
                  border: 'none',
                  color: '#fff',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                + New Update
              </button>
            </div>
          </div>
        </div>

        {/* ── Recent Updates (Unseen) ── */}
        <div>
          <h3 style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--color-primary, #a855f7)', marginBottom: 12 }}>
            Recent Updates ({recentUpdates.length})
          </h3>

          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '16px 0', color: 'var(--text-muted, #9ca3af)', fontSize: 14 }}>
              <DashRing style={{ width: 24, height: 24, color: 'var(--color-primary, #a855f7)' }} />
              <span>Loading status updates...</span>
            </div>
          ) : recentUpdates.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', background: 'rgba(255,255,255,0.02)', borderRadius: 12, border: '1px dashed rgba(255,255,255,0.08)' }}>
              <p style={{ color: 'var(--text-muted, #9ca3af)', margin: 0, fontSize: 14 }}>
                No new recent updates from your friends.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14 }}>
              {recentUpdates.map((group) => {
                const author = group.user || {};
                const name = author.fullName || author.username || 'Friend';
                return (
                  <div
                    key={author._id || author.id}
                    onClick={() => handleOpenViewer(group)}
                    style={{
                      background: 'var(--bg-surface, #1e222b)',
                      border: '1px solid var(--border-color, rgba(255,255,255,0.08))',
                      borderRadius: 14,
                      padding: 14,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      transition: 'transform 0.18s ease, border-color 0.18s ease'
                    }}
                  >
                    <div className="story-ring-wrapper story-ring-unseen" style={{ width: 52, height: 52 }}>
                      <div className="story-ring-inner">
                        <UserAvatar src={author.avatar} name={name} size={44} />
                      </div>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-main, #fff)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted, #9ca3af)', marginTop: 2 }}>
                        {formatFullTime(group.latestTimestamp)} • {group.stories.length} update{group.stories.length > 1 ? 's' : ''}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Viewed Updates ── */}
        {viewedUpdates.length > 0 && (
          <div>
            <h3 style={{ fontSize: 13, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted, #9ca3af)', marginBottom: 12 }}>
              Viewed Updates ({viewedUpdates.length})
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14 }}>
              {viewedUpdates.map((group) => {
                const author = group.user || {};
                const name = author.fullName || author.username || 'Friend';
                return (
                  <div
                    key={author._id || author.id}
                    onClick={() => handleOpenViewer(group)}
                    style={{
                      background: 'var(--bg-surface, #1e222b)',
                      border: '1px solid var(--border-color, rgba(255,255,255,0.08))',
                      borderRadius: 14,
                      padding: 14,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      opacity: 0.8
                    }}
                  >
                    <div className="story-ring-wrapper story-ring-seen" style={{ width: 52, height: 52 }}>
                      <div className="story-ring-inner">
                        <UserAvatar src={author.avatar} name={name} size={44} />
                      </div>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-main, #fff)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted, #9ca3af)', marginTop: 2 }}>
                        {formatFullTime(group.latestTimestamp)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Create Status Modal */}
      {isCreateModalOpen && (
        <Suspense fallback={null}>
          <CreateStatusModal
            isOpen={isCreateModalOpen}
            onClose={() => setIsCreateModalOpen(false)}
            onStoryCreated={fetchFeed}
          />
        </Suspense>
      )}

      {/* Story Viewer */}
      {viewerOpen && viewerGroups.length > 0 && (
        <Suspense fallback={null}>
          <StoryViewer
            isOpen={viewerOpen}
            initialUserGroupIndex={selectedGroupIndex}
            userGroups={viewerGroups}
            currentUserId={currentUserId}
            onClose={() => setViewerOpen(false)}
            onStoryDeleted={fetchFeed}
          />
        </Suspense>
      )}
    </div>
  );
}

StatusPage.propTypes = {
  onBack: PropTypes.func
};
