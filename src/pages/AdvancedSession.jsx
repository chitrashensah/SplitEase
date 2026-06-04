import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, FileDown, Save, SplitSquareHorizontal, Copy, Check, Pencil } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeBalances, fmt } from '../utils/calculations';
import { evalExpr } from '../utils/mathExpr';
import PDFExportModal from '../components/PDFExportModal';
import PairwiseSettlement from '../components/PairwiseSettlement';
import ExprInput from '../components/ExprInput';
import { generateId } from '../utils/storage';

function emptyExpense(members) {
  return {
    id: generateId(),
    itemName: '',
    totalAmount: '',
    paidBy: members[0]?.id || '',
    splitType: 'equal',
    selectedMembers: members.map(m => m.id),
    customAmounts: Object.fromEntries(members.map(m => [m.id, ''])),
    personalAmounts: Object.fromEntries(members.map(m => [m.id, ''])),
    sharedSplitType: 'equal',
    sharedCustomAmounts: Object.fromEntries(members.map(m => [m.id, ''])),
    date: '',
  };
}

function buildSplits(exp, members) {
  const total = evalExpr(exp.totalAmount) || 0;

  if (exp.splitType === 'personal_shared') {
    const totalPersonal = members.reduce(
      (s, m) => s + (evalExpr(exp.personalAmounts?.[m.id] || '') || 0), 0
    );
    const sharedPool = Math.max(0, total - totalPersonal);
    const selected = members.filter(m => exp.selectedMembers.includes(m.id));

    return members
      .map(m => {
        const personal = evalExpr(exp.personalAmounts?.[m.id] || '') || 0;
        let shared = 0;
        if (exp.selectedMembers.includes(m.id) && sharedPool > 0.005) {
          if (exp.sharedSplitType === 'equal') {
            shared = selected.length > 0 ? sharedPool / selected.length : 0;
          } else {
            shared = evalExpr(exp.sharedCustomAmounts?.[m.id] || '') || 0;
          }
        }
        const amount = personal + shared;
        return {
          memberId: m.id,
          amount: +amount.toFixed(2),
          personal: +personal.toFixed(2),
          shared: +shared.toFixed(2),
        };
      })
      .filter(s => s.amount > 0.005);
  }

  const selected = members.filter(m => exp.selectedMembers.includes(m.id));
  if (selected.length === 0) return [];

  if (exp.splitType === 'equal') {
    const share = total / selected.length;
    return selected.map(m => ({ memberId: m.id, amount: +share.toFixed(2) }));
  }

  // custom
  return selected
    .map(m => ({ memberId: m.id, amount: evalExpr(exp.customAmounts?.[m.id] || '') || 0 }))
    .filter(s => s.amount > 0.005);
}

function rowFromExpense(e, members) {
  const base = {
    id: e.id,
    itemName: e.itemName || '',
    totalAmount: String(e.totalAmount),
    paidBy: e.paidBy,
    splitType: e.splitType || 'equal',
    date: e.date || '',
    personalAmounts: Object.fromEntries(members.map(m => [m.id, ''])),
    sharedSplitType: e.sharedSplitType || 'equal',
    sharedCustomAmounts: Object.fromEntries(members.map(m => [m.id, ''])),
    customAmounts: Object.fromEntries(members.map(m => [m.id, ''])),
    selectedMembers: [],
  };

  if (e.splitType === 'personal_shared') {
    base.selectedMembers = e.splits.filter(s => (s.shared || 0) > 0.005).map(s => s.memberId);
    base.personalAmounts = Object.fromEntries(
      members.map(m => {
        const s = e.splits.find(sp => sp.memberId === m.id);
        return [m.id, s?.personal > 0.005 ? String(s.personal) : ''];
      })
    );
    base.sharedCustomAmounts = Object.fromEntries(
      members.map(m => {
        const s = e.splits.find(sp => sp.memberId === m.id);
        return [m.id, s?.shared > 0.005 ? String(s.shared) : ''];
      })
    );
  } else {
    base.selectedMembers = e.splits.map(s => s.memberId);
    base.customAmounts = Object.fromEntries(
      members.map(m => {
        const s = e.splits.find(sp => sp.memberId === m.id);
        return [m.id, s ? String(s.amount) : ''];
      })
    );
  }

  return base;
}

