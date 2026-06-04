import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Plus, Trash2, ChevronRight, Zap, LayoutList, Calendar,
  FileDown, UserCog, Check, X, UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeBalances, fmt } from '../utils/calculations';
import PDFExportModal from '../components/PDFExportModal';
import PairwiseSettlement from '../components/PairwiseSettlement';
import { generateId } from '../utils/storage';

function fmtCreated(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  });
}

export default function GroupDetail() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const { getGroup, createSession, deleteSession, updateGroupMembers } = useApp();

  const [showSessionForm, setShowSessionForm] = useState(false);
  const [sessionName, setSessionName] = useState('');
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().split('T')[0]);
  const [mode, setMode] = useState('advanced');

  const [editingMembers, setEditingMembers] = useState(false);
  const [draftMembers, setDraftMembers] = useState([]);
  const [newMemberName, setNewMemberName] = useState('');

  const [showExportModal, setShowExportModal] = useState(false);

  const group = getGroup(groupId);
  if (!group) return <div className="text-center py-20 text-gray-400">Group not found.</div>;

  const allExpenses = group.sessions.flatMap(s => s.expenses);
  const balances = computeBalances(group.members, allExpenses);
  const memberMap = Object.fromEntries(group.members.map(m => [m.id, m.name]));
  const totalSpend = allExpenses.reduce((s, e) => s + e.totalAmount, 0);

  // Members with existing expenses can't be removed
  const memberHasExpenses = (memberId) =>
    allExpenses.some(e => e.paidBy === memberId || e.splits.some(s => s.memberId === memberId));

  const startEditMembers = () => {
    setDraftMembers(group.members.map(m => ({ ...m })));
    setNewMemberName('');
    setEditingMembers(true);
  };

  const addDraftMember = () => {
    const name = newMemberName.trim();
    if (!name || draftMembers.some(m => m.name.toLowerCase() === name.toLowerCase())) return;
    setDraftMembers(prev => [...prev, { id: generateId(), name }]);
    setNewMemberName('');
  };

  const removeDraftMember = (id) => {
    if (memberHasExpenses(id)) return;
    setDraftMembers(prev => prev.filter(m => m.id !== id));
  };

  const saveMembers = () => {
    if (draftMembers.length < 2) return;
    updateGroupMembers(groupId, draftMembers);
    setEditingMembers(false);
  };

  const handleCreateSession = () => {
    if (!sessionName.trim()) return;
    const id = createSession(groupId, sessionName.trim(), mode, sessionDate);
    setShowSessionForm(false);
    setSessionName('');
    navigate(`/group/${groupId}/session/${id}/${mode}`);
  };

  return (
    <div>
      <button className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 mb-4" onClick={() => navigate('/')}>
        <ArrowLeft size={15} /> Back to Groups
      </button>

      {/* Group header */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{group.name}</h1>
          <p className="text-xs text-gray-400 mt-0.5">Created {fmtCreated(group.createdAt)}</p>
        </div>
        <div className="flex gap-2 flex-wrap justify-end">
          <button className="btn-secondary flex items-center gap-1.5 text-sm" onClick={startEditMembers}>
            <UserCog size={15} /> Edit Members
          </button>
          <button
            className="btn-secondary flex items-center gap-1.5 text-sm"
            onClick={() => setShowExportModal(true)}
            disabled={allExpenses.length === 0}
          >
            <FileDown size={15} /> Export Group PDF
          </button>
          <button className="btn-primary flex items-center gap-2" onClick={() => setShowSessionForm(true)}>
            <Plus size={16} /> New Session
          </button>
        </div>
      </div>

      {/* Members row */}
      <div className="flex flex-wrap gap-1.5 mb-6">
        {group.members.map(m => (
          <span key={m.id} className="bg-green-50 text-green-700 border border-green-200 px-2.5 py-0.5 rounded-full text-xs font-medium">
            {m.name}
          </span>
        ))}
      </div>

      {/* Edit members panel */}
      {editingMembers && (
        <div className="card mb-6 border-blue-200">
          <h2 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <UserCog size={16} className="text-blue-600" /> Edit Members
          </h2>
          <div className="space-y-2 mb-3">
            {draftMembers.map(m => {
              const hasExp = memberHasExpenses(m.id);
              return (
                <div key={m.id} className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2">
                  <span className="text-sm font-medium text-gray-700">{m.name}</span>
                  <div className="flex items-center gap-2">
                    {hasExp && <span className="text-xs text-orange-500">has expenses</span>}
                    <button
                      onClick={() => removeDraftMember(m.id)}
                      disabled={hasExp}
                      className="text-gray-300 hover:text-red-500 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                      title={hasExp ? "Can't remove — member has existing expenses" : 'Remove member'}
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex gap-2 mb-4">
            <input
              className="input"
              placeholder="New member name"
              value={newMemberName}
              onChange={e => setNewMemberName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addDraftMember()}
            />
            <button className="btn-secondary flex items-center gap-1" onClick={addDraftMember}>
              <UserPlus size={14} /> Add
            </button>
          </div>
          {draftMembers.length < 2 && (
            <p className="text-xs text-red-500 mb-2">Need at least 2 members.</p>
          )}
          <div className="flex gap-2">
            <button className="btn-primary flex items-center gap-1.5" onClick={saveMembers} disabled={draftMembers.length < 2}>
              <Check size={15} /> Save Members
            </button>
            <button className="btn-secondary" onClick={() => setEditingMembers(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Balance overview */}
      {allExpenses.length > 0 && (
        <div className="card mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">Overall Balances</h2>
            <span className="text-sm text-gray-500">Total: {fmt(totalSpend)}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
            {group.members.map(m => {
              const bal = balances[m.id] || 0;
              return (
                <div key={m.id} className={`rounded-lg p-3 ${bal >= 0 ? 'bg-green-50 border border-green-100' : 'bg-red-50 border border-red-100'}`}>
                  <div className="font-medium text-sm text-gray-700">{m.name}</div>
                  <div className={`text-base font-bold mt-0.5 ${bal >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {bal >= 0 ? `+${fmt(bal)}` : fmt(bal)}
                  </div>
                  <div className="text-xs text-gray-400">{bal >= 0 ? 'gets back' : 'owes'}</div>
                </div>
              );
            })}
          </div>
          {allExpenses.length > 0 && (
            <div className="border-t border-gray-100 pt-4">
              <PairwiseSettlement
                members={group.members}
                expenses={allExpenses}
                title="Overall Settlement Breakdown"
              />
            </div>
          )}
        </div>
      )}

      {/* New session form */}
      {showSessionForm && (
        <div className="card mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">New Expense Session</h2>
          <div className="space-y-4">
            <div>
              <label className="label">Session Name</label>
              <input className="input" placeholder="e.g. Grocery Run, Dinner at Luigi's, Movie Night" value={sessionName} onChange={e => setSessionName(e.target.value)} />
            </div>
            <div>
              <label className="label">Date</label>
              <input className="input" type="date" value={sessionDate} onChange={e => setSessionDate(e.target.value)} />
            </div>
            <div>
              <label className="label">Mode</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  className={`flex items-start gap-3 p-3 rounded-lg border-2 text-left transition-all ${mode === 'basic' ? 'border-green-500 bg-green-50' : 'border-gray-200 hover:border-gray-300'}`}
                  onClick={() => setMode('basic')}
                >
                  <Zap size={18} className="mt-0.5 shrink-0 text-green-600" />
                  <div>
                    <div className="font-medium text-sm">Basic</div>
                    <div className="text-xs text-gray-500 mt-0.5">Add one expense at a time</div>
                  </div>
                </button>
                <button
                  className={`flex items-start gap-3 p-3 rounded-lg border-2 text-left transition-all ${mode === 'advanced' ? 'border-green-500 bg-green-50' : 'border-gray-200 hover:border-gray-300'}`}
                  onClick={() => setMode('advanced')}
                >
                  <LayoutList size={18} className="mt-0.5 shrink-0 text-green-600" />
                  <div>
                    <div className="font-medium text-sm">Advanced</div>
                    <div className="text-xs text-gray-500 mt-0.5">Itemized table — multiple rows, per-item splits</div>
                  </div>
                </button>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button className="btn-primary" onClick={handleCreateSession} disabled={!sessionName.trim()}>Start Session</button>
              <button className="btn-secondary" onClick={() => setShowSessionForm(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* Session list */}
      <div>
        <h2 className="font-semibold text-gray-700 mb-3">Sessions ({group.sessions.length})</h2>
        {group.sessions.length === 0 ? (
          <div className="text-center py-12 text-gray-400 card">
            <Calendar size={36} className="mx-auto mb-2 opacity-30" />
            <p className="text-sm">No sessions yet. Start one above!</p>
          </div>
        ) : (
          <div className="grid gap-2">
            {group.sessions.map(s => {
              const total = s.expenses.reduce((sum, e) => sum + e.totalAmount, 0);
              return (
                <div
                  key={s.id}
                  className="card flex items-center justify-between cursor-pointer hover:border-green-200 hover:shadow transition-all group"
                  onClick={() => navigate(`/group/${groupId}/session/${s.id}/${s.mode}`)}
                >
                  <div>
                    <div className="font-medium text-gray-800">{s.name}</div>
                    <div className="text-xs text-gray-400 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="flex items-center gap-1"><Calendar size={11} /> {s.date}</span>
                      <span>·</span>
                      <span className={`capitalize px-1.5 py-0.5 rounded text-xs font-medium ${s.mode === 'advanced' ? 'bg-purple-50 text-purple-600' : 'bg-blue-50 text-blue-600'}`}>{s.mode}</span>
                      <span>·</span>
                      <span>{s.expenses.length} expense{s.expenses.length !== 1 ? 's' : ''}</span>
                      <span>·</span>
                      <span>Created {fmtCreated(s.createdAt)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="text-sm font-bold text-gray-700">{fmt(total)}</div>
                    </div>
                    <button
                      className="p-1.5 text-gray-300 hover:text-red-500 transition-colors"
                      onClick={e => { e.stopPropagation(); deleteSession(groupId, s.id); }}
                    >
                      <Trash2 size={15} />
                    </button>
                    <ChevronRight size={16} className="text-gray-300 group-hover:text-green-500 transition-colors" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showExportModal && (
        <PDFExportModal group={group} session={null} onClose={() => setShowExportModal(false)} />
      )}
    </div>
  );
}
