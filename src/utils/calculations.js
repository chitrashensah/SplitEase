/**
 * Returns { memberId: netBalance } where positive = owed to them, negative = they owe
 */
export function computeBalances(members, expenses) {
  const balances = {};
  members.forEach(m => { balances[m.id] = 0; });

  expenses.forEach(exp => {
    const { paidBy, totalAmount, splits } = exp;
    // payer gets credited the full amount
    balances[paidBy] = (balances[paidBy] || 0) + totalAmount;
    // each split participant is debited their share
    splits.forEach(s => {
      balances[s.memberId] = (balances[s.memberId] || 0) - s.amount;
    });
  });

  return balances;
}

/**
 * Greedy settlement: minimise number of transactions
 * Returns [{ from, to, amount }]
 */
export function computeSettlements(balances) {
  const creditors = [];
  const debtors = [];

  Object.entries(balances).forEach(([id, bal]) => {
    if (bal > 0.005) creditors.push({ id, amount: bal });
    else if (bal < -0.005) debtors.push({ id, amount: -bal });
  });

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const settlements = [];
  let ci = 0, di = 0;

  while (ci < creditors.length && di < debtors.length) {
    const credit = creditors[ci];
    const debt = debtors[di];
    const amount = Math.min(credit.amount, debt.amount);

    settlements.push({ from: debt.id, to: credit.id, amount: +amount.toFixed(2) });

    credit.amount -= amount;
    debt.amount -= amount;

    if (credit.amount < 0.005) ci++;
    if (debt.amount < 0.005) di++;
  }

  return settlements;
}

/**
 * For each pair of members, computes the gross flow in each direction
 * and the net settlement after bilateral netting.
 *
 * Returns [{ memberA, memberB, aOwesB, bOwesA, netFrom, netTo, netAmount, isSettled }]
 * where aOwesB = total A owes B (before netting), bOwesA = total B owes A (before netting).
 *
 * Example: R1 paid for R2's $20 share, R2 paid for R1's $10 share
 *   → aOwesB=$10, bOwesA=$20, net: A(R1) is owed $10 from B(R2), so netFrom=R2, netTo=R1, netAmount=$10
 */
export function computePairwiseFlow(members, expenses) {
  // raw[debtor][creditor] = gross amount debtor owes creditor
  const raw = {};
  members.forEach(m => {
    raw[m.id] = {};
    members.forEach(n => { raw[m.id][n.id] = 0; });
  });

  for (const exp of expenses) {
    for (const split of exp.splits) {
      if (split.memberId === exp.paidBy) continue;
      raw[split.memberId][exp.paidBy] += split.amount;
    }
  }

  const pairs = [];
  const seen = new Set();

  for (const a of members) {
    for (const b of members) {
      if (a.id === b.id) continue;
      const key = [a.id, b.id].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);

      const aOwesB = raw[a.id][b.id] || 0;
      const bOwesA = raw[b.id][a.id] || 0;
      if (aOwesB < 0.005 && bOwesA < 0.005) continue;

      const net = aOwesB - bOwesA;
      const netAmount = +Math.abs(net).toFixed(2);

      pairs.push({
        memberA: a.id,
        memberB: b.id,
        aOwesB: +aOwesB.toFixed(2),
        bOwesA: +bOwesA.toFixed(2),
        netFrom: net > 0 ? a.id : b.id,
        netTo:   net > 0 ? b.id : a.id,
        netAmount,
        isSettled: netAmount < 0.01,
      });
    }
  }

  return pairs;
}

export function fmt(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}
