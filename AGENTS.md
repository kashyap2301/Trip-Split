# Trip split (solo hackathon, deadline 8 Dec 2026 18:00 IST)

Stack: Next.js 14 App Router, TypeScript, Tailwind, Supabase (Postgres, Auth, Realtime), Recharts, Vercel.
Design: PNGs in /design are the source of truth. Match them. Do not redesign.
Tokens: bg #FFFCF7, cream #F2E3C6, tan #D9A066, sage #7F9C7A, teal #3F6B6B, text #20394A, red #B5523B. Font Inter. Cards 16px radius, underline inputs, tan wave header.

Rules:
- Money = integer paise. Split/settlement = pure functions in /lib/logic with Vitest tests. Never use an LLM for money.
- A member is charged only for expenses between joined_at and left_at, unless Admin sets "Include anyway". Enforce on the server (SQL/RPC), not only in the UI.
- Equal split uses largest-remainder so shares sum exactly.
- Settlement: match largest debtor to largest creditor repeatedly.
- No secrets in the repo. Env vars only. Keep .env.example updated.
- One task per run. - You cannot run code here. Write simple, careful code, add Vitest tests for logic, and never claim build or tests pass. CI checks them.
- Any component using useSearchParams must be wrapped in <Suspense>. Never create the Supabase client at module top level. Never leave a blank page on error: show an error card.
- Reply with a short summary, not full file contents.
- Always import project files with the "@/..." alias, never long "../../.." relative paths. Verify every import path and export name exists before finishing.

STATUS (update after each task):
- Done: UI polish pass — summary chart, layout, forms, and display formatting
- Next: Task 13.
