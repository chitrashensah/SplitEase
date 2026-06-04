# SplitEase

A modern expense splitting web app for groups — roommates, trips, shared households, or any situation where multiple people share costs. Track who paid what, split expenses multiple ways, see exactly who owes whom, and export clean PDF reports.

---

## The Problem It Solves

Splitting shared expenses manually is messy. Common issues:

- **"Who paid for what again?"** — No record of past transactions, leading to disputes
- **"How much do I owe overall?"** — Hard to calculate net balances across many expenses
- **"We split differently every time"** — Some things are equal splits, some are custom, some are personal + shared (e.g. you ordered something extra)
- **"I need proof of what we agreed"** — No way to export a clear record for a trip or shared bill period
- **"I only want to see my expenses"** — Apps show everyone's data with no way to filter to just your transactions

SplitEase solves all of these in one place, with no account required and no data sent anywhere.

---

## Features

### Groups & Sessions
- Create a group for any shared context (apartment, trip, project)
- Add sessions within a group (e.g. "June Groceries", "Weekend Trip")
- Two session modes: **Basic** (one expense at a time) and **Advanced** (itemized table)
- Edit group members at any time — members with existing expenses are protected from accidental removal

### Flexible Split Types
- **Equal** — split evenly among selected members
- **Custom** — enter exact amounts per person with live validation
- **Personal + Shared** — assign personal exclusive amounts per person, then split the remaining pool equally or by custom amounts. Useful when one item on a bill is just for you but the rest is shared.

### Smart Amount Entry
- Type arithmetic expressions directly in any amount field: `20.22+10.22`, `100/3`, `45+32+18.50`
- Live preview shows the result as you type (`= $95.50`)

### Settlement Breakdown
- Uses **pairwise bilateral netting** — shows the gross flow both ways between each pair of people, then the net amount to settle
- More intuitive than greedy minimization: you see the full picture of who owes who, not just a list of transfers

### PDF Export
- Export a single session or the entire group report (one page per session)
- **Filter by split member** — only include expenses where selected members are in the splits
- **Filter by payer** — only include expenses paid by a specific person
- Filters can be combined: e.g. expenses paid by Alice where Bob is also involved
- When a filter is active, the balance summary is hidden and the settlement breakdown only shows the relevant pairs

### Advanced Session UX
- Each expense row has a **Done** button that collapses it to a clean summary line, preventing accidental edits
- **Edit** button re-expands any row
- **Copy** button duplicates a row's payer, split type, and members — useful when adding many similar items

---

## Getting Started

### Prerequisites
- Node.js 18+

### Install & Run
```bash
npm install
npm run dev
```

App runs at `http://localhost:5174`

### Build for Production
```bash
npm run build
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite |
| Styling | Tailwind CSS v3 |
| Routing | React Router v6 |
| PDF Generation | jsPDF + jspdf-autotable |
| Icons | Lucide React |
| Storage | Browser localStorage (no backend) |

---

## Data & Privacy

All data is stored locally in your browser's `localStorage` under the key `splitease_data`. Nothing is sent to any server. Clearing browser storage will erase all data — export PDFs before clearing if you need a record.

---

## Roadmap

- [ ] Mobile app (React Native)
- [ ] Dark mode
- [ ] Currency selection
- [ ] Data backup / import / export as JSON
