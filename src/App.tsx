import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/ToastProvider';
import { DashboardLayout } from './layouts/DashboardLayout';
import LandingPage from './pages/LandingPage';
import { AdminLoginPage, ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import DashboardPage from './pages/DashboardPage';
import ResumeUploadPage from './pages/ResumeUploadPage';
import ResumeAnalysisPage from './pages/ResumeAnalysisPage';
import ResumeHistoryPage from './pages/ResumeHistoryPage';
import CareerRecommendationsPage from './pages/CareerRecommendationsPage';
import JobMatchingPage from './pages/JobMatchingPage';
import SkillGapPage from './pages/SkillGapPage';
import LearningRoadmapPage from './pages/LearningRoadmapPage';
import ResumeBuilderPage from './pages/ResumeBuilderPage';
import JobDiscoveryPage from './pages/JobDiscoveryPage';
import AtsReportPage from './pages/AtsReportPage';
import JobTrackerPage from './pages/JobTrackerPage';
import { ProfilePage, SettingsPage } from './pages/AccountPages';
import AdminDashboardPage from './pages/AdminDashboardPage';

function AuthLoadingScreen() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F7F8FC] dark:bg-[#0B0E17] text-sm text-[#747B91]">
      <Loader2 className="w-6 h-6 text-[#635BFF] animate-spin" />
      <span>Verifying session...</span>
    </div>
  );
}

function ProtectedRoute({ children, adminOnly = false }: { children: React.ReactNode; adminOnly?: boolean }) {
  const { user, loading } = useAuth();
  if (loading) return <AuthLoadingScreen />;
  if (!user) return <Navigate to={adminOnly ? '/admin' : '/login'} replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <DashboardLayout>{children}</DashboardLayout>;
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <AuthLoadingScreen />;
  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/dashboard'} replace />;
  }
  return <>{children}</>;
}

function AdminLoginRoute() {
  const { user, loading } = useAuth();
  if (loading) return <AuthLoadingScreen />;
  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/dashboard'} replace />;
  }
  return <AdminLoginPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <RegisterPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <PublicOnlyRoute>
                  <ForgotPasswordPage />
                </PublicOnlyRoute>
              }
            />
            <Route path="/admin" element={<AdminLoginRoute />} />

            <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/resumes/upload" element={<ProtectedRoute><ResumeUploadPage /></ProtectedRoute>} />
            <Route path="/resumes/:id/analysis" element={<ProtectedRoute><ResumeAnalysisPage /></ProtectedRoute>} />
            <Route path="/resumes" element={<ProtectedRoute><ResumeHistoryPage /></ProtectedRoute>} />
            <Route path="/ats-report" element={<ProtectedRoute><AtsReportPage /></ProtectedRoute>} />
            <Route path="/career-recommendations" element={<ProtectedRoute><CareerRecommendationsPage /></ProtectedRoute>} />
            <Route path="/job-matching" element={<ProtectedRoute><JobMatchingPage /></ProtectedRoute>} />
            <Route path="/skill-gaps" element={<ProtectedRoute><SkillGapPage /></ProtectedRoute>} />
            <Route path="/learning-roadmap" element={<ProtectedRoute><LearningRoadmapPage /></ProtectedRoute>} />
            <Route path="/resume-builder" element={<ProtectedRoute><ResumeBuilderPage /></ProtectedRoute>} />
            <Route path="/jobs" element={<ProtectedRoute><JobDiscoveryPage /></ProtectedRoute>} />
            <Route path="/job-tracker" element={<ProtectedRoute><JobTrackerPage /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
            <Route path="/admin/dashboard" element={<ProtectedRoute adminOnly><AdminDashboardPage /></ProtectedRoute>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
