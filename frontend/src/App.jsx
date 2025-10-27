import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import useAuthStore from './store/authStore';
import ProtectedRoute from './components/Auth/ProtectedRoute';

// Pages
import Login from './pages/Login';
import Register from './pages/Register';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import Applications from './pages/Applications';
import JobAlerts from './pages/JobAlerts';
import JobOffers from './pages/JobOffers';
import Documents from './pages/Documents';
import NotFound from './pages/NotFound';
import { useEffect } from 'react';

function App() {
  const { isAuthenticated } = useAuthStore();
  useEffect(() => {
    // S'assurer que les classes par défaut sont appliquées
    const isDark = localStorage.getItem('darkMode') === 'true';
    document.documentElement.classList.toggle('dark', isDark);
    
    // Appliquer les classes par défaut au body
    document.body.className = isDark 
      ? 'dark bg-slate-900 text-white' 
      : 'bg-slate-50 text-slate-900';
  }, []);

  

  return (
    <Router>
      <Routes>
        {/* Redirect root to home or login */}
        <Route 
          path="/" 
          element={
            isAuthenticated ? <Navigate to="/home" replace /> : <Navigate to="/login" replace />
          } 
        />

        {/* Public routes */}
        <Route 
          path="/login" 
          element={
            isAuthenticated ? <Navigate to="/home" replace /> : <Login />
          } 
        />
        <Route 
          path="/register" 
          element={
            isAuthenticated ? <Navigate to="/home" replace /> : <Register />
          } 
        />

        {/* Protected routes */}
        <Route
          path="/home"
          element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/applications"
          element={
            <ProtectedRoute>
              <Applications />
            </ProtectedRoute>
          }
        />
        <Route
          path="/job-alerts"
          element={
            <ProtectedRoute>
              <JobAlerts />
            </ProtectedRoute>
          }
        />
        <Route
          path="/job-offers"
          element={
            <ProtectedRoute>
              <JobOffers />
            </ProtectedRoute>
          }
        />
        <Route
          path="/documents"
          element={
            <ProtectedRoute>
              <Documents />
            </ProtectedRoute>
          }
        />
        {/* Not Found route */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
}

export default App;