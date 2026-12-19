import { Navigate } from "@/lib/router-compat";
import { useAuth } from "@/hooks/useAuth";

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, isLoyaltyMember, loyaltyMemberCode } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;

  if (isLoyaltyMember) {
    return <Navigate to={loyaltyMemberCode ? `/loyalty/${loyaltyMemberCode}` : "/loyalty-login"} replace />;
  }

  return <>{children}</>;
};