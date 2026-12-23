import { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import LazyToaster from './components/common/LazyToaster';
import WebsiteShell from './components/WebsiteShell';
import { DashRing } from './components/dash-ring';

const Home = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ChatShell = lazy(() => import('./components/ChatShell'));
const NotFound = lazy(() => import('./pages/NotFound'));
const AdminApp = lazy(() => import('./admin/AdminApp'));

function RouteLoader() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        color: 'var(--text-muted, #94a3b8)',
      }}
    >
      <DashRing style={{ width: 32, height: 32, color: 'var(--color-primary, #F0882C)' }} />
      <span style={{ fontSize: 13 }}>Loading ChatRoom...</span>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <LazyToaster />
        <Suspense fallback={<RouteLoader />}>
          <Routes>
            {/* Admin Panel */}
            <Route path="/admin/*" element={<AdminApp />} />

            {/* Full-screen Gajim Desktop Messenger route */}
            <Route
              path="/chat"
              element={
                <ProtectedRoute>
                  <ChatShell />
                </ProtectedRoute>
              }
            />

            {/* Standard Website Pages with Top Navbar */}
            <Route path="/" element={<WebsiteShell><Home /></WebsiteShell>} />
            <Route path="/login" element={<WebsiteShell><Login /></WebsiteShell>} />
            <Route path="/register" element={<WebsiteShell><Register /></WebsiteShell>} />

            {/* Standalone Full-Screen 404 Page (no Navbar) */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </ThemeProvider>
    </AuthProvider>
  );
}
