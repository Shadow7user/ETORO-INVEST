import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../supabaseClient';

const ADMIN_EMAIL = 'morontomornica7@gmail.com';

export default function Dashboard({ session }) {
  const [investments, setInvestments] = useState([]);

  useEffect(() => {
    const fetchPortfolio = async () => {
      const { data } = await supabase
        .from('investments')
        .select('*')
        .eq('user_id', session.user.id);
      if (data) setInvestments(data);
    };
    fetchPortfolio();
  }, [session]);

  const totalInvested = investments.reduce((sum, item) => sum + Number(item.amount_invested), 0);
  const totalRoi = investments.reduce((sum, item) => sum + Number(item.expected_roi), 0);

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex justify-between items-center border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold">Investor Dashboard</h1>
            <p className="text-sm text-slate-400">{session.user.email}</p>
          </div>
          <div className="flex items-center gap-3">
            {session?.user?.email === ADMIN_EMAIL && (
              <Link to="/admin" className="px-4 py-2 border border-emerald-700 text-emerald-300 hover:bg-emerald-950 rounded-lg text-sm transition">
                Admin Panel
              </Link>
            )}
            <button onClick={() => supabase.auth.signOut()} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm cursor-pointer">
              Sign Out
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-6 bg-slate-900 rounded-xl border border-slate-800">
            <p className="text-sm text-slate-400">Total Invested</p>
            <p className="text-3xl font-bold mt-1">${totalInvested.toLocaleString()}</p>
          </div>
          <div className="p-6 bg-slate-900 rounded-xl border border-slate-800">
            <p className="text-sm text-slate-400">Expected Return</p>
            <p className="text-3xl font-bold text-emerald-400 mt-1">${totalRoi.toLocaleString()}</p>
          </div>
          <div className="p-6 bg-slate-900 rounded-xl border border-slate-800">
            <p className="text-sm text-slate-400">Active Plans</p>
            <p className="text-3xl font-bold mt-1">{investments.length}</p>
          </div>
        </div>

        <div className="bg-slate-900 rounded-xl border border-slate-800 p-6">
          <h2 className="text-lg font-semibold mb-4">Your Investment Plans</h2>
          {investments.length === 0 ? (
            <p className="text-slate-400 text-sm">No active plans yet. Contact support via live chat to fund your account.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="pb-2">Plan</th>
                  <th className="pb-2">Amount</th>
                  <th className="pb-2">Expected ROI</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {investments.map((inv) => (
                  <tr key={inv.id} className="border-b border-slate-800/50">
                    <td className="py-3 font-medium">{inv.plan_name}</td>
                    <td className="py-3">${Number(inv.amount_invested).toLocaleString()}</td>
                    <td className="py-3 text-emerald-400">${Number(inv.expected_roi).toLocaleString()}</td>
                    <td className="py-3">{inv.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
