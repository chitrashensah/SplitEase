import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { computeBalances, computePairwiseFlow, fmt } from './calculations';

const GREEN = [22, 163, 74];
const GREEN_LIGHT = [240, 253, 244];

// splitMemberIds: show expenses where ANY of these members is in the splits (null = no filter)
// payerId: show only expenses paid by this member (null = no filter)
function filterExpenses(expenses, splitMemberIds, payerId) {
  return expenses.filter(exp => {
    if (payerId && exp.paidBy !== payerId) return false;
    if (splitMemberIds && splitMemberIds.length > 0) {
      if (!exp.splits.some(s => splitMemberIds.includes(s.memberId))) return false;
    }
    return true;
  });
}

function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function drawSessionSection(doc, group, session, splitMemberIds, payerId, startY) {
  const allMembers = group.members;
  const memberMap = Object.fromEntries(allMembers.map(m => [m.id, m.name]));
  const expenses = filterExpenses(session.expenses, splitMemberIds, payerId);
  const pageWidth = doc.internal.pageSize.getWidth();

  let y = startY;

  doc.setFontSize(14);
  doc.setTextColor(...GREEN);
  doc.text(session.name, 14, y);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Date: ${session.date}  ·  Mode: ${session.mode === 'advanced' ? 'Advanced (Itemized)' : 'Basic'}  ·  Created: ${formatDate(session.createdAt)}`, 14, (y += 7));

  if (expenses.length === 0) {
    doc.setTextColor(150);
    doc.text('No expenses match the selected filter.', 14, (y += 7));
    return y + 10;
  }

  // Transactions table
  const tableRows = expenses.map(exp => {
    const splitTypeLabel =
      exp.splitType === 'personal_shared'
        ? `P+S (${exp.sharedSplitType === 'equal' ? 'equal' : 'custom'})`
        : exp.splitType === 'equal' ? 'Equal' : 'Custom';

    const splitAmong = exp.splits.map(s => {
      if (exp.splitType === 'personal_shared') {
        const parts = [];
        if ((s.personal || 0) > 0.005) parts.push(`P:${fmt(s.personal)}`);
        if ((s.shared || 0) > 0.005) parts.push(`S:${fmt(s.shared)}`);
        return `${memberMap[s.memberId]} ${fmt(s.amount)}${parts.length ? ` (${parts.join('+')})` : ''}`;
      }
      return `${memberMap[s.memberId]} (${fmt(s.amount)})`;
    }).join(', ');

    return [exp.itemName || '—', exp.date || '—', fmt(exp.totalAmount), memberMap[exp.paidBy] || '?', splitAmong, splitTypeLabel];
  });

  autoTable(doc, {
    startY: y + 4,
    head: [['Item', 'Date', 'Amount', 'Paid By', 'Split Among', 'Type']],
    body: tableRows,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: GREEN },
    alternateRowStyles: { fillColor: GREEN_LIGHT },
    margin: { left: 14, right: 14 },
  });

  y = doc.lastAutoTable.finalY + 8;

  const hasFilter = (splitMemberIds !== null && splitMemberIds.length > 0) || payerId !== null;
  const filterMemberIds = new Set([
    ...(splitMemberIds || []),
    ...(payerId ? [payerId] : []),
  ]);

  const involvedIds = new Set(expenses.flatMap(e => [e.paidBy, ...e.splits.map(s => s.memberId)]));
  const sessionMembers = allMembers.filter(m => involvedIds.has(m.id));
  const pairwise = computePairwiseFlow(sessionMembers, expenses);
  const totalSpend = expenses.reduce((s, e) => s + e.totalAmount, 0);

  // Balance section: only show when no filter is active
  if (!hasFilter) {
    const balances = computeBalances(sessionMembers, expenses);
    doc.setFontSize(11);
    doc.setTextColor(30);
    doc.text(`Session Balance  (Total: ${fmt(totalSpend)})`, 14, y);

    autoTable(doc, {
      startY: y + 3,
      head: [['Member', 'Paid', 'Share', 'Net Balance']],
      body: sessionMembers.map(m => {
        const paid = expenses.filter(e => e.paidBy === m.id).reduce((s, e) => s + e.totalAmount, 0);
        const share = expenses.reduce((s, e) => s + (e.splits.find(sp => sp.memberId === m.id)?.amount || 0), 0);
        const bal = balances[m.id] || 0;
        return [m.name, fmt(paid), fmt(share), bal >= 0 ? `Gets back ${fmt(bal)}` : `Owes ${fmt(-bal)}`];
      }),
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: GREEN },
      alternateRowStyles: { fillColor: GREEN_LIGHT },
      margin: { left: 14, right: 14 },
    });

    y = doc.lastAutoTable.finalY + 6;
  }

  // Settlement breakdown: filter pairs to only those involving the selected members
  const displayPairwise = hasFilter
    ? pairwise.filter(p => filterMemberIds.has(p.memberA) || filterMemberIds.has(p.memberB))
    : pairwise;

  if (displayPairwise.length > 0) {
    doc.setFontSize(10);
    doc.setTextColor(30);
    doc.text('Settlement Breakdown (pairwise)', 14, y);
    y += 4;

    const pairRows = displayPairwise.map(p => {
      const nameA = memberMap[p.memberA];
      const nameB = memberMap[p.memberB];
      const lines = [];
      if (p.bOwesA > 0.005) lines.push(`${nameA} paid, ${nameB} owes: ${fmt(p.bOwesA)}`);
      if (p.aOwesB > 0.005) lines.push(`${nameB} paid, ${nameA} owes: ${fmt(p.aOwesB)}`);
      const netLabel = p.isSettled
        ? 'All settled'
        : `${memberMap[p.netFrom]} pays ${memberMap[p.netTo]}: ${fmt(p.netAmount)}`;
      return [`${nameA} / ${nameB}`, lines.join('\n'), netLabel];
    });

    autoTable(doc, {
      startY: y + 2,
      head: [['Pair', 'Gross Flows', 'Net Settlement']],
      body: pairRows,
      styles: { fontSize: 7.5, cellPadding: 2.5 },
      headStyles: { fillColor: GREEN },
      alternateRowStyles: { fillColor: GREEN_LIGHT },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: 36 }, 1: { cellWidth: 88 }, 2: { cellWidth: 'auto' } },
    });

    y = doc.lastAutoTable.finalY + 6;
  }

  return y + 4;
}

export function exportSessionPDF(group, session, splitMemberIds, payerId) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 18;

  doc.setFontSize(20);
  doc.setTextColor(...GREEN);
  doc.text('SplitEase', 14, y);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Group: ${group.name}`, 14, (y += 9));
  doc.text(`Session: ${session.name}  ·  Date: ${session.date}`, 14, (y += 6));
  doc.text(`Created: ${formatDate(session.createdAt)}`, 14, (y += 6));

  const filterParts = [];
  if (splitMemberIds?.length) filterParts.push(`Split members: ${group.members.filter(m => splitMemberIds.includes(m.id)).map(m => m.name).join(', ')}`);
  if (payerId) filterParts.push(`Payer: ${group.members.find(m => m.id === payerId)?.name || '?'}`);
  if (filterParts.length > 0) {
    doc.text(`Filter — ${filterParts.join('  |  ')}`, 14, (y += 6));
  }
  y += 4;

  drawSessionSection(doc, group, session, splitMemberIds, payerId, y);

  doc.setFontSize(8);
  doc.setTextColor(150);
  doc.text(`Generated by SplitEase on ${new Date().toLocaleDateString()}`, pageWidth / 2, 290, { align: 'center' });

  doc.save(`${group.name}_${session.name}_${session.date}.pdf`);
}

