import { Link, NavLink, useNavigate } from 'react-router-dom';
import { CalendarClock, LogOut, ShieldCheck, Layers, ClipboardList } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
                <CalendarClock className="h-5 w-5" />
              </span>
              LabSlot
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              <NavLink to="/" end className={navClass}>
                <Layers className="h-4 w-4" />
                Resources
              </NavLink>
              {user && !isAdmin && (
                <NavLink to="/my-bookings" className={navClass}>
                  <ClipboardList className="h-4 w-4" />
                  My Bookings
                </NavLink>
              )}
              {isAdmin && (
                <>
                  <NavLink to="/admin/bookings" className={navClass}>
                    <ClipboardList className="h-4 w-4" />
                    Bookings Queue
                  </NavLink>
                  <NavLink to="/admin/resources" className={navClass}>
                    <ShieldCheck className="h-4 w-4" />
                    Manage Resources
                  </NavLink>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-medium text-slate-900 leading-tight">{user.name}</p>
                  <p className="text-xs text-slate-500 leading-tight">{user.role}</p>
                </div>
                <button onClick={handleLogout} className="btn-secondary">
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">
                  Sign in
                </Link>
                <Link to="/register" className="btn-primary">
                  Register
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile nav */}
        <nav className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          <NavLink to="/" end className={navClass}>
            Resources
          </NavLink>
          {user && !isAdmin && (
            <NavLink to="/my-bookings" className={navClass}>
              My Bookings
            </NavLink>
          )}
          {isAdmin && (
            <>
              <NavLink to="/admin/bookings" className={navClass}>
                Bookings
              </NavLink>
              <NavLink to="/admin/resources" className={navClass}>
                Manage
              </NavLink>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        LabSlot — Campus Lab &amp; Equipment Resource Booking System
      </footer>
    </div>
  );
}
