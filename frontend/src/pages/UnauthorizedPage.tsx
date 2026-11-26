import { ShieldAlert, ArrowLeft, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { APP_BACKGROUND_STYLE } from '../config/background';

export function UnauthorizedPage() {
  const navigate = useNavigate();
  const { user, logout, getRoleHomeRoute } = useAuth();

  const handleReturnHome = () => {
    if (user && user.role) {
      navigate(getRoleHomeRoute(user.role));
    } else {
      navigate('/login');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div
      style={APP_BACKGROUND_STYLE}
      className="min-h-[100dvh] relative flex items-center justify-center p-4 app-background-cover"
    >
      <div className="w-[min(100%,28rem)] bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden text-center p-8 relative">
        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 text-red-600">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-bold text-slate-800 mb-2">Access Denied</h1>
        <p className="text-slate-600 mb-2 text-sm font-semibold">
          You don't have access to this page.
        </p>
        <p className="text-slate-500 mb-6 text-sm">
          Your current role is{' '}
          <span className="font-semibold text-slate-900">{user?.role || 'Guest'}</span>. Please
          contact your system administrator if you believe this is an error.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button onClick={handleReturnHome} className="flex items-center justify-center gap-2">
            <ArrowLeft className="w-4 h-4" /> Go to My Dashboard
          </Button>
          <Button variant="outline" onClick={handleLogout} className="flex items-center justify-center gap-2">
            <LogOut className="w-4 h-4" /> Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
}
