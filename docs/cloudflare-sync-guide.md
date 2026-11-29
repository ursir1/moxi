# ⚡ Moxi Cloudflare KV Sync Guide

Sync your Moxi profiles, heroes, avatars, and watch progress across all your devices (PC, Phone, TV) using a **100% free personal Cloudflare Worker & KV storage**.

---

## Why Cloudflare KV?
- **100% Private**: Your data is stored in your personal Cloudflare account, not on central company servers.
- **100% Free**: Cloudflare's free tier includes 100,000 reads and 1,000 writes every single day—far more than any household will ever need.
- **Instant Global Sync**: Powered by Cloudflare's global edge network.

---

## 3-Minute Setup Walkthrough

### Step 1: Create a Free KV Namespace
1. Log in to your [Cloudflare Dashboard](https://dash.cloudflare.com/).
2. On the left sidebar, navigate to **Storage & Databases** → **KV**.
3. Click **Create namespace**.
4. Set the **Namespace name** to:
   ```text
   MOXI_KV
   ```
5. Leave the **Data location** set to **Standard** (replicates globally for low-latency worldwide).
6. Click **Create**.

---

### Step 2: Create Your Sync Worker
1. In the left sidebar, navigate to **Compute (Workers)** → **Workers & Pages**.
2. Click **Create** → **Create Worker**.
3. Name it **`moxi-sync`** and click **Deploy**.
4. On the confirmation screen, click **Edit code**.

---

### Step 3: Paste the Sync Worker Code
Replace all starter code inside `worker.js` with this snippet:

```javascript
export default {
  async fetch(request, env) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
    };

    // Preflight check
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    // 1. GET: Fetch user's profiles and sync state
    if (request.method === 'GET') {
      const user = url.searchParams.get('user') || 'default_user';
      const stored = await env.MOXI_KV.get(user);
      return new Response(stored || JSON.stringify({ data: null }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 2. POST: Save user's profiles and sync state
    if (request.method === 'POST') {
      try {
        const body = await request.json();
        const user = body.user || 'default_user';
        await env.MOXI_KV.put(user, JSON.stringify(body));
        return new Response(JSON.stringify({ success: true }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    return new Response('Not Found', { status: 404, headers: corsHeaders });
  },
};
```
Click **Deploy** (top right).

---

### Step 4: Bind the KV Namespace to the Worker
1. Go back to your Worker dashboard page.
2. Click **Settings** → **Bindings** (or **Variables and Secrets** → **KV Namespace Bindings**).
3. Click **Add binding** → select **KV Namespace**.
4. Set **Variable name** to exactly:
   ```text
   MOXI_KV
   ```
5. Select your **`MOXI_KV`** namespace from the dropdown.
6. Click **Save and Deploy**.

---

### Step 5: Connect in Moxi
1. Copy your Worker's URL (shown at the top of your worker page, e.g. `https://moxi-sync.<your-name>.workers.dev`).
2. Open Moxi, select **⚡ Cloudflare KV Sync**, and paste your URL.
3. Click **Continue to Login →**.

Done! Your Moxi library and watch history now sync instantly and privately.
