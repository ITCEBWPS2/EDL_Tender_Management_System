import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { APP_VERSION_LABEL } from '../config/appVersion';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { WELCOME_BACKGROUND_STYLE } from '../config/background';

export function WelcomePage() {
  const navigate = useNavigate();
  const { isAuthenticated, user, getRoleHomeRoute } = useAuth();

  // If logged in → redirect to dashboard (preserve existing auth logic)
  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.mustChangePassword) {
        navigate('/change-password', { replace: true });
      } else {
        navigate(getRoleHomeRoute(user.role), { replace: true });
      }
    }
  }, [isAuthenticated, user, getRoleHomeRoute, navigate]);

  // Set page title
  useEffect(() => {
    document.title = 'Tender Management System - Welcome';
    return () => {
      document.title = 'Tender Management System';
    };
  }, []);

  const handleStartPortal = () => {
    if (isAuthenticated && user) {
      navigate(user.mustChangePassword ? '/change-password' : getRoleHomeRoute(user.role));
    } else {
      navigate('/login');
    }
  };

  return (
    <div
      style={WELCOME_BACKGROUND_STYLE}
      className="relative min-h-[100dvh] flex flex-col justify-between overflow-x-hidden select-none bg-cover bg-[position:65%_center] sm:bg-center"
    >
      {/* ── Soft dark navy/purple radial glow behind text for contrast ── */}
      <div
        className="absolute pointer-events-none z-10"
        style={{
          width: 'min(96vw, 1100px)',
          height: 'min(70vh, 600px)',
          background: 'radial-gradient(ellipse at center, rgba(16, 20, 80, 0.45) 0%, rgba(16, 20, 80, 0.2) 45%, transparent 72%)',
          top: '28%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
        }}
        aria-hidden="true"
      />

      {/* ── MAIN CONTENT: centered text & CTA stack ── */}
      <main className="relative z-20 flex-1 flex flex-col items-center justify-center px-4 pt-10 pb-8 sm:pt-14 sm:pb-12 text-center">
        {/* 1. TOP LINE: ── WELCOME TO ── */}
        <div
          className="welcome-animate flex items-center justify-center gap-3 sm:gap-6 mb-3 sm:mb-4 w-full max-w-4xl"
          style={{ animationDelay: '0.1s' }}
        >
          {/* Left yellow bar */}
          <span
            className="h-[2.5px] sm:h-[3.5px] rounded-full flex-1 max-w-[80px] sm:max-w-[200px] md:max-w-[250px]"
            style={{
              backgroundColor: '#FFD21F',
              boxShadow: '0 1px 4px rgba(0,0,0,0.4)',
            }}
            aria-hidden="true"
          />

          <span
            className="font-extrabold uppercase tracking-[1px] sm:tracking-[2px] whitespace-nowrap text-[#FFD21F] text-[20px] sm:text-[36px] md:text-[46px] lg:text-[52px]"
            style={{
              fontFamily: "'Montserrat', 'Poppins', sans-serif",
              textShadow: '0 2px 10px rgba(0,0,0,0.7), 0 0 16px rgba(0,0,0,0.5)',
              lineHeight: 1.1,
            }}
          >
            WELCOME TO
          </span>

          {/* Right yellow bar */}
          <span
            className="h-[2.5px] sm:h-[3.5px] rounded-full flex-1 max-w-[80px] sm:max-w-[200px] md:max-w-[250px]"
            style={{
              backgroundColor: '#FFD21F',
              boxShadow: '0 1px 4px rgba(0,0,0,0.4)',
            }}
            aria-hidden="true"
          />
        </div>

        {/* 2. HEADING: "Tender Management System" (two lines: Tender Management / System) */}
        <h1
          className="welcome-animate font-extrabold text-white text-center tracking-tight max-w-5xl mx-auto mb-5 sm:mb-7"
          style={{
            animationDelay: '0.25s',
            fontFamily: "'Montserrat', 'Poppins', sans-serif",
            fontSize: 'clamp(1.75rem, 4.4vw, 4.1rem)',
            lineHeight: 1.05,
            textShadow: '0 0 24px rgba(18, 20, 105, 0.75), 0 4px 14px rgba(0, 0, 0, 0.65), 0 10px 28px rgba(0, 0, 0, 0.45)',
          }}
        >
          <span className="block whitespace-nowrap">Tender Management</span>
          <span className="block">System</span>
        </h1>

        {/* 3. BUTTON: "START PORTAL" pill gradient button with circular arrow */}
        <div
          className="welcome-animate flex justify-center w-full mt-5 sm:mt-7"
          style={{ animationDelay: '0.4s' }}
        >
          <button
            type="button"
            onClick={handleStartPortal}
            className="group relative flex items-center justify-center gap-2 sm:gap-3
                       rounded-full cursor-pointer
                       transition-all duration-300 ease-out
                       hover:-translate-y-1 active:translate-y-0
                       focus:outline-none focus:ring-4 focus:ring-amber-400/60
                       border-[2px] border-white/90"
            style={{
              background: 'linear-gradient(90deg, #E3000F 0%, #FF6014 48%, #FF9A1F 100%)',
              width: 'clamp(190px, 22vw, 295px)',
              height: 'clamp(44px, 4.6vw, 60px)',
              boxShadow: '0 5px 18px rgba(227, 0, 15, 0.4), 0 0 14px rgba(255, 154, 31, 0.3)',
            }}
          >
            <span
              className="text-white font-extrabold tracking-wider text-[13.5px] sm:text-[16.5px] md:text-[18px] uppercase"
              style={{
                fontFamily: "'Montserrat', 'Poppins', sans-serif",
                textShadow: '0 2px 5px rgba(0,0,0,0.3)',
              }}
            >
              START PORTAL
            </span>

            {/* Circular arrow icon */}
            <span
              className="w-6 h-6 sm:w-8 sm:h-8 rounded-full border-[1.5px] sm:border-2 border-white/90 flex items-center justify-center bg-white/10 group-hover:bg-white/25 group-hover:scale-105 transition-all duration-300 flex-shrink-0"
              aria-label="Enter Portal Arrow"
            >
              <ArrowRight
                className="w-3.5 h-3.5 sm:w-4.5 sm:h-4.5 text-white transition-transform duration-300 group-hover:translate-x-0.5"
                strokeWidth={3}
              />
            </span>
          </button>
        </div>
      </main>

      {/* ── FOOTER: Copyright ── */}
      <footer className="relative z-20 w-full text-center py-3 sm:py-4">
        <p
          className="text-[12px] sm:text-[13px] font-medium tracking-wide text-white"
          style={{
            textShadow: '0 2px 8px rgba(0,0,0,0.85), 0 1px 3px rgba(0,0,0,0.9)',
          }}
        >
          &copy; {new Date().getFullYear()} Electricity Distribution Lanka (Pvt) Ltd &nbsp;|&nbsp; {APP_VERSION_LABEL}
        </p>
      </footer>
    </div>
  );
}

export default WelcomePage;
