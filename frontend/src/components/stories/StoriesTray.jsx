import { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import PropTypes from 'prop-types';
import UserAvatar from '../common/UserAvatar';
import storyService from '../../services/storyService';
import { socket } from '../../services/socket';
import { DashRing } from '../dash-ring';
import './stories.css';

const StoryViewer = lazy(() => import('./StoryViewer'));
const CreateStatusModal = lazy(() => import('./CreateStatusModal'));

function formatTrayTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const diffSecs = Math.floor((now - d) / 1000);
  if (diffSecs < 60) return 'now';
  const diffMins = Math.floor(diffSecs / 60);
  if (diffMins < 60) return `${diffMins}m`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h`;
  return '1d';
}

export default function StoriesTray({ currentUser }) {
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
        // Multi-tab sync: current user viewed this story (in another tab or device)
        // Immediately mark story as seen so ring turns from vibrant gradient to muted ring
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

  // Combined viewer groups: my stories (if exists) at index 0, followed by friends
  const viewerGroups = useMemo(() => {
    const list = [];
    if (myGroup && myGroup.stories && myGroup.stories.length > 0) {
      list.push({ ...myGroup, isMe: true });
    }
    (friendGroups || []).forEach((fg) => {
      if (fg.stories && fg.stories.length > 0) {
        list.push(fg);
      }
    });
    return list;
  }, [myGroup, friendGroups]);

  const handleOpenMyStories = () => {
    if (myGroup && myGroup.stories && myGroup.stories.length > 0) {
      setSelectedGroupIndex(0);
      setViewerOpen(true);
    } else {
      setIsCreateModalOpen(true);
    }
  };

  const handleOpenFriendStories = (friendGroup) => {
    const idx = viewerGroups.findIndex(
      (g) => (g.user?._id || g.user?.id) === (friendGroup.user?._id || friendGroup.user?.id)
    );
    if (idx !== -1) {
      setSelectedGroupIndex(idx);
      setViewerOpen(true);
    }
  };

  const currentUserId = (currentUser?._id || currentUser?.id)?.toString();
  const myHasStories = Boolean(myGroup && myGroup.stories && myGroup.stories.length > 0);

  return (
    <div className="stories-tray-container" aria-label="Stories and Status Tray">
      <div className="stories-tray-header">
        <span className="stories-tray-title">
          <span className="stories-tray-title-dot" />
          Status
        </span>
        <button
          type="button"
          className="stories-tray-add-btn"
          onClick={() => setIsCreateModalOpen(true)}
          title="Add Status"
        >
          + Add
        </button>
      </div>

      <div className="stories-scroll-row" role="list">
        {/* ── 1. Current User Item (Always First) ── */}
        <div
          className="story-bubble-item"
          role="listitem"
          onClick={handleOpenMyStories}
          title={myHasStories ? 'View your status' : 'Add a status update'}
        >
          <div
            className={`story-ring-wrapper ${
              myHasStories ? 'story-ring-my-active' : 'story-ring-none'
            }`}
          >
            <div className={myHasStories ? 'story-ring-inner' : ''}>
              <UserAvatar
                src={currentUser?.avatar}
                name={currentUser?.fullName || currentUser?.username || 'You'}
                size={myHasStories ? 48 : 52}
                priority={true}
              />
            </div>
            {/* Plus button to quickly trigger create modal */}
            <span
              className="story-add-badge"
              title="Add status update"
              onClick={(e) => {
                e.stopPropagation();
                setIsCreateModalOpen(true);
              }}
            >
              +
            </span>
          </div>
          <span className="story-bubble-label">Your Status</span>
          <span className="story-bubble-time">
            {myHasStories
              ? `${myGroup.stories.length} update${myGroup.stories.length > 1 ? 's' : ''}`
              : 'Tap to add'}
          </span>
        </div>

        {/* ── Loading Ring + Placeholder ── */}
        {loading && (
          <div className="story-bubble-item" style={{ justifyContent: 'center', gap: 6 }}>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--border-color, rgba(255,255,255,0.06))'
              }}
            >
              <DashRing style={{ width: 24, height: 24, color: 'var(--theme-primary, #a855f7)' }} />
            </div>
            <span className="story-bubble-label" style={{ opacity: 0.7 }}>Loading...</span>
          </div>
        )}

        {/* ── 2. Friends' Stories ── */}
        {!loading &&
          friendGroups.map((group) => {
            const author = group.user || {};
            const displayName = author.fullName || author.username || 'Friend';
            const ringClass = group.hasUnseen ? 'story-ring-unseen' : 'story-ring-seen';

            return (
              <button
                key={author._id || author.id || author.username}
                type="button"
                className="story-bubble-item"
                role="listitem"
                onClick={() => handleOpenFriendStories(group)}
                title={`${displayName}'s status`}
              >
                <div className={`story-ring-wrapper ${ringClass}`}>
                  <div className="story-ring-inner">
                    <UserAvatar
                      src={author.avatar}
                      name={displayName}
                      size={48}
                    />
                  </div>
                </div>
                <span className="story-bubble-label">{displayName}</span>
                <span className="story-bubble-time">
                  {formatTrayTime(group.latestTimestamp)}
                </span>
              </button>
            );
          })}
      </div>

      {/* ── Create Status Modal ── */}
      {isCreateModalOpen && (
        <Suspense fallback={null}>
          <CreateStatusModal
            isOpen={isCreateModalOpen}
            onClose={() => setIsCreateModalOpen(false)}
            onStoryCreated={fetchFeed}
          />
        </Suspense>
      )}

      {/* ── Full-Screen Story Viewer ── */}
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

StoriesTray.propTypes = {
  currentUser: PropTypes.object
};
