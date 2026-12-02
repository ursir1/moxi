// Copyright (C) 2026 Moxi
// Decentralized, Privacy-First Sync Engine for Moxi

const SYNC_SETUP_KEY = 'moxi_setup_completed';
const SYNC_PROVIDER_KEY = 'moxi_sync_provider';
const SYNC_CF_URL_KEY = 'moxi_cloudflare_url';
const SYNC_SB_URL_KEY = 'moxi_supabase_url';
const SYNC_SB_KEY_KEY = 'moxi_supabase_key';
const SYNC_ID_KEY = 'moxi_sync_id';
const SYNC_EVENT = 'moxi-sync-changed';

function getSyncId() {
    if (typeof window === 'undefined') return 'default_user';
    try {
        let id = localStorage.getItem(SYNC_ID_KEY);
        if (!id || !id.trim()) {
            id = 'default_user';
            localStorage.setItem(SYNC_ID_KEY, id);
        }
        return id.trim();
    } catch (_e) {
        return 'default_user';
    }
}

function isSetupCompleted() {
    if (typeof window === 'undefined') return true;
    try {
        return localStorage.getItem(SYNC_SETUP_KEY) === 'true';
    } catch (_e) {
        return true;
    }
}

function setSetupCompleted(completed = true) {
    if (typeof window === 'undefined') return;
    try {
        localStorage.setItem(SYNC_SETUP_KEY, completed ? 'true' : 'false');
        window.dispatchEvent(new CustomEvent(SYNC_EVENT));
    } catch (_e) {}
}

function getSyncConfig() {
    if (typeof window === 'undefined') {
        return { provider: 'local', cloudflareUrl: '', supabaseUrl: '', supabaseKey: '', syncId: 'default_user' };
    }
    return {
        provider: localStorage.getItem(SYNC_PROVIDER_KEY) || 'local',
        cloudflareUrl: localStorage.getItem(SYNC_CF_URL_KEY) || '',
        supabaseUrl: localStorage.getItem(SYNC_SB_URL_KEY) || '',
        supabaseKey: localStorage.getItem(SYNC_SB_KEY_KEY) || '',
        syncId: getSyncId()
    };
}

function normalizeUrl(url) {
    if (!url || !url.trim()) return '';
    let clean = url.trim();
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
        clean = 'https://' + clean;
    }
    return clean.replace(/\/+$/, '');
}

function saveSyncConfig({ provider = 'local', cloudflareUrl = '', supabaseUrl = '', supabaseKey = '', syncId = '' }) {
    if (typeof window === 'undefined') return;
    try {
        localStorage.setItem(SYNC_PROVIDER_KEY, provider);
        localStorage.setItem(SYNC_CF_URL_KEY, normalizeUrl(cloudflareUrl));
        localStorage.setItem(SYNC_SB_URL_KEY, normalizeUrl(supabaseUrl));
        localStorage.setItem(SYNC_SB_KEY_KEY, String(supabaseKey).trim());
        if (syncId && syncId.trim()) {
            localStorage.setItem(SYNC_ID_KEY, String(syncId).trim());
        }
        localStorage.setItem(SYNC_SETUP_KEY, 'true');
        window.dispatchEvent(new CustomEvent(SYNC_EVENT));
    } catch (_e) {}
}

async function pullRemoteSync(userId) {
    if (!userId) return null;
    const config = getSyncConfig();
    try {
        if (config.provider === 'cloudflare' && config.cloudflareUrl) {
            const url = new URL(config.cloudflareUrl);
            if (userId.includes('@')) {
                url.searchParams.set('email', userId);
            } else {
                url.searchParams.set('user', userId);
            }
            const res = await fetch(url.toString(), { method: 'GET', headers: { 'Accept': 'application/json' } });
            if (res.ok) {
                const json = await res.json();
                return json?.data || null;
            }
        } else if (config.provider === 'supabase' && config.supabaseUrl && config.supabaseKey) {
            const base = config.supabaseUrl.replace(/\/+$/, '');
            const url = `${base}/rest/v1/moxi_sync?user_id=eq.${encodeURIComponent(userId)}&select=data`;
            const res = await fetch(url, {
                method: 'GET',
                headers: {
                    'apikey': config.supabaseKey,
                    'Authorization': `Bearer ${config.supabaseKey}`,
                    'Accept': 'application/json'
                }
            });
            if (res.ok) {
                const rows = await res.json();
                if (Array.isArray(rows) && rows.length > 0) {
                    return rows[0]?.data || null;
                }
            }
        }
    } catch (err) {
        console.warn('[moxiSync] pull error:', err);
    }
    return null;
}

async function pushRemoteSync(userId, data) {
    if (!userId || !data) return false;
    const config = getSyncConfig();
    try {
        if (config.provider === 'cloudflare' && config.cloudflareUrl) {
            const body = userId.includes('@')
                ? { email: userId, data }
                : { user: userId, data };
            const res = await fetch(config.cloudflareUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
                keepalive: true
            });
            return res.ok;
        } else if (config.provider === 'supabase' && config.supabaseUrl && config.supabaseKey) {
            const base = config.supabaseUrl.replace(/\/+$/, '');
            const url = `${base}/rest/v1/moxi_sync`;
            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    'apikey': config.supabaseKey,
                    'Authorization': `Bearer ${config.supabaseKey}`,
                    'Content-Type': 'application/json',
                    'Prefer': 'resolution=merge-duplicates'
                },
                body: JSON.stringify({ user_id: userId, data, updated_at: new Date().toISOString() })
            });
            return res.ok;
        }
    } catch (err) {
        console.warn('[moxiSync] push error:', err);
    }
    return false;
}

module.exports = {
    isSetupCompleted,
    setSetupCompleted,
    getSyncConfig,
    saveSyncConfig,
    normalizeUrl,
    getSyncId,
    pullRemoteSync,
    pushRemoteSync
};
