import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, FileDown, SplitSquareHorizontal } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeBalances, fmt } from '../utils/calculations';
import { evalExpr } from '../utils/mathExpr';
import PDFExportModal from '../components/PDFExportModal';
import PairwiseSettlement from '../components/PairwiseSettlement';
import ExprInput from '../components/ExprInput';
import { generateId } from '../utils/storage';

function emptyForm(members) {
  return {
    itemName: '',
    totalAmount: '',
    paidBy: members[0]?.id || '',
    splitType: 'equal',
    selectedMembers: members.map(m => m.id),
    customAmounts: Object.fromEntries(members.map(m => [m.id, ''])),
    date: '',
  };
}

export default function BasicSession() {
  const { groupId, sessionId } = useParams();
  const navigate = useNavigate();
  const { getGroup, getSession, saveExpenses } = useApp();

  const group = getGroup(groupId);
  const session = getSession(groupId, sessionId);

  const [expenses, setExpenses] = useState(() => session?.expenses || []);
  const [form, setForm] = useState(() => emptyForm(group?.members || []));
  const [showForm, setShowForm] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  if (!group || !session) return <div className="text-center py-20 text-gray-400">Session not found.</div>;

  const members = group.members;
  const memberMap = Object.fromEntries(members.map(m => [m.id, m.name]));

  const toggleMember = (memberId) => {
    setForm(f => ({
      ...f,
      selectedMembers: f.selectedMembers.includes(memberId)
        ? f.selectedMembers.filter(id => id !== memberId)
        : [...f.selectedMembers, memberId],
    }));
  };

  const totalAmt = evalExpr(form.totalAmount) || 0;
  const equalShare = form.selectedMembers.length > 0 && totalAmt > 0
    ? (totalAmt / form.selectedMembers.length).toFixed(2)
    : null;

  const buildSplits = () => {
    const selected = members.filter(m => form.selectedMembers.includes(m.id));
    if (form.splitType === 'equal') {
      const share = totalAmt / selected.length;
      return selected.map(m => ({ memberId: m.id, amount: +share.toFixed(2) }));
    }
    return selected
      .map(m => ({ memberId: m.id, amount: evalExpr(form.customAmounts[m.id] || '') || 0 }))
      .filter(s => s.amount > 0);
  };

  const canAdd = totalAmt > 0 && form.selectedMembers.length > 0;

  const addExpense = () => {
    if (!canAdd) return;
    const expense = {
      id: generateId(),
      itemName: form.itemName.trim() || '',
      totalAmount: +totalAmt.toFixed(2),
      paidBy: form.paidBy,
      splitType: form.splitType,
      splits: buildSplits(),
      date: form.date || null,
    };
    const updated = [...expenses, expense];
    setExpenses(updated);
    saveExpenses(groupId, sessionId, updated);
    setForm(emptyForm(members));
    setShowForm(false);
  };

  const removeExpense = (id) => {
    const updated = expenses.filter(e => e.id !== id);
    setExpenses(updated);
    saveExpenses(groupId, sessionId, updated);
  };

  const handleExportClick = () => {
    setShowExportModal(true);
  };

  const balances = computeBalances(members, expenses);
  const totalSpend = expenses.reduce((s, e) => s + e.totalAmount, 0);

  return (
    <div>
      <button className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 mb-4" onClick={() => navigate(`/group/${groupId}`)}>
        <ArrowLeft size={15} /> Back to {group.name}
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">{session.name}</h1>
            <span className="bg-blue-100 text-blue-700 text-xs font-semibold px-2 py-0.5 rounded-full">Basic</span>
          </div>
          <p className="text-sm text-gray-500 mt-1">
            {session.date} · {group.name}
            <span className="ml-2 text-xs text-gray-400">
              Created {new Date(session.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
            </span>
          </p>
        </div>
        <button className="btn-primary flex items-center gap-2" onClick={handleExportClick} disabled={expenses.length === 0}>
          <FileDown size={15} /> Export PDF
        </button>
      </div>

      {/* Add expense form */}
      {!showForm ? (
        <button className="btn-secondary w-full flex items-center justify-center gap-2 mb-6" onClick={() => setShowForm(true)}>
          <Plus size={16} /> Add Expense
        </button>
      ) : (
        <div className="card mb-6 border-green-200">
          <h2 className="font-semibold text-gray-800 mb-4">New Expense</h2>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label">Item Name <span className="text-gray-400 font-normal">(optional)</span></label>
                <input className="input" placeholder="e.g. Pizza" value={form.itemName} onChange={e => setForm(f => ({ ...f, itemName: e.target.value }))} />
              </div>
              <div>
                <label className="label">Date <span className="text-gray-400 font-normal">(optional)</span></label>
                <input className="input" type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="label">Amount ($)</label>
                <ExprInput
                  value={form.totalAmount}
                  onChange={v => setForm(f => ({ ...f, totalAmount: v }))}
                  placeholder="0.00 or 45+12.50"
                  className="input"
                />
              </div>
              <div>
                <label className="label">Paid By</label>
                <select className="input" value={form.paidBy} onChange={e => setForm(f => ({ ...f, paidBy: e.target.value }))}>
                  {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="label">Split With</label>
              <div className="flex flex-wrap gap-2">
                {members.map(m => (
                  <button
                    key={m.id}
                    onClick={() => toggleMember(m.id)}
                    className={`px-3 py-1 rounded-full text-sm border font-medium transition-all ${
                      form.selectedMembers.includes(m.id)
                        ? 'bg-green-600 text-white border-green-600'
                        : 'bg-white text-gray-500 border-gray-300 hover:border-green-400'
                    }`}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label">Split Type</label>
              <div className="flex gap-2 flex-wrap">
                <button
                  className={`px-3 py-1.5 rounded-lg text-sm border font-medium transition-all ${form.splitType === 'equal' ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-500 border-gray-300'}`}
                  onClick={() => setForm(f => ({ ...f, splitType: 'equal' }))}
                >
                  Equal {equalShare ? `($${equalShare} each)` : ''}
                </button>
                <button
                  className={`px-3 py-1.5 rounded-lg text-sm border font-medium transition-all ${form.splitType === 'custom' ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-500 border-gray-300'}`}
                  onClick={() => setForm(f => ({ ...f, splitType: 'custom' }))}
                >
                  Custom
                </button>
              </div>
            </div>

            {form.splitType === 'custom' && form.selectedMembers.length > 0 && (
              <div>
                <label className="label">Custom amounts</label>
                <div className="flex flex-wrap gap-2">
                  {members.filter(m => form.selectedMembers.includes(m.id)).map(m => (
                    <div key={m.id}>
                      <p className="text-xs text-gray-500 mb-0.5">{m.name}</p>
                      <ExprInput
                        value={form.customAmounts[m.id] || ''}
                        onChange={v => setForm(f => ({ ...f, customAmounts: { ...f.customAmounts, [m.id]: v } }))}
                        placeholder="0.00"
                        className="input w-28 text-sm"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button className="btn-primary" onClick={addExpense} disabled={!canAdd}>Add Expense</button>
              <button className="btn-secondary" onClick={() => { setShowForm(false); setForm(emptyForm(members)); }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Expense list */}
      <div className="space-y-2 mb-6">
        {expenses.map(e => (
          <div key={e.id} className="card flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-gray-800">{e.itemName || <span className="text-gray-400 italic text-sm">unnamed</span>}</span>
                <span className="text-xs text-gray-400 capitalize">{e.splitType} split</span>
                {e.date && <span className="text-xs text-gray-400">{e.date}</span>}
              </div>
              <div className="text-xs text-gray-500 mt-0.5">
                Paid by <span className="font-medium text-gray-700">{memberMap[e.paidBy]}</span>
                {' · '}split with {e.splits.map(s => `${memberMap[s.memberId]} (${fmt(s.amount)})`).join(', ')}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-bold text-gray-800">{fmt(e.totalAmount)}</span>
              <button onClick={() => removeExpense(e.id)} className="text-gray-300 hover:text-red-500 transition-colors">
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
        {expenses.length === 0 && (
          <div className="text-center py-10 text-gray-400 text-sm card">No expenses yet. Add one above!</div>
        )}
      </div>

      {/* Summary */}
      {expenses.length > 0 && (
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800 flex items-center gap-2">
              <SplitSquareHorizontal size={18} className="text-green-600" /> Summary
            </h2>
            <span className="text-sm text-gray-500">Total: <span className="font-bold text-gray-800">{fmt(totalSpend)}</span></span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
            {members.map(m => {
              const bal = balances[m.id] || 0;
              return (
                <div key={m.id} className={`rounded-lg p-3 border ${bal >= 0 ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                  <div className="font-semibold text-sm text-gray-800">{m.name}</div>
                  <div className={`text-sm font-bold mt-1 ${bal >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {bal >= 0 ? `Gets back ${fmt(bal)}` : `Owes ${fmt(-bal)}`}
                  </div>
                </div>
              );
            })}
          </div>
          {expenses.length > 0 && (
            <div className="border-t border-gray-100 pt-4">
              <PairwiseSettlement members={members} expenses={expenses} />
            </div>
          )}
        </div>
      )}

      {showExportModal && (
        <PDFExportModal
          group={group}
          session={{ ...session, expenses }}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </div>
  );
}
