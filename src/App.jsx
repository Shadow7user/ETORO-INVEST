import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { supabase } from './supabaseClient';
import { isAdminSession } from './lib/adminAuth';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import AdminPage from './pages/AdminPage';

function LandingWrapper({ session }) {
  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-950">
      <div className="fixed bottom-5 left-6 z-50">
        <Link
          to={session ? '/dashboard' : '/auth'}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-full shadow-lg transition"
        >
          {session ? 'Portfolio Dashboard' : 'Client Portal'}
        </Link>
      </div>
      <iframe
        src="/landing.html"
        title="eToro Invest Product Catalogue and Portfolio Showcase"
        className="w-full h-full border-0"
      />
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const isAdmin = session?.user?.email === 'morontomornica11@proton.me';

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (active) {
          setSession(session);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) setSession(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">
        Loading portfolio session...
      </div>
    );
  }

  const adminAccess = isAdminSession(session);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingWrapper session={session} />} />
        <Route
          path="/auth"
          element={
            session ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <AuthPage onLoginSuccess={setSession} />
            )
          }
        />
        <Route
          path="/dashboard"
          element={
            session ? (
              <Dashboard session={session} />
            ) : (
              <Navigate to="/auth" replace />
            )
          }
        />
        <Route
          path="/admin"
          element={
            !session ? (
              <Navigate to="/auth" replace />
            ) : adminAccess ? (
              <AdminPage session={session} />
            ) : (
              <Navigate to="/dashboard" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
