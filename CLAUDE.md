# SplitEase — Project Context for Claude Code

## What This Is
A Splitwise-style expense tracking web app built with React + Vite. No backend — all data stored in localStorage. Designed to later be adapted as a React Native mobile app.

## Stack
- **React 18 + Vite** (port 5174 dev, `npm run dev`)
- **Tailwind CSS v3** — custom component classes in `src/index.css`: `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.input`, `.card`, `.label`
- **React Router v6** for navigation
- **jsPDF + jspdf-autotable** for PDF export
- **Lucide React** for icons
- **LocalStorage** only — no backend, no auth

## Routes
| Path | Component |
|---|---|
| `/` | Home — group list + create group |
| `/group/:groupId` | GroupDetail — sessions, overall balances, edit members |
| `/group/:groupId/session/:sessionId/basic` | BasicSession |
| `/group/:groupId/session/:sessionId/advanced` | AdvancedSession |

## Key Source Files
```
src/
  utils/
    storage.js          — loadData / saveData (localStorage), generateId()
    calculations.js     — computeBalances, computePairwiseFlow, fmt, computeSettlements
    mathExpr.js         — safe arithmetic expression evaluator (evalExpr, hasOperator)
    pdfGenerator.js     — exportSessionPDF, exportGroupPDF
  context/
    AppContext.jsx       — global state, mutate() pattern with structuredClone
  components/
    Layout.jsx          — top nav, max-w-5xl centered
    PDFExportModal.jsx  — two-filter export modal (split members + payer)
    PairwiseSettlement.jsx — bilateral settlement UI component
    ExprInput.jsx       — text input with live arithmetic expression evaluation
  pages/
    Home.jsx            — group creation + list
    GroupDetail.jsx     — session list, overall balances, edit members, group PDF export
    BasicSession.jsx    — single-expense-at-a-time mode
    AdvancedSession.jsx — itemized table mode with per-row commit/collapse
```

## Features Implemented

### Sessions
- **Basic mode**: one expense at a time via a form
- **Advanced mode**: itemized rows, each with full split control
  - Each row has a **Done** button that collapses it to a single summary line
  - Collapsed rows show: `Item — $XX.XX · Paid by Alice · Alice ($X), Bob ($X) · Equal`
  - **Edit** button re-expands the row; auto-saves on Done

### Split Types (Advanced + Basic)
- **Equal** — split evenly among selected members
- **Custom** — per-person amounts with validation
- **Personal + Shared (P+S)** — each person has an exclusive personal amount; the remainder (shared pool) is split among selected members equally or with custom amounts
  - Splits stored as `{ memberId, amount, personal, shared }` — `amount` used for all calculations; `personal`/`shared` for display only

### Expression Input
- Any amount field accepts arithmetic: `20.22+10.22`, `100/3`, `45+32+18.50`
- Shows live `= $XX.XX` hint in green when an operator is detected
- Red border + error message for invalid expressions
- Powered by `evalExpr()` in `mathExpr.js` — safe: whitelist regex blocks all non-arithmetic chars before `Function()` eval

### Settlement
- **Pairwise bilateral netting** (not greedy minimization)
- Shows gross flows both directions per pair, then net
- Used in: session summary (UI), group detail (UI), PDF export

### PDF Export
- **Session PDF**: single session with transactions table, balance summary, pairwise settlement
- **Group PDF**: cover page with overall totals + one new page per session
- **Two independent filters** in export modal:
  - **Split members** (checkboxes, all = no filter): show expenses where any selected member is in the splits
  - **Payer** (pill buttons, All = no filter): show only expenses paid by a specific person
- When a filter is active: Session Balance table is **hidden**; Settlement Breakdown shows only pairs involving the filtered members
- Unicode arrows replaced with ASCII (`/`, `pays`, `owes`, `All settled`) — jsPDF default font doesn't support Unicode symbols

### Other
- **Edit group members**: add new members; can't remove a member who appears in any expense
- **Member filter in PDF**: OR logic — expense included if any selected split member appears in its splits
- **Session timestamps**: `createdAt` shown in session list and session header
- **Optional fields**: item name, date (per expense/transaction)
- **Copy row** (Advanced): duplicates paidBy, splitType, selectedMembers, itemName to a new row inserted below

## Data Shape (localStorage key: `splitease_data`)
```json
{
  "groups": [
    {
      "id": "...",
      "name": "Roommates",
      "members": [{ "id": "...", "name": "Alice" }],
      "sessions": [
        {
          "id": "...",
          "name": "Grocery Run",
          "date": "2026-06-01",
          "mode": "advanced",
          "createdAt": "2026-06-01T10:00:00.000Z",
          "expenses": [
            {
              "id": "...",
              "itemName": "Pizza",
              "totalAmount": 30,
              "paidBy": "<memberId>",
              "splitType": "equal",
              "splits": [{ "memberId": "...", "amount": 10 }],
              "date": "2026-06-01"
            }
          ]
        }
      ]
    }
  ]
}
```
For `splitType: "personal_shared"`, expense also has `sharedSplitType: "equal"|"custom"` and splits include `personal` and `shared` fields.

## Planned / Future
- Additional features to be determined by user
- React Native mobile adaptation planned after web version is complete
