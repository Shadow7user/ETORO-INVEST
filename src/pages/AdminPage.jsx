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
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refreshInvestments = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from('investments')
      .select('*')
      .order('created_at', { ascending: false });

    if (fetchError) {
      setError(`Could not refresh catalogue plans: ${fetchError.message}`);
      return false;
    }

    setInvestments(data ?? []);
    return true;
  }, []);

  useEffect(() => {
    let active = true;

    const loadAdminData = async () => {
      setLoading(true);
      setError('');

      const [profileResult, investmentResult] = await Promise.all([
        supabase.from('profiles').select('id, email').order('email'),
        supabase.from('investments').select('*').order('created_at', { ascending: false }),
      ]);

      if (!active) return;

      const loadErrors = [];

      if (profileResult.error) {
        loadErrors.push(`Could not load user profiles: ${profileResult.error.message}`);
      } else {
        const loadedProfiles = profileResult.data ?? [];
        setProfiles(loadedProfiles);
        setInvestorId((current) => current || loadedProfiles[0]?.id || '');
      }

      if (investmentResult.error) {
        loadErrors.push(`Could not load catalogue plans: ${investmentResult.error.message}`);
      } else {
        setInvestments(investmentResult.data ?? []);
      }

      if (loadErrors.length > 0) {
        setError(loadErrors.join(' '));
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

    const trimmedPlan = planName.trim();
    const parsedAmount = Number(amountInvested);
    const parsedRoi = Number(expectedRoi);

    if (!investorId) {
      setError('Select an account profile before assigning a catalogue plan.');
      return;
    }
    if (!trimmedPlan) {
      setError('Enter a catalogue plan name.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setError('Allocation amount must be a valid non-negative number.');
      return;
    }
    if (!Number.isFinite(parsedRoi) || parsedRoi < 0) {
      setError('Projected return must be a valid non-negative number.');
      return;
    }

    setSaving(true);

    try {
      const { data: inserted, error: insertError } = await supabase
        .from('investments')
        .insert({
          user_id: investorId,
          plan_name: trimmedPlan,
          amount_invested: parsedAmount,
          expected_roi: parsedRoi,
          status,
        })
        .select('id')
        .maybeSingle();

      if (insertError) {
        setError(`Could not assign catalogue plan: ${insertError.message}`);
        return;
      }

      if (!inserted) {
        setError('Could not assign catalogue plan: permission denied by row-level security.');
        return;
      }

      const assignedProfile = profiles.find((profile) => profile.id === investorId);
      const targetLabel = assignedProfile?.email || investorId;

      setPlanName('');
      setAmountInvested('');
      setExpectedRoi('');

      const refreshed = await refreshInvestments();
      if (refreshed) {
        setNotice(`Assigned "${trimmedPlan}" to ${targetLabel}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error while assigning catalogue plan.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (investment, nextStatus) => {
    setError('');
    setNotice('');
    setBusyId(investment.id);

    try {
      const { data: updated, error: updateError } = await supabase
        .from('investments')
        .update({ status: nextStatus })
        .eq('id', investment.id)
        .select('id, status')
        .maybeSingle();

      if (updateError) {
        setError(`Could not update "${investment.plan_name}": ${updateError.message}`);
        return;
      }

      if (!updated) {
        setError(`Could not update "${investment.plan_name}": permission denied or plan no longer exists.`);
        return;
      }

      setInvestments((current) =>
        current.map((item) =>
          item.id === investment.id ? { ...item, status: updated.status } : item
        )
      );
      setNotice(`Updated "${investment.plan_name}" status to ${updated.status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error while updating catalogue plan.');
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (investment) => {
    if (!window.confirm(`Delete catalogue plan "${investment.plan_name}"? This action cannot be undone.`)) {
      return;
    }

    setError('');
    setNotice('');
    setBusyId(investment.id);

    try {
      const { data: deleted, error: deleteError } = await supabase
        .from('investments')
        .delete()
        .eq('id', investment.id)
        .select('id')
        .maybeSingle();

      if (deleteError) {
        setError(`Could not delete "${investment.plan_name}": ${deleteError.message}`);
        return;
      }

      if (!deleted) {
        setError(`Could not delete "${investment.plan_name}": permission denied or plan no longer exists.`);
        return;
      }

      setInvestments((current) => current.filter((item) => item.id !== investment.id));
      setNotice(`Deleted catalogue plan "${investment.plan_name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected error while deleting catalogue plan.');
    } finally {
      setBusyId('');
    }
  };

  const handleSignOut = async () => {
    setError('');
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(`Could not sign out: ${signOutError.message}`);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-wrap justify-between items-center gap-4 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold">Catalogue &amp; Portfolio Admin</h1>
            <p className="text-sm text-slate-400">{session.user.email}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/"
              className="px-4 py-2 bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded-lg text-sm transition"
            >
              Product Catalogue
            </Link>
            <Link
              to="/dashboard"
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm transition"
            >
              Back to Dashboard
            </Link>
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
        {notice && (
          <p role="status" className="rounded-lg border border-emerald-900 bg-emerald-950/50 p-3 text-sm text-emerald-300">
            {notice}
          </p>
        )}

        <section className="bg-slate-900 rounded-xl border border-slate-800 p-6">
          <h2 className="text-lg font-semibold mb-5">Assign Catalogue Plan</h2>
          <form onSubmit={handleCreateInvestment} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            <label className="text-sm text-slate-300">
              Client Account
              <select
                value={investorId}
                onChange={(event) => setInvestorId(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white"
                required
                disabled={loading || profiles.length === 0}
              >
                {profiles.length === 0 ? (
                  <option value="">No registered profiles found</option>
                ) : (
                  profiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.email || profile.id}
                    </option>
                  ))
                )}
              </select>
            </label>
            <label className="text-sm text-slate-300">
              Catalogue Plan Name
              <input
                value={planName}
                onChange={(event) => setPlanName(event.target.value)}
                placeholder="Starter Plan, Advance Plan, Diamond Plan, Premium Plan"
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 p-3 text-white"
                required
              />
            </label>
            <label className="text-sm text-slate-300">
              Allocation (USD)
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
              Projected Return (USD)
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
                {STATUSES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={saving || loading || profiles.length === 0}
                className="w-full rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Assigning Plan...' : 'Assign Catalogue Plan'}
              </button>
            </div>
          </form>
        </section>

        <section className="bg-slate-900 rounded-xl border border-slate-800 p-6">
          <h2 className="text-lg font-semibold mb-4">Assigned Catalogue Plans</h2>
          {loading ? (
            <p className="text-sm text-slate-400">Loading assigned catalogue plans...</p>
          ) : investments.length === 0 ? (
            <p className="text-sm text-slate-400">No catalogue plans assigned yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="pb-3 pr-4">Account Email</th>
                    <th className="pb-3 pr-4">Catalogue Plan</th>
                    <th className="pb-3 pr-4">Allocation</th>
                    <th className="pb-3 pr-4">Projected Return</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {investments.map((investment) => {
                    const investor = profiles.find((profile) => profile.id === investment.user_id);
                    const isBusy = busyId === investment.id;
                    return (
                      <tr key={investment.id} className="border-b border-slate-800/50">
                        <td className="py-3 pr-4 text-slate-300">
                          {investor?.email || investment.user_id || 'Unknown'}
                        </td>
                        <td className="py-3 pr-4 font-medium">{investment.plan_name}</td>
                        <td className="py-3 pr-4">
                          ${Number(investment.amount_invested || 0).toLocaleString()}
                        </td>
                        <td className="py-3 pr-4 text-emerald-400">
                          ${Number(investment.expected_roi || 0).toLocaleString()}
                        </td>
                        <td className="py-3 pr-4">
                          <select
                            aria-label={`Status for ${investment.plan_name}`}
                            value={investment.status}
                            disabled={isBusy}
                            onChange={(event) => handleStatusChange(investment, event.target.value)}
                            className="rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-white disabled:opacity-50"
                          >
                            {STATUSES.map((option) => (
                              <option key={option} value={option}>
                                {option}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(investment)}
                            className="rounded-md px-3 py-1 text-red-300 hover:bg-red-950 disabled:opacity-50 cursor-pointer transition"
                          >
                            {isBusy ? 'Working...' : 'Delete'}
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
