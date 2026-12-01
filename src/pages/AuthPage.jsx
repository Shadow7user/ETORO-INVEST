import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';

export default function AuthPage({ onLoginSuccess }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);

    try {
      const { data, error: authError } = isSignUp
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });

      if (authError) {
        setError(authError.message);
      } else if (data?.session) {
        onLoginSuccess(data.session);
      } else {
        setNotice('Check your email to confirm your account before signing in.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white p-4">
      <div className="w-full max-w-md space-y-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition"
        >
          &larr; Back to Product Catalogue
        </Link>
        <form
          onSubmit={handleSubmit}
          className="w-full bg-slate-900 p-8 rounded-2xl border border-slate-800 space-y-4"
        >
          <div>
            <h1 className="text-2xl font-bold">
              {isSignUp ? 'Create Portfolio Account' : 'Client Portal Sign In'}
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              {isSignUp
                ? 'Register to view your assigned product catalogue allocations.'
                : 'Sign in to access your Portfolio Dashboard.'}
            </p>
          </div>
          <input
            type="email"
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-white"
            required
          />
          <input
            type="password"
            minLength={6}
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-white"
            required
          />
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm text-emerald-400">
              {notice}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg font-semibold cursor-pointer transition"
          >
            {submitting
              ? isSignUp
                ? 'Creating Account...'
                : 'Signing In...'
              : isSignUp
                ? 'Create Account'
                : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setError('');
              setNotice('');
            }}
            className="w-full text-sm text-center text-slate-400 cursor-pointer hover:text-white transition"
          >
            {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
          </button>
        </form>
      </div>
    </div>
  );
}