export function exportGroupPDF(group, splitMemberIds, payerId) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const sessions = group.sessions.filter(s => s.expenses.length > 0);
  const memberMap = Object.fromEntries(group.members.map(m => [m.id, m.name]));

  // Cover page
  let y = 30;
  doc.setFontSize(24);
  doc.setTextColor(...GREEN);
  doc.text('SplitEase', pageWidth / 2, y, { align: 'center' });
  doc.setFontSize(16);
  doc.setTextColor(30);
  doc.text(group.name, pageWidth / 2, (y += 14), { align: 'center' });
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Group Report  ·  ${sessions.length} session${sessions.length !== 1 ? 's' : ''}`, pageWidth / 2, (y += 10), { align: 'center' });
  doc.text(`Members: ${group.members.map(m => m.name).join(', ')}`, pageWidth / 2, (y += 7), { align: 'center' });

  const filterParts = [];
  if (splitMemberIds?.length) filterParts.push(`Split: ${group.members.filter(m => splitMemberIds.includes(m.id)).map(m => m.name).join(', ')}`);
  if (payerId) filterParts.push(`Payer: ${memberMap[payerId] || '?'}`);
  if (filterParts.length > 0) {
    doc.setTextColor(...GREEN);
    doc.text(`Filter — ${filterParts.join('  |  ')}`, pageWidth / 2, (y += 7), { align: 'center' });
  }

  const allExpenses = filterExpenses(
    group.sessions.flatMap(s => s.expenses),
    splitMemberIds,
    payerId
  );
  const grandTotal = allExpenses.reduce((s, e) => s + e.totalAmount, 0);
  const hasFilter = (splitMemberIds !== null && splitMemberIds.length > 0) || payerId !== null;
  const filterMemberIds = new Set([
    ...(splitMemberIds || []),
    ...(payerId ? [payerId] : []),
  ]);

  doc.setFontSize(13);
  doc.setTextColor(30);
  doc.text(`Total Spend${hasFilter ? ' (filtered)' : ''}: ${fmt(grandTotal)}`, pageWidth / 2, (y += 14), { align: 'center' });

  const involvedIds = new Set(allExpenses.flatMap(e => [e.paidBy, ...e.splits.map(s => s.memberId)]));
  const relevantMembers = group.members.filter(m => involvedIds.has(m.id));
  const overallPairwise = computePairwiseFlow(relevantMembers, allExpenses);

  // Overall balance table: only when no filter active
  let coverY = y + 8;
  if (!hasFilter) {
    const overallBalances = computeBalances(relevantMembers, allExpenses);
    autoTable(doc, {
      startY: coverY,
      head: [['Member', 'Total Paid', 'Total Share', 'Net Balance']],
      body: relevantMembers.map(m => {
        const paid = allExpenses.filter(e => e.paidBy === m.id).reduce((s, e) => s + e.totalAmount, 0);
        const share = allExpenses.reduce((s, e) => s + (e.splits.find(sp => sp.memberId === m.id)?.amount || 0), 0);
        const bal = overallBalances[m.id] || 0;
        return [m.name, fmt(paid), fmt(share), bal >= 0 ? `Gets back ${fmt(bal)}` : `Owes ${fmt(-bal)}`];
      }),
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: GREEN },
      alternateRowStyles: { fillColor: GREEN_LIGHT },
      margin: { left: 30, right: 30 },
    });
    coverY = doc.lastAutoTable.finalY + 8;
  }

  // Settlement: filter pairs to those involving selected members
  const displayPairwise = hasFilter
    ? overallPairwise.filter(p => filterMemberIds.has(p.memberA) || filterMemberIds.has(p.memberB))
    : overallPairwise;

  if (displayPairwise.length > 0) {
    doc.setFontSize(11);
    doc.setTextColor(30);
    doc.text('Overall Settlement Breakdown (Pairwise)', pageWidth / 2, coverY, { align: 'center' });
    coverY += 4;

    const pairRows = displayPairwise.map(p => {
      const nameA = memberMap[p.memberA];
      const nameB = memberMap[p.memberB];
      const flows = [];
      if (p.bOwesA > 0.005) flows.push(`${nameA} paid, ${nameB} owes: ${fmt(p.bOwesA)}`);
      if (p.aOwesB > 0.005) flows.push(`${nameB} paid, ${nameA} owes: ${fmt(p.aOwesB)}`);
      const net = p.isSettled ? 'All settled' : `${memberMap[p.netFrom]} pays ${memberMap[p.netTo]}: ${fmt(p.netAmount)}`;
      return [`${nameA} / ${nameB}`, flows.join('\n'), net];
    });

    autoTable(doc, {
      startY: coverY + 2,
      head: [['Pair', 'Gross Flows', 'Net Settlement']],
      body: pairRows,
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: GREEN },
      alternateRowStyles: { fillColor: GREEN_LIGHT },
      margin: { left: 14, right: 14 },
      columnStyles: { 0: { cellWidth: 36 }, 1: { cellWidth: 92 }, 2: { cellWidth: 'auto' } },
    });
    coverY = doc.lastAutoTable.finalY + 6;
  }

  sessions.forEach((session, idx) => {
    doc.addPage();
    let y = 18;
    doc.setFontSize(9);
    doc.setTextColor(150);
    doc.text(`${group.name}  ·  Session ${idx + 1} of ${sessions.length}`, 14, y);
    y += 8;

    drawSessionSection(doc, group, session, splitMemberIds, payerId, y);

    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Generated by SplitEase on ${new Date().toLocaleDateString()}`, pageWidth / 2, 290, { align: 'center' });
  });

  const safeName = group.name.replace(/[^a-z0-9]/gi, '_');
  doc.save(`${safeName}_Group_Report.pdf`);
}
