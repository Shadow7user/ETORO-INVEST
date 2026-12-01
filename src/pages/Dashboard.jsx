import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { isAdminSession } from '../lib/adminAuth';

const STATUS_STYLES = {
  Active: 'border-emerald-800 bg-emerald-950/60 text-emerald-300',
  Pending: 'border-amber-800 bg-amber-950/60 text-amber-300',
  Completed: 'border-sky-800 bg-sky-950/60 text-sky-300',
};

export default function Dashboard({ session }) {
  const [investments, setInvestments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const canAccessAdmin = isAdminSession(session);

  useEffect(() => {
    let active = true;

    const fetchPortfolio = async () => {
      setLoading(true);
      setError('');

      const { data, error: fetchError } = await supabase
        .from('investments')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false });

      if (!active) return;

      if (fetchError) {
        setError(`Could not load portfolio plans: ${fetchError.message}`);
      } else {
        setInvestments(data ?? []);
      }
      setLoading(false);
    };

    fetchPortfolio();
    return () => {
      active = false;
    };
  }, [session.user.id]);

  const handleSignOut = async () => {
    setError('');
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      setError(`Could not sign out: ${signOutError.message}`);
    }
  };

  const totalAllocated = investments.reduce(
    (sum, item) => sum + Number(item.amount_invested || 0),
    0
  );
  const totalProjectedReturn = investments.reduce(
    (sum, item) => sum + Number(item.expected_roi || 0),
    0
  );

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold">Portfolio Showcase &amp; Dashboard</h1>
            <p className="text-sm text-slate-400">{session.user.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="px-4 py-2 bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded-lg text-sm transition"
            >
              Product Catalogue
            </Link>
            {canAccessAdmin && (
              <Link
                to="/admin"
                className="px-4 py-2 border border-emerald-700 text-emerald-300 hover:bg-emerald-950 rounded-lg text-sm transition"
              >
                Admin Panel
              </Link>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm cursor-pointer transition"
            >
              Sign Out
            </button>
          </div>
        </header>

        {error && (
          <p role="alert" className="rounded-lg border border-red-900 bg-red-950/50 p-3 text-sm text-red-300">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-6 bg-slate-900 rounded-xl border border-slate-800">
            <p className="text-sm text-slate-400">Total Portfolio Allocation</p>
            <p className="text-3xl font-bold mt-1">${totalAllocated.toLocaleString()}</p>
          </div>
          <div className="p-6 bg-slate-900 rounded-xl border border-slate-800">
            <p className="text-sm text-slate-400">Projected Return Benchmark</p>
            <p className="text-3xl font-bold text-emerald-400 mt-1">
              ${totalProjectedReturn.toLocaleString()}
            </p>
          </div>
          <div className="p-6 bg-slate-900 rounded-xl border border-slate-800">
            <p className="text-sm text-slate-400">Assigned Catalogue Plans</p>
            <p className="text-3xl font-bold mt-1">{investments.length}</p>
          </div>
        </div>

        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-semibold">Your Catalogue Portfolio Plans</h2>
            <Link to="/" className="text-sm text-emerald-400 hover:text-emerald-300 transition">
              Compare Catalogue Tiers &rarr;
            </Link>
          </div>

          {loading ? (
            <p className="text-slate-400 text-sm">Loading your assigned catalogue plans...</p>
          ) : investments.length === 0 ? (
            <p className="text-slate-400 text-sm">
              No catalogue plans assigned to this account yet. Review available tiers in the{' '}
              <Link to="/" className="text-emerald-400 hover:underline">
                Product Catalogue
              </Link>{' '}
              or reach our team via the live chat widget.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="pb-2 pr-4">Catalogue Plan</th>
                    <th className="pb-2 pr-4">Allocation</th>
                    <th className="pb-2 pr-4">Projected Return</th>
                    <th className="pb-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {investments.map((inv) => {
                    const badgeStyle =
                      STATUS_STYLES[inv.status] ??
                      'border-slate-700 bg-slate-800 text-slate-200';
                    return (
                      <tr key={inv.id} className="border-b border-slate-800/50">
                        <td className="py-3 pr-4 font-medium">{inv.plan_name}</td>
                        <td className="py-3 pr-4">
                          ${Number(inv.amount_invested || 0).toLocaleString()}
                        </td>
                        <td className="py-3 pr-4 text-emerald-400">
                          ${Number(inv.expected_roi || 0).toLocaleString()}
                        </td>
                        <td className="py-3">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeStyle}`}
                          >
                            {inv.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
