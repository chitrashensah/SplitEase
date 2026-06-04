import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Users, Trash2, ChevronRight, Receipt } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function Home() {
  const { groups, createGroup, deleteGroup } = useApp();
  const navigate = useNavigate();

  const [showForm, setShowForm] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [memberInput, setMemberInput] = useState('');
  const [members, setMembers] = useState([]);

  const addMember = () => {
    const name = memberInput.trim();
    if (name && !members.includes(name)) {
      setMembers(prev => [...prev, name]);
      setMemberInput('');
    }
  };

  const removeMember = (name) => setMembers(prev => prev.filter(m => m !== name));

  const handleCreate = () => {
    if (!groupName.trim() || members.length < 2) return;
    const id = createGroup(groupName.trim(), members);
    setShowForm(false);
    setGroupName('');
    setMembers([]);
    navigate(`/group/${id}`);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') addMember();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Your Groups</h1>
          <p className="text-sm text-gray-500 mt-0.5">Track shared expenses with friends, roommates, or colleagues</p>
        </div>
        <button className="btn-primary flex items-center gap-2" onClick={() => setShowForm(true)}>
          <Plus size={16} /> New Group
        </button>
      </div>

      {showForm && (
        <div className="card mb-6">
          <h2 className="font-semibold text-gray-800 mb-4">Create New Group</h2>
          <div className="space-y-4">
            <div>
              <label className="label">Group Name</label>
              <input
                className="input"
                placeholder="e.g. Roommates, Trip to Vegas, Team Lunch"
                value={groupName}
                onChange={e => setGroupName(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Add Members (min 2)</label>
              <div className="flex gap-2">
                <input
                  className="input"
                  placeholder="Member name, press Enter"
                  value={memberInput}
                  onChange={e => setMemberInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                />
                <button className="btn-secondary whitespace-nowrap" onClick={addMember}>Add</button>
              </div>
            </div>
            {members.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {members.map(m => (
                  <span key={m} className="flex items-center gap-1 bg-green-50 text-green-700 border border-green-200 px-3 py-1 rounded-full text-sm">
                    {m}
                    <button onClick={() => removeMember(m)} className="hover:text-red-500 ml-1 text-green-500">×</button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-2 pt-2">
              <button
                className="btn-primary"
                onClick={handleCreate}
                disabled={!groupName.trim() || members.length < 2}
              >
                Create Group
              </button>
              <button className="btn-secondary" onClick={() => { setShowForm(false); setGroupName(''); setMembers([]); }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <Receipt size={48} className="mx-auto mb-3 opacity-30" />
          <p className="font-medium">No groups yet</p>
          <p className="text-sm mt-1">Create a group to start tracking shared expenses</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {groups.map(g => {
            const total = g.sessions.reduce(
              (sum, s) => sum + s.expenses.reduce((es, e) => es + e.totalAmount, 0), 0
            );
            return (
              <div
                key={g.id}
                className="card flex items-center justify-between cursor-pointer hover:border-green-200 hover:shadow transition-all group"
                onClick={() => navigate(`/group/${g.id}`)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-bold text-lg">
                    {g.name[0].toUpperCase()}
                  </div>
                  <div>
                    <div className="font-semibold text-gray-800">{g.name}</div>
                    <div className="text-xs text-gray-500 flex items-center gap-2 mt-0.5">
                      <Users size={12} /> {g.members.length} members
                      <span>·</span> {g.sessions.length} session{g.sessions.length !== 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-sm font-semibold text-gray-700">${total.toFixed(2)}</div>
                    <div className="text-xs text-gray-400">total spent</div>
                  </div>
                  <button
                    className="p-1.5 text-gray-300 hover:text-red-500 transition-colors"
                    onClick={e => { e.stopPropagation(); deleteGroup(g.id); }}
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
  );
}
