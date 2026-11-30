import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';

const STATUSES = ['Active', 'Pending', 'Completed'];

export default function AdminPage({ session }) {
  const [profiles, setProfiles] = useState([]);
  const [investments, setInvestments] = useState([]);
  const [investorId, setInvestorId] = useState('');
  const [planName, setPlanName] = useState('');
  const [amountInvested, setAmountInvested] = useState('');
  const [expectedRoi, setExpectedRoi] = useState('');
  const [status, setStatus] = useState('Active');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refreshInvestments = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from('investments')
      .select('*')
      .order('created_at', { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
      return false;
    }

    setInvestments(data ?? []);
    return true;
  }, []);

  useEffect(() => {
    let active = true;

    const loadAdminData = async () => {
      const [profileResult, investmentResult] = await Promise.all([
        supabase.from('profiles').select('id, email').order('email'),
        supabase.from('investments').select('*').order('created_at', { ascending: false }),
      ]);

      if (!active) return;

      if (profileResult.error) setError(`Could not load investor profiles: ${profileResult.error.message}`);
      else {
        setProfiles(profileResult.data ?? []);
        setInvestorId(profileResult.data?.[0]?.id ?? '');
      }

      if (investmentResult.error) {
        setError((current) => current
          ? `${current} Could not load investments: ${investmentResult.error.message}`
          : `Could not load investments: ${investmentResult.error.message}`);
      } else {
        setInvestments(investmentResult.data ?? []);
      }
      setLoading(false);
    };

    loadAdminData();
    return () => {
      active = false;
    };
  }, []);

  const handleCreateInvestment = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);

    const { error: insertError } = await supabase.from('investments').insert({
      user_id: investorId,
      plan_name: planName.trim(),
      amount_invested: Number(amountInvested),
      expected_roi: Number(expectedRoi),
      status,
    });

    if (insertError) {
      setError(`Could not assign investment: ${insertError.message}`);
      setSaving(false);
      return;
    }

    setPlanName('');
    setAmountInvested('');
    setExpectedRoi('');
    const refreshed = await refreshInvestments();
    if (refreshed) setNotice('Investment assigned.');
    setSaving(false);
  };

  const handleStatusChange = async (investmentId, nextStatus) => {
    setError('');
    setNotice('');
    const { error: updateError } = await supabase
      .from('investments')
      .update({ status: nextStatus })
      .eq('id', investmentId);

    if (updateError) {
      setError(`Could not update investment status: ${updateError.message}`);
      return;
    }

    setInvestments((current) => current.map((investment) => (
      investment.id === investmentId ? { ...investment, status: nextStatus } : investment
    )));
    setNotice('Investment status updated.');
  };

  const handleDelete = async (investmentId) => {
    if (!window.confirm('Delete this investment? This action cannot be undone.')) return;

    setError('');
    setNotice('');
    const { error: deleteError } = await supabase
      .from('investments')
      .delete()
      .eq('id', investmentId);

    if (deleteError) {
      setError(`Could not delete investment: ${deleteError.message}`);
      return;
    }

    setInvestments((current) => current.filter((investment) => investment.id !== investmentId));
    setNotice('Investment deleted.');
  };

  const handleSignOut = async () => {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(`Could not sign out: ${signOutError.message}`);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold">Admin Control Panel</h1>
            <p className="text-sm text-slate-400">{session.user.email}</p>
          </div>
          <div className="flex gap-3">
            <Link to="/dashboard" className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm transition">
              Back to Dashboard
            </Link>
            <button onClick={handleSignOut} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm cursor-pointer">
              Sign Out
            </button>
          </div>
        </header>

        {error && <p role="alert" className="rounded-lg border border-red-900 bg-red-950/50 p-3 text-sm text-red-300">{error}</p>}
        {notice && <p role="status" className="rounded-lg border border-emerald-900 bg-emerald-950/50 p-3 text-sm text-emerald-300">{notice}</p>}

        <section className="bg-slate-900 rounded-xl border border-slate-800 p-6">
          <h2 className="text-lg font-semibold mb-5">Credit / Assign Investment Plan</h2>
          <form onSubmit={handleCreateInvestment} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            <label className="text-sm text-slate-300">
              Investor
              <select
                value={investorId}
                onChange={(event) => setInvestorId(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white"
                required
                disabled={loading || profiles.length === 0}
              >
                {profiles.map((profile) => (
                  <option key={profile.id} value={profile.id}>{profile.email || profile.id}</option>
                ))}
              </select>
            </label>
            <label className="text-sm text-slate-300">
              Plan Name
              <input
                value={planName}
                onChange={(event) => setPlanName(event.target.value)}
                placeholder="Starter, Pro, Institutional Crypto Alpha"
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white"
                required
              />
            </label>
            <label className="text-sm text-slate-300">
              Amount Invested
              <input
                type="number"
                min="0"
                step="any"
                value={amountInvested}
                onChange={(event) => setAmountInvested(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white"
                required
              />
            </label>
            <label className="text-sm text-slate-300">
              Expected ROI
              <input
                type="number"
                min="0"
                step="any"
                value={expectedRoi}
                onChange={(event) => setExpectedRoi(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white"
                required
              />
            </label>
            <label className="text-sm text-slate-300">
              Status
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white"
              >
                {STATUSES.map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={saving || loading || profiles.length === 0}
                className="w-full rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? 'Assigning...' : 'Assign Investment'}
              </button>
            </div>
          </form>
        </section>

        <section className="bg-slate-900 rounded-xl border border-slate-800 p-6">
          <h2 className="text-lg font-semibold mb-4">All Investments</h2>
          {loading ? (
            <p className="text-sm text-slate-400">Loading investments...</p>
          ) : investments.length === 0 ? (
            <p className="text-sm text-slate-400">No investments found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="pb-3 pr-4">Investor Email</th>
                    <th className="pb-3 pr-4">Plan Name</th>
                    <th className="pb-3 pr-4">Amount Invested</th>
                    <th className="pb-3 pr-4">Expected ROI</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {investments.map((investment) => {
                    const investor = profiles.find((profile) => profile.id === investment.user_id);
                    return (
                      <tr key={investment.id} className="border-b border-slate-800/50">
                        <td className="py-3 pr-4 text-slate-300">{investor?.email || investment.user_id || 'Unknown'}</td>
                        <td className="py-3 pr-4 font-medium">{investment.plan_name}</td>
                        <td className="py-3 pr-4">${Number(investment.amount_invested).toLocaleString()}</td>
                        <td className="py-3 pr-4 text-emerald-400">${Number(investment.expected_roi).toLocaleString()}</td>
                        <td className="py-3 pr-4">
                          <select
                            aria-label={`Status for ${investment.plan_name}`}
                            value={investment.status}
                            onChange={(event) => handleStatusChange(investment.id, event.target.value)}
                            className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-white"
                          >
                            {STATUSES.map((option) => <option key={option} value={option}>{option}</option>)}
                          </select>
                        </td>
                        <td className="py-3">
                          <button
                            onClick={() => handleDelete(investment.id)}
                            className="rounded-md px-3 py-1 text-red-300 hover:bg-red-950 transition"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
