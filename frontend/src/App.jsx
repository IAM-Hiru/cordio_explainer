import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import LandingPage from './pages/LandingPage';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import HealthAssessmentPage from './pages/HealthAssessmentPage';
import PredictionResultsPage from './pages/PredictionResultsPage';
import ExplainabilityPage from './pages/ExplainabilityPage';
import ModelPerformancePage from './pages/ModelPerformancePage';
import PredictionHistoryPage from './pages/PredictionHistoryPage';
import ReportsPage from './pages/ReportsPage';
import AboutProjectPage from './pages/AboutProjectPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';

function ProtectedRoute({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
              <Route path="/assess" element={<ProtectedRoute><HealthAssessmentPage /></ProtectedRoute>} />
              <Route path="/results" element={<ProtectedRoute><PredictionResultsPage /></ProtectedRoute>} />
              <Route path="/results/:id" element={<ProtectedRoute><PredictionResultsPage /></ProtectedRoute>} />
              <Route path="/insights" element={<ProtectedRoute><ExplainabilityPage /></ProtectedRoute>} />
              <Route path="/explainability" element={<ProtectedRoute><ExplainabilityPage /></ProtectedRoute>} />
              <Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
              <Route path="/history" element={<ProtectedRoute><PredictionHistoryPage /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
              <Route path="/models" element={<ProtectedRoute><ModelPerformancePage /></ProtectedRoute>} />
              <Route path="/about" element={<ProtectedRoute><AboutProjectPage /></ProtectedRoute>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
