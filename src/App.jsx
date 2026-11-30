import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { supabase } from './supabaseClient';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import AdminPage from './pages/AdminPage';

const ADMIN_EMAIL = 'morontomornica7@gmail.com';

function LandingWrapper({ session }) {
  return (
    <div className="relative w-full h-screen overflow-hidden">
      <div className="fixed bottom-5 left-6 z-50">
        <Link
          to={session ? '/dashboard' : '/auth'}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-full shadow-lg transition"
        >
          {session ? 'Go to Dashboard' : 'Investor Login'}
        </Link>
      </div>
      <iframe src="/landing.html" title="Investment Platform" className="w-full h-full border-0" />
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (loading) return null;

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingWrapper session={session} />} />
        <Route path="/auth" element={session ? <Navigate to="/dashboard" /> : <AuthPage onLoginSuccess={setSession} />} />
        <Route path="/dashboard" element={session ? <Dashboard session={session} /> : <Navigate to="/auth" />} />
        <Route
          path="/admin"
          element={
            !session ? <Navigate to="/auth" /> :
              session.user.email === ADMIN_EMAIL ? <AdminPage session={session} /> :
                <Navigate to="/dashboard" />
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
