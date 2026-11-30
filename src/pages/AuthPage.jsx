import { useState } from 'react';
import { supabase } from '../supabaseClient';

export default function AuthPage({ onLoginSuccess }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    const { data, error } = isSignUp
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    if (error) setMessage(error.message);
    else if (data.session) onLoginSuccess(data.session);
    else setMessage('Check your email to confirm your account!');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-md bg-slate-900 p-8 rounded-2xl border border-slate-800 space-y-4">
        <h2 className="text-2xl font-bold">{isSignUp ? 'Create Investor Account' : 'Investor Login'}</h2>
        <input
          type="email"
          placeholder="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700"
          required
        />
        <input
          type="password"
          placeholder="Password (min 6 chars)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700"
          required
        />
        {message && <p className="text-sm text-amber-400">{message}</p>}
        <button type="submit" className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-semibold cursor-pointer">
          {isSignUp ? 'Sign Up' : 'Sign In'}
        </button>
        <p onClick={() => setIsSignUp(!isSignUp)} className="text-sm text-center text-slate-400 cursor-pointer hover:text-white">
          {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
        </p>
      </form>
    </div>
  );
}
