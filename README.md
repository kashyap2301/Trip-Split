# TripSplit

## Overview

TripSplit is a collaborative group-trip planner for multi-stop itineraries and fair expense settlement. It was built solo for the **GDG IIT Patna x Hack2Skill PromptWars** hackathon.

The app keeps the trip route, members, expenses, eligibility rules, balances, and settlement logic in one mobile-first workflow.

## Live demo

- URL: https://trip-split-sand.vercel.app

### Demo login

- Email: `demo@tripsplit.app`
- Password: `DemoPass123`
- Demo trip: **Udaipur Weekend**
- Join code: `RJ4K9X`
- Closed demo copy: **Udaipur Weekend — Closed**

## Features

### Core workflow

- Create a trip with origin, destination, dates, and currency.
- Join with a six-character join code or invite link.
- Admin and Member roles.
- Late-joiner and early-leaver handling for expense eligibility.
- Multi-stop route with add, edit, delete, reorder, insert-between, notes, and travel modes.
- Expenses with equal and exact splits.
- Fixed/prebooked costs.
- Live balance calculation from expenses, shares, and paid settlements.
- Close a trip and prevent further active-trip changes.
- Pure money logic for largest-remainder rounding and minimal-transaction settlement.

### Not yet exposed in the current UI

The underlying settlement logic supports deterministic debt simplification, but these evaluator-requested screens are not currently exposed as complete UI workflows:

- Summary charts.
- Marking a settlement as paid.
- Downloading a trip summary.

These are intentionally called out rather than presented as working features.

## Tech stack

- Next.js 14 App Router
- TypeScript
- Tailwind CSS
- Supabase Postgres, Auth, and Row Level Security
- Recharts is part of the intended stack, but charts are not currently wired into the deployed UI.
- Vitest
- Vercel

## How the late-joiner rule works

A member is eligible for an expense when:

```text
joined_at <= expense_time
AND (left_at IS NULL OR expense_time < left_at)
```

The Add Expense screen uses the same rule to select eligible members. An admin can explicitly enable **Include anyway** for an ineligible member. The server enforces the rule again in the `add_expense` SQL function, so the UI is not the security boundary.

## How rounding works

All amounts are stored as integer paise. Equal splits use the largest-remainder method:

1. Divide the total paise by the number of selected members.
2. Give every member the floor amount.
3. Give the first remaining paise, in ascending member-id order, to the first members.

Shares always sum exactly to the original amount.

## How settlement works

Balances are computed as:

```text
total paid - total share
```

Recorded paid settlements are applied to those balances. The settlement algorithm sorts debtors and creditors by descending amount, matches the largest debtor to the largest creditor, and repeats until all balances are zero. It produces at most (n-1) payments, and circular debts cancel out.

## Edge cases handled

1. **Late joiner:** the member is excluded when `joined_at` is after the expense timestamp.
2. **Early leaver:** the member is excluded when the expense timestamp is at or after `left_at).
3. **Boundary timestamps:** joining exactly at the expense time is eligible; leaving exactly at the expense time is not.
4. **Partial split:** only selected members receive shares and affect the expense.
5. **Payer included:** the payer's net is their payment minus their own share.
6. **Equal-split rounding:** largest remainder assigns leftover paise deterministically and preserves the total.
7. **Exact split mismatch:** saving is blocked until exact shares sum to the amount; negative shares are rejected by validation.
8. **Already-paid settlements:** paid settlement rows reduce the remaining balances.
9. **Circular debts:** equal circular obligations simplify to zero payments.

## Extra features

Implemented in the current app:

- Copy join codes and share invite links, with clipboard fallback.
- Mobile-first loading skeletons and friendly error cards with retry actions.
- Route edit conflict handling with a refresh notice when another update wins.
- Session-based login, signup, demo-login wiring, and sign out.
- Route, expense, balance, and member data refresh when the browser regains focus.

## Setup

1. Clone the repository and enter it:

   ```bash
   git clone <REPOSITORY_URL>
   cd Trip-Split
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy the environment template and fill in the Supabase project values:

   ```bash
   cp .env.example .env.local
   ```

4. In the Supabase SQL editor, run these files once and in order:

   - `supabase/schema.sql`
   - `supabase/rules.sql`

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Run the test command when you want to check the pure logic suite:

   ```bash
   npm test
   ```

## Environment variables

The repository contains an empty-value template in `.env.example`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_DEMO_EMAIL=
NEXT_PUBLIC_DEMO_PASSWORD=
```

Never commit `.env.local` or any real Supabase credentials.

## Open-source libraries used

- [Next.js](https://nextjs.org/)
- [React](https://react.dev/)
- [Supabase JavaScript client](https://github.com/supabase/supabase-js)
- [Tailwind CSS](https://tailwindcss.com/)
- [Lucide React](https://lucide.dev/)
- [Vitest](https://vitest.dev/)

## Screenshots

The design references are kept in `/design`:

### Authentication and trip entry

![Login](design/login.png)
![Sign up](design/signup.png)
![My trips](design/my-trips.png)
![My trips empty](design/my-trips-empty.png)
![Create trip](design/create-trip.png)
![Join trip](design/join-trip.png)

### Route

![Trip overview route](design/trip-overview-route.png)
![Add stop](design/add-stop.png)
![Edit stop](design/edit-stop.png)
![Change travel mode](design/change-travel-mode.png)

### Expenses and balances

![Expenses](design/expenses.png)
![Expenses empty](design/expenses-empty.png)
![Add expense equal](design/add-expense-equal.png)
![Add expense exact](design/add-expense-exact.png)
![Balances](design/balances.png)
