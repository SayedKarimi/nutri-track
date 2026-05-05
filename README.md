# nutri-track

An early prototype of a personal-tracking dashboard. Built with Next.js 16 and Supabase. Logs nutrition (with OpenFoodFacts lookup), hydration, steps, tasks, and finance.

This was where the idea started. I shelved it after a few weeks once the scope grew past what made sense for a single Next.js app — it became [LifeOS](https://github.com/SayedKarimi/lifeos), and eventually [Arc](https://github.com/SayedKarimi/arc).

## Stack

- **Framework:** Next.js 16, React 19, App Router
- **Backend:** Supabase (Postgres, Auth, SSR)
- **UI:** Radix UI primitives, Tailwind CSS v4, shadcn-style component layer
- **Theming:** next-themes (light/dark)
- **Food data:** OpenFoodFacts API for barcode lookups

## What's in it

- Nutrition logging with food search via OpenFoodFacts
- Hydration tracking with quick-add presets
- Steps, journal entries, tasks, daily milestones
- Finance store (income/expenses, goals)
- A clean component library built on Radix primitives

## Status

**Unfinished.** I moved on to [LifeOS](https://github.com/SayedKarimi/lifeos) (Next.js + Capacitor PWA) and then [Arc](https://github.com/SayedKarimi/arc) (native rewrite) — this repo is here as the starting point of that progression.
