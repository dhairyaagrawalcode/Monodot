<div align="center">
  <img src="./public/monodot-logo-circle.png" alt="Monodot" width="76" height="76" />
  <h1>Monodot</h1>
  <p><strong>Your daily AI practice partner for Codeforces.</strong></p>
  <p>
    Know exactly what to solve today — mood-calibrated problem sets, interactive post-contest coaching, a visual Beginner CP Roadmap, deep analytics, and an in-app Code Lab with AI complexity optimization.
  </p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-16.5-09090B?style=flat-square&logo=next.js&logoColor=white" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/TypeScript-5-09090B?style=flat-square&logo=typescript&logoColor=38BDF8" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Gemini-3.5%20Flash%20Lite-09090B?style=flat-square&logo=google&logoColor=white" alt="Gemini AI" />
    <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-09090B?style=flat-square&logo=supabase&logoColor=10B981" alt="Supabase" />
    <img src="https://img.shields.io/badge/CodeMirror-6%20IDE-09090B?style=flat-square&logo=codemirror&logoColor=white" alt="CodeMirror 6" />
  </p>
</div>

---

## Why Monodot

Most competitive programmers — especially 1st and 2nd year college students — quit Codeforces within weeks because of four friction points: staring at 9,000+ problems without knowing what to solve next, getting crushed in Div. 3/4 rounds without understanding why, breaking streaks during exams, and never learning how to optimize their accepted solutions.

**Monodot** turns your live Codeforces history into a focused, zero-clutter daily training loop.

---

## Core Features

### 1. Today — AI Daily Coach (`/coach`)
- **Personalized Problem Picking**: Recommends fresh, unsolved Codeforces problems tailored to your real rating, target rank, weak tags, and mood — deduplicating problem families (`A1`/`A2`) and skipping everything you've already solved.
- **Interactive Post-Contest Coaching**: Pulls the exact problem(s) you missed in your latest round, diagnoses the conceptual trap without spoiling code, and asks guiding questions so you can solve it interactively.
- **Dynamic Study Guides & Videos**: Dynamically matches YouTube walkthroughs and written guides (`USACO Guide`, `CP-Algorithms`, `Codeforces EDU`) to your exact rating tier and struggle.
- **Dynamic Trending Prompts**: Quick-fill chips combine your own missed contest / weak topic with what learners across Monodot are asking most.
- **Daily Clean Slate**: Resets fresh every midnight in your chosen timezone, with a built-in **Spoiler Shield** (`Hide tags`) and 3-step non-spoiler hints + stopwatch per problem.

### 2. Beginner CP Roadmap (`/roadmap`)
- **Interactive Visual Skill-Tree Flowchart**: 14 connected topic nodes spanning `0 → 1900` rating (`Newbie → Pupil → Specialist → Expert → Candidate Master`) linked by curved prerequisite paths that illuminate in emerald as you master topics.
- **Topic Guide Drawer**: Click any node for key concepts, curated YouTube playlists/videos, official documentation, starter Codeforces problems linked directly into the Code Lab, progress tracking, and a 1-click **"Ask Monodot Coach"** handoff.

### 3. Split-Screen Coding Workspace & Solved Code Lab (`/solve/[id]` & `/solved`)
- **Inline Problem Statements**: Curated full statements + examples (with 1-click Copy Input) for classic roadmap problems, plus cached AI-formatted summaries and direct official Codeforces links.
- **CodeMirror 6 Obsidian IDE**: True AST syntax highlighting for **C++20, Python 3, Java, and Rust**, line numbers, smart 4-space auto-indent, adjustable font size, minimal starter templates, and per-problem auto-save.
- **Live Verdict Watcher & Accepted Celebration**: Clicking **Submit** copies your code, opens Codeforces Submit for that problem, polls the official `user.status` API for your live verdict, and fires a **Party Popper confetti celebration** on `Accepted (OK)`.
- **"Optimize It" AI Code Reviewer**: Reviews your code's time & space complexity (`O(N²) → O(N log N)`), explains concrete algorithmic and STL/language upgrades, and generates clean contest-ready code you can apply in 1 click.

### 4. My Progress Analytics (`/analysis`)
- **5 Dedicated Tabs**: `Overview`, `Contests`, `Topics`, `Speed & Verdicts`, and `Goal Roadmap`.
- **Unique Accepted Problems Heatmap**: True 53-week GitHub/Codeforces-style calendar tracking unique Accepted problems per day, active days, best single day, and true consecutive streaks.
- **Deep Telemetry**: Rating & estimated performance curve, problem difficulty distribution, topic balance radar, contest-by-contest breakdown, solve speed by index (`A–E`), and early-WA penalty impact.

### 5. Bookmarks, Settings & Support (`/upsolve`, `/settings`)
- **Manual Bookmarks**: Save any problem via URL/ID or 1-click bookmark buttons, attach personal notes, filter by `All / To Do / Solved ✓`, and jump straight into `/solve/[id]`.
- **Strict Codeforces Verification**: Verifies handle ownership via temporary profile token (`monodot-verify-xxxxxx`) using read-only public Codeforces APIs — no Codeforces password ever required.
- **Global Help & Support**: Built-in Bug/Feature Reporter persisted to Supabase Postgres, interactive FAQ, replayable 5-step spotlight tour, `⌘K` Command Palette, customizable drag-to-reorder sidebar, and **Buy Me a Coffee** support.

---

## Architecture & Performance

- **Web Platform**: Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4 + Framer Motion
- **In-App Code Lab**: CodeMirror 6 IDE (C++20, Python 3, Java, Rust) + Recharts telemetry
- **AI Coaching Engine**: Structured LLM coaching with per-user personalization, burst protection, and resilient fallback
- **Data & Caching**: Managed Postgres with Row-Level Security (RLS) and server-side sync caching over the official public Codeforces REST API

---

## Security & Privacy

- **No Codeforces Passwords**: Monodot only reads public Codeforces profile, contest, and submission data.
- **Verified Handle Ownership**: Account linking uses a temporary profile verification token (`monodot-verify-xxxxxx`) to prevent impersonation.
- **Zero Ads & Zero Paywalls**: Built to stay fast, focused, and accessible for college competitive programmers.

---

## License

**Proprietary & Confidential.**
All rights reserved © Monodot. Unauthorized copying, redistribution, or commercial use of this software or its source code is strictly prohibited.

---

## Contact

- **Support & Inquiries**: `usemonodot.dev@gmail.com`
