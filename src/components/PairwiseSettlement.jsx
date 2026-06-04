import { computePairwiseFlow, fmt } from '../utils/calculations';

export default function PairwiseSettlement({ members, expenses, title = 'Settlement Breakdown' }) {
  const pairs = computePairwiseFlow(members, expenses);
  const memberMap = Object.fromEntries(members.map(m => [m.id, m.name]));

  if (pairs.length === 0) return null;

  return (
    <div>
      <p className="text-sm font-semibold text-gray-600 mb-3">{title}</p>
      <div className="space-y-3">
        {pairs.map((pair, i) => {
          const nameA = memberMap[pair.memberA];
          const nameB = memberMap[pair.memberB];
          return (
            <div key={i} className="rounded-lg border border-gray-200 overflow-hidden">
              {/* Pair header */}
              <div className="bg-gray-50 px-3 py-2 flex items-center gap-2 border-b border-gray-100">
                <span className="w-6 h-6 rounded-full bg-green-100 text-green-700 text-xs font-bold flex items-center justify-center shrink-0">{nameA[0]}</span>
                <span className="font-semibold text-sm text-gray-800">{nameA}</span>
                <span className="text-gray-400 text-xs">↔</span>
                <span className="font-semibold text-sm text-gray-800">{nameB}</span>
                <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0">{nameB[0]}</span>
              </div>

              {/* Gross flows */}
              <div className="px-3 py-2 space-y-1.5 text-xs">
                {pair.bOwesA > 0.005 && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">
                      <span className="font-medium text-green-700">{nameA}</span> paid →{' '}
                      <span className="font-medium text-gray-700">{nameB}</span>'s share:
                    </span>
                    <span className="font-medium text-gray-700">{fmt(pair.bOwesA)}</span>
                  </div>
                )}
                {pair.aOwesB > 0.005 && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-500">
                      <span className="font-medium text-green-700">{nameB}</span> paid →{' '}
                      <span className="font-medium text-gray-700">{nameA}</span>'s share:
                    </span>
                    <span className="font-medium text-gray-700">{fmt(pair.aOwesB)}</span>
                  </div>
                )}

                {/* Net result */}
                <div className={`flex items-center justify-between pt-1.5 border-t mt-1 ${pair.isSettled ? 'border-green-100' : 'border-gray-100'}`}>
                  {pair.isSettled ? (
                    <span className="text-green-600 font-semibold">All square ✓</span>
                  ) : (
                    <>
                      <span>
                        <span className="text-red-600 font-semibold">{memberMap[pair.netFrom]}</span>
                        <span className="text-gray-400 mx-1">→ pays →</span>
                        <span className="text-green-700 font-semibold">{memberMap[pair.netTo]}</span>
                        <span className="text-gray-400 ml-1 text-xs">(net after {fmt(Math.min(pair.aOwesB, pair.bOwesA))} offset)</span>
                      </span>
                      <span className="font-bold text-gray-900 ml-2 shrink-0">{fmt(pair.netAmount)}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
