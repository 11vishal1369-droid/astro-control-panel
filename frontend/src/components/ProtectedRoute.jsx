import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { SplashLoader } from "@/pages/Login";

/**
 * Gate every admin route: user must be signed in AND be an admin.
 * Non-admins are redirected to /login where they can bootstrap themselves.
 */
const ProtectedRoute = ({ children }) => {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) return <SplashLoader />;
  if (!user || !isAdmin) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  return children;
};

export default ProtectedRoute;
