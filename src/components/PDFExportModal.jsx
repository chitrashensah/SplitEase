import { useState } from 'react';
import { X, FileDown, Users, CreditCard } from 'lucide-react';
import { exportSessionPDF, exportGroupPDF } from '../utils/pdfGenerator';

export default function PDFExportModal({ group, session, onClose }) {
  const isGroupExport = !session;

  // Split members filter: which members must appear in the splits
  // All selected = no filter (export all)
  const [splitMembers, setSplitMembers] = useState(group.members.map(m => m.id));

  // Payer filter: null = All
  const [payerId, setPayerId] = useState(null);

  const toggleSplitMember = (id) => {
    setSplitMembers(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const allSplitSelected = splitMembers.length === group.members.length;
  const toggleAllSplit = () => setSplitMembers(allSplitSelected ? [] : group.members.map(m => m.id));

  const canExport = splitMembers.length > 0 || allSplitSelected;

  const handleExport = () => {
    if (!canExport) return;
    // null = no filter when all are selected
    const splitFilter = allSplitSelected ? null : splitMembers;
    if (isGroupExport) {
      exportGroupPDF(group, splitFilter, payerId);
    } else {
      exportSessionPDF(group, session, splitFilter, payerId);
    }
    onClose();
  };

  const hasFilter = !allSplitSelected || payerId !== null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-semibold text-gray-900 flex items-center gap-2">
              <FileDown size={18} className="text-green-600" />
              {isGroupExport ? 'Export Group Report' : 'Export Session PDF'}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {isGroupExport
                ? 'All sessions will be exported — one page per session'
                : `Session: ${session.name}`}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={18} />
          </button>
        </div>

        {/* Split members filter */}
        <div className="mb-5">
          <div className="flex items-center justify-between mb-1">
            <label className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
              <Users size={14} /> Split Members
            </label>
            <button className="text-xs text-green-600 hover:underline" onClick={toggleAllSplit}>
              {allSplitSelected ? 'Deselect all' : 'Select all'}
            </button>
          </div>
          <p className="text-xs text-gray-400 mb-2">
            {allSplitSelected
              ? 'All members selected — no filter applied.'
              : 'Only expenses where any selected member is in the splits will be included.'}
          </p>
          <div className="flex flex-wrap gap-2">
            {group.members.map(m => (
              <button
                key={m.id}
                onClick={() => toggleSplitMember(m.id)}
                className={`px-3 py-1 rounded-full text-sm border font-medium transition-all ${
                  splitMembers.includes(m.id)
                    ? 'bg-green-600 text-white border-green-600'
                    : 'bg-white text-gray-400 border-gray-300 hover:border-green-400'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
          {splitMembers.length === 0 && (
            <p className="text-xs text-red-500 mt-2">Select at least one member.</p>
          )}
        </div>

        {/* Payer filter */}
        <div className="mb-6">
          <label className="text-sm font-medium text-gray-700 flex items-center gap-1.5 mb-1">
            <CreditCard size={14} /> Payer
          </label>
          <p className="text-xs text-gray-400 mb-2">Only show expenses paid by a specific person.</p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setPayerId(null)}
              className={`px-3 py-1 rounded-full text-sm border font-medium transition-all ${
                payerId === null
                  ? 'bg-green-600 text-white border-green-600'
                  : 'bg-white text-gray-400 border-gray-300 hover:border-green-400'
              }`}
            >
              All
            </button>
            {group.members.map(m => (
              <button
                key={m.id}
                onClick={() => setPayerId(m.id)}
                className={`px-3 py-1 rounded-full text-sm border font-medium transition-all ${
                  payerId === m.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-gray-400 border-gray-300 hover:border-blue-400'
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            className="btn-primary flex-1 flex items-center justify-center gap-2"
            onClick={handleExport}
            disabled={splitMembers.length === 0}
          >
            <FileDown size={15} />
            {hasFilter ? 'Export (filtered)' : 'Export All'}
          </button>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
