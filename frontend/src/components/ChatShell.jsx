import { Suspense, lazy, useEffect } from 'react';
import { PresenceProvider } from '../hooks/usePresence';
import { WallpaperProvider } from '../context/WallpaperContext';
import { AppearanceProvider } from '../context/AppearanceContext';
import { CallProvider, useCall } from '../context/CallContext';
import Chat from '../pages/Chat';

const CallContainer = lazy(() => import('./calling/CallContainer'));

function useChatPreconnects() {
  useEffect(() => {
    const origins = ['https://res.cloudinary.com', 'https://chatapp-pw9u.onrender.com'];
    const links = [];
    for (const href of origins) {
      if (!document.head.querySelector(`link[rel="preconnect"][href="${href}"]`)) {
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = href;
        link.crossOrigin = 'anonymous';
        document.head.appendChild(link);
        links.push(link);
      }
    }
    return () => {
      for (const link of links) link.remove();
    };
  }, []);
}

function LazyCallOverlay() {
  const { callState, isCallModalOpen } = useCall();
  if (callState === 'idle' && !isCallModalOpen) return null;
  return (
    <Suspense fallback={null}>
      <CallContainer />
    </Suspense>
  );
}

export default function ChatShell() {
  useChatPreconnects();
  return (
    <CallProvider>
      <PresenceProvider>
        <WallpaperProvider>
          <AppearanceProvider>
            <LazyCallOverlay />
            <Chat />
          </AppearanceProvider>
        </WallpaperProvider>
      </PresenceProvider>
    </CallProvider>
  );
}