export default function AdvancedSession() {
  const { groupId, sessionId } = useParams();
  const navigate = useNavigate();
  const { getGroup, getSession, saveExpenses } = useApp();

  const group = getGroup(groupId);
  const session = getSession(groupId, sessionId);

  const [rows, setRows] = useState(() => {
    if (!group || !session) return [];
    if (session.expenses.length > 0) return session.expenses.map(e => rowFromExpense(e, group.members));
    return [emptyExpense(group.members)];
  });

  const [saved, setSaved] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [committedRows, setCommittedRows] = useState(() => {
    if (!group || !session) return new Set();
    return new Set(session.expenses.map(e => e.id));
  });

  if (!group || !session) return <div className="text-center py-20 text-gray-400">Session not found.</div>;

  const members = group.members;
  const memberMap = Object.fromEntries(members.map(m => [m.id, m.name]));

  const mutateRow = (id, updater) => {
    setRows(prev => prev.map(r => r.id === id ? updater(r) : r));
    setSaved(false);
  };

  const updateRow = (id, field, value) => mutateRow(id, r => ({ ...r, [field]: value }));
  const toggleMember = (rowId, memberId) => mutateRow(rowId, r => ({
    ...r,
    selectedMembers: r.selectedMembers.includes(memberId)
      ? r.selectedMembers.filter(id => id !== memberId)
      : [...r.selectedMembers, memberId],
  }));
  const updateCustomAmount = (rowId, memberId, value) => mutateRow(rowId, r => ({
    ...r, customAmounts: { ...r.customAmounts, [memberId]: value },
  }));
  const updatePersonalAmount = (rowId, memberId, value) => mutateRow(rowId, r => ({
    ...r, personalAmounts: { ...r.personalAmounts, [memberId]: value },
  }));
  const updateSharedCustomAmount = (rowId, memberId, value) => mutateRow(rowId, r => ({
    ...r, sharedCustomAmounts: { ...r.sharedCustomAmounts, [memberId]: value },
  }));

  const addRowAfter = (sourceId, blank = false) => {
    setRows(prev => {
      const idx = prev.findIndex(r => r.id === sourceId);
      const source = prev[idx];
      const newRow = blank
        ? emptyExpense(members)
        : {
            ...emptyExpense(members),
            paidBy: source.paidBy,
            splitType: source.splitType,
            selectedMembers: [...source.selectedMembers],
            itemName: source.itemName,
            customAmounts: { ...source.customAmounts },
            personalAmounts: { ...source.personalAmounts },
            sharedSplitType: source.sharedSplitType,
            sharedCustomAmounts: { ...source.sharedCustomAmounts },
          };
      const updated = [...prev];
      updated.splice(idx + 1, 0, newRow);
      return updated;
    });
    setSaved(false);
  };

  const removeRow = (id) => {
    setRows(prev => prev.filter(r => r.id !== id));
    setCommittedRows(prev => { const next = new Set(prev); next.delete(id); return next; });
    setSaved(false);
  };

  const commitRow = (id) => {
    setCommittedRows(prev => new Set([...prev, id]));
    saveExpenses(groupId, sessionId, builtExpenses);
    setSaved(true);
  };

  const editRow = (id) => {
    setCommittedRows(prev => { const next = new Set(prev); next.delete(id); return next; });
    setSaved(false);
  };

  const builtExpenses = rows
    .filter(r => (evalExpr(r.totalAmount) || 0) > 0)
    .map(r => ({
      id: r.id,
      itemName: r.itemName.trim() || '',
      totalAmount: +(evalExpr(r.totalAmount) || 0).toFixed(2),
      paidBy: r.paidBy,
      splitType: r.splitType,
      ...(r.splitType === 'personal_shared' && { sharedSplitType: r.sharedSplitType }),
      splits: buildSplits(r, members),
      date: r.date || null,
    }));

  const handleSave = () => {
    saveExpenses(groupId, sessionId, builtExpenses);
    setSaved(true);
  };

  const handleExportClick = () => {
    saveExpenses(groupId, sessionId, builtExpenses);
    setShowExportModal(true);
  };

  const balances = computeBalances(members, builtExpenses);
  const totalSpend = builtExpenses.reduce((s, e) => s + e.totalAmount, 0);

  return (
    <div>
      <button className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 mb-4" onClick={() => navigate(`/group/${groupId}`)}>
        <ArrowLeft size={15} /> Back to {group.name}
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">{session.name}</h1>
            <span className="bg-purple-100 text-purple-700 text-xs font-semibold px-2 py-0.5 rounded-full">Advanced</span>
          </div>
          <p className="text-sm text-gray-500 mt-1">
            {session.date} · {group.name}
            <span className="ml-2 text-xs text-gray-400">
              Created {new Date(session.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
            </span>
          </p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {members.map(m => (
              <span key={m.id} className="bg-green-50 text-green-700 border border-green-200 px-2 py-0.5 rounded-full text-xs">{m.name}</span>
            ))}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className={`btn-secondary flex items-center gap-2 ${saved ? 'text-green-600 border-green-400' : ''}`} onClick={handleSave}>
            <Save size={15} /> {saved ? 'Saved!' : 'Save'}
          </button>
          <button className="btn-primary flex items-center gap-2" onClick={handleExportClick} disabled={builtExpenses.length === 0}>
            <FileDown size={15} /> Export PDF
          </button>
        </div>
      </div>

      <div className="space-y-3 mb-4">
        {rows.map((row, idx) => (
          <ExpenseRow
            key={row.id}
            row={row}
            index={idx}
            members={members}
            memberMap={memberMap}
            onUpdate={updateRow}
            onToggleMember={toggleMember}
            onCustomAmount={updateCustomAmount}
            onPersonalAmount={updatePersonalAmount}
            onSharedCustomAmount={updateSharedCustomAmount}
            onRemove={() => removeRow(row.id)}
            onDuplicate={() => addRowAfter(row.id, false)}
            onCommit={() => commitRow(row.id)}
            onEdit={() => editRow(row.id)}
            committed={committedRows.has(row.id)}
            canRemove={rows.length > 1}
          />
        ))}
      </div>

      <button
        className="btn-secondary flex items-center gap-2 w-full justify-center"
        onClick={() => addRowAfter(rows[rows.length - 1].id, true)}
      >
        <Plus size={16} /> Add New Item
      </button>

      {builtExpenses.length > 0 && (
        <div className="mt-8 card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800 flex items-center gap-2">
              <SplitSquareHorizontal size={18} className="text-green-600" /> Summary
            </h2>
            <span className="text-sm text-gray-500">Total: <span className="font-bold text-gray-800">{fmt(totalSpend)}</span></span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
            {members.map(m => {
              const paid = builtExpenses.filter(e => e.paidBy === m.id).reduce((s, e) => s + e.totalAmount, 0);
              const share = builtExpenses.reduce((s, e) => s + (e.splits.find(sp => sp.memberId === m.id)?.amount || 0), 0);
              const bal = balances[m.id] || 0;
              return (
                <div key={m.id} className={`rounded-lg p-3 border ${bal >= 0 ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                  <div className="font-semibold text-sm text-gray-800">{m.name}</div>
                  <div className="text-xs text-gray-500 mt-1">Paid: {fmt(paid)}</div>
                  <div className="text-xs text-gray-500">Share: {fmt(share)}</div>
                  <div className={`text-sm font-bold mt-1 ${bal >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {bal >= 0 ? `Gets back ${fmt(bal)}` : `Owes ${fmt(-bal)}`}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-gray-100 pt-4">
            <PairwiseSettlement members={members} expenses={builtExpenses} />
          </div>
        </div>
      )}

      {showExportModal && (
        <PDFExportModal
          group={group}
          session={{ ...session, expenses: builtExpenses }}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </div>
  );
}

// ─── Expense Row ────────────────────────────────────────────────────────────

function ExpenseRow({ row, index, members, memberMap, onUpdate, onToggleMember, onCustomAmount, onPersonalAmount, onSharedCustomAmount, onRemove, onDuplicate, onCommit, onEdit, committed, canRemove }) {
  const total = evalExpr(row.totalAmount) || 0;

  // Personal + Shared calculations
  const totalPersonal = members.reduce(
    (s, m) => s + (evalExpr(row.personalAmounts?.[m.id] || '') || 0), 0
  );
  const sharedPool = Math.max(0, total - totalPersonal);
  const overBudget = total > 0 && totalPersonal > total + 0.01;
  const selectedForShared = members.filter(m => row.selectedMembers.includes(m.id));
  const sharedShareEach = row.sharedSplitType === 'equal' && selectedForShared.length > 0
    ? sharedPool / selectedForShared.length : null;

  // Final per-person totals preview (personal_shared mode)
  const finalTotals = row.splitType === 'personal_shared'
    ? members.map(m => {
        const personal = evalExpr(row.personalAmounts?.[m.id] || '') || 0;
        let shared = 0;
        if (row.selectedMembers.includes(m.id) && sharedPool > 0.005) {
          shared = row.sharedSplitType === 'equal'
            ? (selectedForShared.length > 0 ? sharedPool / selectedForShared.length : 0)
            : (evalExpr(row.sharedCustomAmounts?.[m.id] || '') || 0);
        }
        return { memberId: m.id, amount: personal + shared, personal, shared };
      }).filter(f => f.amount > 0.005)
    : [];

  // Equal split display label
  const equalShare = row.splitType === 'equal' && row.selectedMembers.length > 0 && total > 0
    ? (total / row.selectedMembers.length).toFixed(2) : null;

  // Custom total validation
  const customTotal = row.splitType === 'custom'
    ? row.selectedMembers.reduce((s, id) => s + (evalExpr(row.customAmounts[id] || '') || 0), 0) : null;
  const customDiff = customTotal !== null ? Math.abs(customTotal - total) : 0;

  // Shared custom total validation
  const sharedCustomTotal = row.splitType === 'personal_shared' && row.sharedSplitType === 'custom'
    ? row.selectedMembers.reduce((s, id) => s + (evalExpr(row.sharedCustomAmounts[id] || '') || 0), 0) : null;
  const sharedCustomDiff = sharedCustomTotal !== null ? Math.abs(sharedCustomTotal - sharedPool) : 0;

  // ── Committed / collapsed view ──────────────────────────────────────────────
  if (committed) {
    const splits = buildSplits(row, members);
    const splitLabel = row.splitType === 'personal_shared'
      ? `P+S (${row.sharedSplitType === 'equal' ? 'equal' : 'custom'})`
      : row.splitType === 'equal' ? 'Equal' : 'Custom';
    const splitsDisplay = splits.map(s => {
      if (row.splitType === 'personal_shared') {
        const parts = [];
        if ((s.personal || 0) > 0.005) parts.push(`P:$${s.personal.toFixed(2)}`);
        if ((s.shared || 0) > 0.005) parts.push(`S:$${s.shared.toFixed(2)}`);
        return `${memberMap[s.memberId]} $${s.amount.toFixed(2)}${parts.length ? ` (${parts.join('+')})` : ''}`;
      }
      return `${memberMap[s.memberId]} ($${s.amount.toFixed(2)})`;
    }).join(', ');

    return (
      <div className="card border border-gray-200 px-4 py-3 flex items-start gap-3">
        <div className="flex-1 min-w-0 text-sm leading-relaxed">
          <span className="font-semibold text-gray-800">{row.itemName || <span className="italic text-gray-400">Unnamed</span>}</span>
          <span className="text-gray-400 mx-1.5">—</span>
          <span className="font-bold text-gray-900">${total.toFixed(2)}</span>
          {row.date && <span className="text-xs text-gray-400 ml-2">{row.date}</span>}
          <span className="text-gray-300 mx-1.5">·</span>
          <span className="text-gray-500">Paid by <span className="font-medium text-gray-700">{memberMap[row.paidBy]}</span></span>
          <span className="text-gray-300 mx-1.5">·</span>
          <span className="text-gray-600">{splitsDisplay}</span>
          <span className="text-gray-300 mx-1.5">·</span>
          <span className="text-xs text-gray-400">{splitLabel}</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onEdit}
            className="flex items-center gap-1 px-2 py-1 text-xs text-blue-600 border border-blue-200 rounded-md hover:bg-blue-50 transition-colors"
          >
            <Pencil size={12} /> Edit
          </button>
          {canRemove && (
            <button onClick={onRemove} className="text-gray-300 hover:text-red-500 transition-colors p-1 ml-0.5">
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="card border border-gray-200 p-4">
      {/* Row header */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Item #{index + 1}</span>
        <div className="flex items-center gap-1">
          <button
            onClick={onDuplicate}
            className="flex items-center gap-1 px-2 py-1 text-xs text-green-600 border border-green-200 rounded-md hover:bg-green-50 transition-colors"
            title="Duplicate — copies payer, split settings & item name"
          >
            <Copy size={12} /> Copy
          </button>
          <button
            onClick={onCommit}
            className="flex items-center gap-1 px-2 py-1 text-xs text-white bg-green-600 border border-green-600 rounded-md hover:bg-green-700 transition-colors"
            title="Collapse this row"
          >
            <Check size={12} /> Done
          </button>
          {canRemove && (
            <button onClick={onRemove} className="ml-1 text-gray-300 hover:text-red-500 transition-colors p-1">
              <Trash2 size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Top fields: name, amount, payer, date */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
        <div className="sm:col-span-1">
          <label className="label">Item Name <span className="text-gray-400 font-normal">(optional)</span></label>
          <input
            className="input"
            placeholder="e.g. Pizza"
            value={row.itemName}
            onChange={e => onUpdate(row.id, 'itemName', e.target.value)}
          />
        </div>
        <div>
          <label className="label">Amount ($)</label>
          <ExprInput
            value={row.totalAmount}
            onChange={v => onUpdate(row.id, 'totalAmount', v)}
            placeholder="0.00 or 45+32"
            className="input"
          />
        </div>
        <div>
          <label className="label">Paid By</label>
          <select className="input" value={row.paidBy} onChange={e => onUpdate(row.id, 'paidBy', e.target.value)}>
            {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Date <span className="text-gray-400 font-normal">(optional)</span></label>
          <input className="input" type="date" value={row.date} onChange={e => onUpdate(row.id, 'date', e.target.value)} />
        </div>
      </div>

      {/* Split type selector */}
      <div className="mb-3">
        <label className="label">Split Type</label>
        <div className="flex gap-2 flex-wrap">
          {[
            { key: 'equal', label: `Equal${equalShare ? ` ($${equalShare})` : ''}` },
            { key: 'custom', label: 'Custom' },
            { key: 'personal_shared', label: 'Personal + Shared' },
          ].map(({ key, label }) => (
            <button
              key={key}
              className={`px-3 py-1.5 rounded-lg text-sm border font-medium transition-all ${row.splitType === key ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-500 border-gray-300 hover:border-green-400'}`}
              onClick={() => onUpdate(row.id, 'splitType', key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ── EQUAL: split with member toggle ── */}
      {row.splitType === 'equal' && (
        <div className="mb-1">
          <label className="label">Split With</label>
          <div className="flex flex-wrap gap-2">
            {members.map(m => {
              const sel = row.selectedMembers.includes(m.id);
              return (
                <button key={m.id} onClick={() => onToggleMember(row.id, m.id)}
                  className={`px-3 py-1 rounded-full text-sm border font-medium transition-all ${sel ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-500 border-gray-300 hover:border-green-400'}`}>
                  {m.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── CUSTOM: per-person amount ── */}
      {row.splitType === 'custom' && (
        <div>
          <label className="label">Split With &amp; Amounts</label>
          <div className="flex flex-wrap gap-2 mb-2">
            {members.map(m => {
              const sel = row.selectedMembers.includes(m.id);
              return (
                <button key={m.id} onClick={() => onToggleMember(row.id, m.id)}
                  className={`px-3 py-1 rounded-full text-sm border font-medium transition-all ${sel ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-500 border-gray-300 hover:border-green-400'}`}>
                  {m.name}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            {members.filter(m => row.selectedMembers.includes(m.id)).map(m => (
              <div key={m.id}>
                <p className="text-xs text-gray-500 mb-0.5">{m.name}</p>
                <ExprInput
                  value={row.customAmounts[m.id] || ''}
                  onChange={v => onCustomAmount(row.id, m.id, v)}
                  placeholder="0.00"
                  className="input w-28 text-sm"
                />
              </div>
            ))}
          </div>
          {total > 0 && customTotal !== null && (
            <p className={`text-xs mt-1.5 ${customDiff > 0.01 ? 'text-orange-600' : 'text-green-600'}`}>
              {customDiff > 0.01
                ? `Sum ${fmt(customTotal)} differs from total ${fmt(total)} by ${fmt(customDiff)}`
                : 'Amounts match ✓'}
            </p>
          )}
        </div>
      )}

      {/* ── PERSONAL + SHARED ── */}
      {row.splitType === 'personal_shared' && (
        <div className="space-y-4">
          {/* Personal amounts */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="label mb-0">
                Personal Amounts
                <span className="text-gray-400 font-normal ml-1">(exclusive — use expressions like 20.22+10.22)</span>
              </label>
              <span className="text-xs shrink-0 ml-2">
                <span className="text-gray-500">Personal: {fmt(totalPersonal)}</span>
                <span className="mx-1 text-gray-300">·</span>
                <span className={overBudget ? 'text-red-600 font-medium' : 'text-green-600 font-medium'}>
                  Pool: {fmt(Math.max(0, sharedPool))}
                </span>
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {members.map(m => (
                <div key={m.id}>
                  <p className="text-xs text-gray-500 mb-0.5">{m.name}</p>
                  <ExprInput
                    value={row.personalAmounts[m.id] || ''}
                    onChange={v => onPersonalAmount(row.id, m.id, v)}
                    placeholder="0 or 5+12.50"
                    className="input text-sm"
                  />
                </div>
              ))}
            </div>
            {overBudget && (
              <p className="text-xs text-red-500 mt-1">Personal amounts exceed total!</p>
            )}
          </div>

          {/* Shared pool split */}
          {sharedPool > 0.005 && (
            <div className="bg-gray-50 rounded-lg p-3 space-y-3">
              <p className="text-xs font-semibold text-gray-600">
                Shared Pool: {fmt(sharedPool)} — split among:
              </p>

              {/* Who splits the shared pool */}
              <div className="flex flex-wrap gap-2">
                {members.map(m => {
                  const sel = row.selectedMembers.includes(m.id);
                  return (
                    <button key={m.id} onClick={() => onToggleMember(row.id, m.id)}
                      className={`px-3 py-1 rounded-full text-sm border font-medium transition-all ${sel ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-500 border-gray-300 hover:border-green-400'}`}>
                      {m.name}
                    </button>
                  );
                })}
              </div>

              {/* Equal or custom for shared pool */}
              <div className="flex gap-2 flex-wrap">
                <button
                  className={`px-3 py-1.5 rounded-lg text-sm border font-medium transition-all ${row.sharedSplitType === 'equal' ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-500 border-gray-300 hover:border-green-400'}`}
                  onClick={() => onUpdate(row.id, 'sharedSplitType', 'equal')}
                >
                  Equal {sharedShareEach !== null ? `($${sharedShareEach.toFixed(2)} each)` : ''}
                </button>
                <button
                  className={`px-3 py-1.5 rounded-lg text-sm border font-medium transition-all ${row.sharedSplitType === 'custom' ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-500 border-gray-300 hover:border-green-400'}`}
                  onClick={() => onUpdate(row.id, 'sharedSplitType', 'custom')}
                >
                  Custom
                </button>
              </div>

              {row.sharedSplitType === 'custom' && selectedForShared.length > 0 && (
                <div>
                  <div className="flex flex-wrap gap-2">
                    {selectedForShared.map(m => (
                      <div key={m.id}>
                        <p className="text-xs text-gray-500 mb-0.5">{m.name}</p>
                        <ExprInput
                          value={row.sharedCustomAmounts[m.id] || ''}
                          onChange={v => onSharedCustomAmount(row.id, m.id, v)}
                          placeholder="0.00"
                          className="input w-28 text-sm"
                        />
                      </div>
                    ))}
                  </div>
                  {sharedCustomTotal !== null && (
                    <p className={`text-xs mt-1.5 ${sharedCustomDiff > 0.01 ? 'text-orange-600' : 'text-green-600'}`}>
                      {sharedCustomDiff > 0.01
                        ? `Sum ${fmt(sharedCustomTotal)} differs from pool ${fmt(sharedPool)} by ${fmt(sharedCustomDiff)}`
                        : 'Shared amounts match ✓'}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Final totals preview */}
          {finalTotals.length > 0 && (
            <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2.5">
              <p className="text-xs font-semibold text-gray-600 mb-2">Final per person:</p>
              <div className="flex flex-wrap gap-x-5 gap-y-1">
                {finalTotals.map(f => (
                  <div key={f.memberId} className="text-xs">
                    <span className="font-medium text-gray-800">{memberMap[f.memberId]}</span>
                    <span className="text-gray-700 font-bold ml-1">{fmt(f.amount)}</span>
                    {f.personal > 0.005 && f.shared > 0.005 && (
                      <span className="text-gray-400 ml-1">
                        ({fmt(f.personal)} P + {fmt(f.shared)} S)
                      </span>
                    )}
                    {f.personal > 0.005 && f.shared < 0.005 && (
                      <span className="text-gray-400 ml-1">(personal only)</span>
                    )}
                    {f.personal < 0.005 && f.shared > 0.005 && (
                      <span className="text-gray-400 ml-1">(shared only)</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
