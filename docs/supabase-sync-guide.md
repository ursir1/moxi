# 🚀 Moxi Supabase Database Sync Guide

Sync your Moxi profiles, heroes, and watch history across all your devices using your own **100% free personal Supabase project**.

---

## Why Supabase?
- **Full Database Control**: Dedicated Postgres database hosted for free in your own Supabase project.
- **Enhanced Auth**: Supports email, Facebook, Apple, and Google authentication natively.
- **Zero Lock-In**: You own the tables and can export your viewing history anytime.

---

## 3-Minute Setup Walkthrough

### Step 1: Create a Free Supabase Project
1. Go to [supabase.com](https://supabase.com) and sign in (or create a free account).
2. Click **New Project**.
3. Choose an organization, give your project a name (e.g. `moxi-cloud`), and set a database password.
4. Click **Create new project**.

---

### Step 2: Create the Moxi Sync Table
1. On the left sidebar, click the **SQL Editor** tab (the `>_` terminal icon).
2. Click **New query** and paste the following SQL command:

```sql
create table if not exists moxi_sync (
  user_id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable public read/write via API key
alter table moxi_sync enable row level security;

create policy "Allow all operations for anon"
  on moxi_sync
  for all
  using (true)
  with check (true);
```
3. Click **Run** (or `Ctrl+Enter`). You'll see *"Success. No rows returned"*.

---

### Step 3: Get Your API Credentials
1. In the left sidebar, click **Project Settings** (gear icon) → **API**.
2. Copy two values:
   - **Project URL** (e.g., `https://xyzcompany.supabase.co`)
   - **Project API Keys** → `anon` `public` key (starts with `eyJ...`)

---

### Step 4: Connect in Moxi
1. Open Moxi, select **🚀 Supabase Database**.
2. Paste your **Supabase Project URL** and **Anon API Key**.
3. Click **Continue to Login →**.

Done! Your Moxi library and watch history now sync securely to your own cloud database.
