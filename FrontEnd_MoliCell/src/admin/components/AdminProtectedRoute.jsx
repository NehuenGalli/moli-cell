import { Navigate, useLocation } from 'react-router-dom';
import { useAdminAuth } from '../context/useAdminAuth';
import { urlLoginConRetorno } from '../utils/loginRedirect';

export default function AdminProtectedRoute({ children }) {
  const { isAuthenticated, initializing } = useAdminAuth();
  const location = useLocation();

  if (initializing) {
    return <div role="status" aria-live="polite">Validando sesión…</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to={urlLoginConRetorno(location)} replace />;
  }

  return children;
}
