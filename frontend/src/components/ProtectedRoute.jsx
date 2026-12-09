import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { DashRing } from './dash-ring';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 12,
        height: '60vh',
        color: 'var(--text-muted)'
      }}>
        <DashRing style={{ width: 32, height: 32, color: 'var(--color-primary, #F0882C)' }} />
        <span>Loading user session...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
