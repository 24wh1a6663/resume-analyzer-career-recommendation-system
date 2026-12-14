import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Compass,
  FileCheck2,
  FileSearch,
  FileText,
  GitCompare,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Menu,
  Moon,
  PenTool,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { CareerLensLogo } from '../components/AnimatedPrimitives';
import { useToast } from '../components/ToastProvider';

interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  is_read: number;
  created_at: string;
}

const BREADCRUMB_MAP: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/resumes/upload': 'Resume Analyzer',
  '/resumes': 'Resume History',
  '/ats-report': 'ATS Score Report',
  '/career-recommendations': 'Career Recommendations',
  '/job-matching': 'Job Matcher',
  '/skill-gaps': 'Skill Gap Analysis',
  '/learning-roadmap': 'Learning Roadmap',
  '/resume-builder': 'Resume Builder',
  '/jobs': 'Recommended Jobs',
  '/job-tracker': 'Job Tracker',
  '/profile': 'Profile',
  '/settings': 'Settings',
  '/admin/dashboard': 'Admin Console',
};

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const {
    user,
    accessToken,
    emailVerified,
    resendVerificationEmail,
    refreshEmailVerification,
    logout,
    darkMode,
    toggleDarkMode,
    refreshSession,
  } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [resendingVerification, setResendingVerification] = useState(false);
  const [checkingVerification, setCheckingVerification] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    apiRequest<{ notifications: NotificationItem[] }>('/api/user/notifications', {
      token: accessToken,
      onTokenRefresh: refreshSession,
    })
      .then((d) => setNotifications(d.notifications))
      .catch(() => {});
  }, [accessToken, location.pathname, refreshSession]);

  const unreadCount = notifications.filter((n) => n.is_read === 0).length;

  const markRead = async (id: number) => {
    if (!accessToken) return;
    await apiRequest(`/api/user/notifications/${id}/read`, {
      method: 'PATCH',
      token: accessToken,
      onTokenRefresh: refreshSession,
    });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
  };

  const navGroups = [
    {
      label: 'Core',
      items: [
        { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/resumes/upload', label: 'Resume Analyzer', icon: FileSearch },
        { to: '/ats-report', label: 'ATS Score Report', icon: FileCheck2 },
        { to: '/career-recommendations', label: 'Career Recommendations', icon: Compass },
        { to: '/resumes', label: 'Resume History', icon: FileText },
      ],
    },
    {
      label: 'Intelligence Suite',
      items: [
        { to: '/job-matching', label: 'Job Matcher', icon: GitCompare },
        { to: '/skill-gaps', label: 'Skill Gap Analysis', icon: BarChart3 },
        { to: '/learning-roadmap', label: 'Learning Roadmap', icon: GraduationCap },
        { to: '/resume-builder', label: 'Resume Builder', icon: PenTool },
        { to: '/jobs', label: 'Recommended Jobs', icon: Briefcase },
        { to: '/job-tracker', label: 'Job Tracker', icon: ClipboardList },
      ],
    },
    {
      label: 'Account',
      items: [
        { to: '/profile', label: 'Profile', icon: User },
        { to: '/settings', label: 'Settings', icon: Settings },
        ...(user?.role === 'admin' ? [{ to: '/admin/dashboard', label: 'Admin Console', icon: ShieldCheck }] : []),
      ],
    },
  ];

  const currentTitle = location.pathname.includes('/analysis')
    ? 'Resume Analysis Results'
    : BREADCRUMB_MAP[location.pathname] || 'Workspace';

  return (
    <div className="min-h-screen flex bg-[#F7F8FC] dark:bg-[#0B0E17] text-[#171B2D] dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-30 bg-[#171B2D]/40 backdrop-blur-[2px] lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Fixed Collapsible Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen shrink-0 bg-white dark:bg-[#121726] border-r border-[#171B2D]/[0.08] dark:border-white/[0.08] flex flex-col transition-all duration-200 ease-out ${
          collapsed ? 'lg:w-[76px]' : 'lg:w-[260px]'
        } w-[260px] ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand + Collapse Toggle */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#171B2D]/[0.06] dark:border-white/[0.06]">
          <Link
            to="/dashboard"
            className="flex items-center gap-2.5 min-w-0"
            title="CareerLens"
          >
            <CareerLensLogo size={30} />
            {!collapsed && (
              <div className="min-w-0">
                <span className="font-display text-base font-bold tracking-tight text-[#171B2D] dark:text-white block truncate">
                  CareerLens
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-[#747B91] hover:text-[#171B2D] hover:bg-slate-100 dark:hover:bg-white/5 dark:hover:text-white transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-[#747B91] hover:text-[#171B2D] dark:hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {navGroups.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <p className="px-3 mb-2 text-[11px] font-semibold text-[#747B91] dark:text-slate-500">
                  {group.label}
                </p>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/resumes'}
                      onClick={() => setSidebarOpen(false)}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `group flex items-center ${
                          collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                        } py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 whitespace-nowrap ${
                          isActive
                            ? 'bg-gradient-to-r from-[#635BFF]/12 to-[#2563EB]/8 text-[#635BFF] dark:text-[#8C85FF] shadow-[inset_0_0_0_1px_rgba(99,91,255,0.18)]'
                            : 'text-[#747B91] hover:bg-[#F7F8FC] hover:text-[#171B2D] dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-white'
                        }`
                      }
                    >
                      <Icon className="w-[18px] h-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom User Profile Anchor */}
        <div className="p-3 border-t border-[#171B2D]/[0.06] dark:border-white/[0.06]">
          <div
            className={`flex items-center ${
              collapsed ? 'justify-center' : 'gap-3'
            } p-2 rounded-xl bg-[#F7F8FC] dark:bg-white/[0.04] mb-2.5`}
          >
            <img
              src={user?.avatarUrl || '/src/assets/images/avatar_default_candidate_1796634378876.jpg'}
              alt={user?.fullName || 'Candidate'}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.src = '/src/assets/images/avatar_default_candidate_1796634378876.jpg';
              }}
              className="w-9 h-9 rounded-full object-cover border border-[#635BFF]/20 shrink-0"
            />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#171B2D] dark:text-white truncate">{user?.fullName}</p>
                <p className="text-[11px] text-[#747B91] dark:text-slate-400 truncate" title={user?.email}>
                  {user?.email}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={async () => {
              const target = user?.role === 'admin' ? '/admin' : '/login';
              await logout();
              navigate(target);
            }}
            title="Logout"
            className={`w-full flex items-center justify-center ${
              collapsed ? 'px-2' : 'gap-2 px-3'
            } py-2 text-xs font-medium text-[#747B91] hover:text-[#171B2D] dark:text-slate-400 dark:hover:text-white border border-[#171B2D]/[0.08] dark:border-white/[0.08] rounded-xl hover:bg-[#F7F8FC] dark:hover:bg-white/[0.04] transition-colors`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-16 bg-white/85 dark:bg-[#121726]/85 backdrop-blur-md border-b border-[#171B2D]/[0.07] dark:border-white/[0.07] px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[#747B91] hover:bg-[#F7F8FC] dark:text-slate-300 dark:hover:bg-white/5"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-[#747B91] dark:text-slate-400 min-w-0">
              <Link to="/dashboard" className="hover:text-[#171B2D] dark:hover:text-white whitespace-nowrap shrink-0">
                Workspace
              </Link>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[#171B2D] dark:text-white truncate">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 relative">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-2 rounded-xl text-[#747B91] hover:text-[#171B2D] hover:bg-[#F7F8FC] dark:text-slate-300 dark:hover:bg-white/5 transition-colors"
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2 rounded-xl text-[#747B91] hover:text-[#171B2D] hover:bg-[#F7F8FC] dark:text-slate-300 dark:hover:bg-white/5 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#635BFF] text-white text-[10px] font-mono flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            <Link
              to="/resumes/upload"
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] hover:opacity-95 rounded-xl shadow-sm transition-all whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Analyze Resume</span>
            </Link>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 top-12 w-80 bg-white dark:bg-[#14192B] border border-[#171B2D]/10 dark:border-white/10 rounded-2xl shadow-xl p-3.5 z-50"
                >
                  <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-100 dark:border-white/10">
                    <span className="text-xs font-semibold text-[#171B2D] dark:text-white">Activity & Alerts</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-[#747B91] hover:text-[#171B2D] dark:hover:text-white"
                    >
                      Close
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[#747B91] py-6 text-center">No notifications yet.</p>
                  ) : (
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
                      {notifications.map((n) => (
                        <div key={n.id} className="py-2.5 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-medium ${
                                n.is_read ? 'text-[#747B91]' : 'text-[#171B2D] dark:text-white'
                              }`}
                            >
                              {n.title}
                            </p>
                            <p className="text-xs text-[#747B91] dark:text-slate-400 mt-0.5">{n.message}</p>
                          </div>
                          {!n.is_read && (
                            <button
                              type="button"
                              onClick={() => markRead(n.id)}
                              className="text-[11px] font-semibold text-[#635BFF] shrink-0 hover:underline"
                            >
                              Read
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
          {!emailVerified && user?.authProvider === 'password' && (
            <div className="mb-6 p-3.5 rounded-2xl bg-[#F59E0B]/[0.08] border border-[#F59E0B]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 text-xs text-[#171B2D] dark:text-slate-200">
                <MailCheck className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  Please verify <strong>{user.email}</strong> using the link sent to your inbox.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={resendingVerification}
                  onClick={async () => {
                    setResendingVerification(true);
                    try {
                      await resendVerificationEmail();
                      showToast('Verification Sent', `Check ${user.email} for your verification link.`, 'success');
                    } catch (err) {
                      showToast(
                        'Unable to Send',
                        err instanceof Error ? err.message : 'Try again in a moment.',
                        'error'
                      );
                    } finally {
                      setResendingVerification(false);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-[#171B2D] dark:text-white bg-white dark:bg-[#121726] border border-[#171B2D]/12 dark:border-white/15 rounded-xl hover:border-[#635BFF]/40 disabled:opacity-60"
                >
                  {resendingVerification ? 'Sending...' : 'Resend Link'}
                </button>
                <button
                  type="button"
                  disabled={checkingVerification}
                  onClick={async () => {
                    setCheckingVerification(true);
                    try {
                      const verified = await refreshEmailVerification();
                      if (verified) {
                        showToast('Email Verified', 'Your email address is now verified.', 'success');
                      } else {
                        showToast('Still Pending', 'Click the link in your inbox, then refresh status.', 'info');
                      }
                    } finally {
                      setCheckingVerification(false);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#635BFF] to-[#2563EB] rounded-xl disabled:opacity-60"
                >
                  {checkingVerification ? 'Checking...' : "I've Verified"}
                </button>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
