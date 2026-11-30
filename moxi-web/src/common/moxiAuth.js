// Copyright (C) 2026 Moxi
// Decentralized Multi-Account Auth System for Moxi (Cloudflare KV, Supabase & Local)

const { getSyncConfig, normalizeUrl } = require('./moxiSync');

const MOXI_AUTH_USER_KEY = 'moxi_auth_user';
const MOXI_AUTH_EVENT = 'moxi-auth-changed';

const DATA_KEYS = [
    'library',
    'library_recent',
    'profile',
    'moxi_profiles',
    'moxi_active_profile',
    'moxi_hero_items',
    'moxi_watched_ids',
    'search_history'
];

function getMoxiUser() {
    if (typeof window === 'undefined') return null;
    try {
        const raw = localStorage.getItem(MOXI_AUTH_USER_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch (_e) {
        return null;
    }
}

function isMoxiAuthenticated() {
    return getMoxiUser() !== null;
}

function applyUserData(data) {
    if (!data || typeof data !== 'object') return;
    try {
        for (const key of DATA_KEYS) {
            if (data[key] !== undefined && data[key] !== null) {
                const val = typeof data[key] === 'object' ? JSON.stringify(data[key]) : String(data[key]);
                localStorage.setItem(key, val);
            }
        }
    } catch (e) {
        console.warn('[moxiAuth] applyUserData error:', e);
    }
}

function clearUserData() {
    try {
        for (const key of DATA_KEYS) {
            localStorage.removeItem(key);
        }
    } catch (e) {
        console.warn('[moxiAuth] clearUserData error:', e);
    }
}

async function moxiRegister(email, password) {
    const cleanEmail = (email || '').toLowerCase().trim();
    if (!cleanEmail || !password || password.length < 4) {
        return { success: false, error: 'Please enter a valid email and a password (min 4 characters).' };
    }

    const config = getSyncConfig();

    if (config.provider === 'cloudflare' && config.cloudflareUrl) {
        const targetUrl = normalizeUrl(config.cloudflareUrl);
        try {
            const res = await fetch(targetUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'register', email: cleanEmail, password })
            });
            const rawText = await res.text();
            let json = {};
            try {
                json = rawText ? JSON.parse(rawText) : {};
            } catch (_) {
                json = { error: rawText || 'Cloudflare Worker returned an unexpected non-JSON response.' };
            }
            if (!res.ok || json.error) {
                return { success: false, error: json.error || (res.status === 404 ? `Worker not found at ${targetUrl}` : `Sign up failed (${res.status})`) };
            }
            clearUserData();
            const userObj = { email: cleanEmail, provider: 'cloudflare' };
            localStorage.setItem(MOXI_AUTH_USER_KEY, JSON.stringify(userObj));
            window.dispatchEvent(new CustomEvent(MOXI_AUTH_EVENT, { detail: userObj }));
            return { success: true, user: userObj };
        } catch (err) {
            return { success: false, error: 'Could not connect to your Cloudflare Worker: ' + err.message };
        }
    }

    if (config.provider === 'supabase' && config.supabaseUrl && config.supabaseKey) {
        try {
            const base = config.supabaseUrl.replace(/\/+$/, '');
            const res = await fetch(`${base}/auth/v1/signup`, {
                method: 'POST',
                headers: {
                    'apikey': config.supabaseKey,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email: cleanEmail, password })
            });
            const json = await res.json();
            if (!res.ok || json.error_description || json.msg) {
                return { success: false, error: json.error_description || json.msg || 'Supabase signup failed.' };
            }
            clearUserData();
            const userObj = { email: cleanEmail, token: json.access_token, provider: 'supabase' };
            localStorage.setItem(MOXI_AUTH_USER_KEY, JSON.stringify(userObj));
            window.dispatchEvent(new CustomEvent(MOXI_AUTH_EVENT, { detail: userObj }));
            return { success: true, user: userObj };
        } catch (err) {
            return { success: false, error: 'Could not connect to Supabase: ' + err.message };
        }
    }

    // Local Mode
    clearUserData();
    const userObj = { email: cleanEmail, provider: 'local' };
    localStorage.setItem(MOXI_AUTH_USER_KEY, JSON.stringify(userObj));
    window.dispatchEvent(new CustomEvent(MOXI_AUTH_EVENT, { detail: userObj }));
    return { success: true, user: userObj };
}

async function moxiLogin(email, password) {
    const cleanEmail = (email || '').toLowerCase().trim();
    if (!cleanEmail || !password) {
        return { success: false, error: 'Please enter your email and password.' };
    }

    const config = getSyncConfig();

    if (config.provider === 'cloudflare' && config.cloudflareUrl) {
        const targetUrl = normalizeUrl(config.cloudflareUrl);
        try {
            const res = await fetch(targetUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'login', email: cleanEmail, password })
            });
            const rawText = await res.text();
            let json = {};
            try {
                json = rawText ? JSON.parse(rawText) : {};
            } catch (_) {
                json = { error: rawText || 'Cloudflare Worker returned an unexpected non-JSON response.' };
            }
            if (!res.ok || json.error) {
                return { success: false, error: json.error || (res.status === 404 ? `Worker not found at ${targetUrl}` : `Login failed (${res.status})`) };
            }
            clearUserData();
            if (json.data) {
                applyUserData(json.data);
            }
            const userObj = { email: cleanEmail, provider: 'cloudflare' };
            localStorage.setItem(MOXI_AUTH_USER_KEY, JSON.stringify(userObj));
            window.dispatchEvent(new CustomEvent(MOXI_AUTH_EVENT, { detail: userObj }));
            return { success: true, user: userObj };
        } catch (err) {
            return { success: false, error: 'Could not connect to your Cloudflare Worker: ' + err.message };
        }
    }

    if (config.provider === 'supabase' && config.supabaseUrl && config.supabaseKey) {
        try {
            const base = config.supabaseUrl.replace(/\/+$/, '');
            const res = await fetch(`${base}/auth/v1/token?grant_type=password`, {
                method: 'POST',
                headers: {
                    'apikey': config.supabaseKey,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email: cleanEmail, password })
            });
            const json = await res.json();
            if (!res.ok || json.error_description) {
                return { success: false, error: json.error_description || 'Invalid email or password.' };
            }
            clearUserData();
            // Pull user's sync row
            try {
                const syncRes = await fetch(`${base}/rest/v1/moxi_sync?user_id=eq.${encodeURIComponent(cleanEmail)}&select=data`, {
                    headers: {
                        'apikey': config.supabaseKey,
                        'Authorization': `Bearer ${json.access_token || config.supabaseKey}`
                    }
                });
                if (syncRes.ok) {
                    const rows = await syncRes.json();
                    if (rows && rows[0]?.data) applyUserData(rows[0].data);
                }
            } catch (_) {}

            const userObj = { email: cleanEmail, token: json.access_token, provider: 'supabase' };
            localStorage.setItem(MOXI_AUTH_USER_KEY, JSON.stringify(userObj));
            window.dispatchEvent(new CustomEvent(MOXI_AUTH_EVENT, { detail: userObj }));
            return { success: true, user: userObj };
        } catch (err) {
            return { success: false, error: 'Could not connect to Supabase: ' + err.message };
        }
    }

    // Local Mode
    const userObj = { email: cleanEmail, provider: 'local' };
    localStorage.setItem(MOXI_AUTH_USER_KEY, JSON.stringify(userObj));
    window.dispatchEvent(new CustomEvent(MOXI_AUTH_EVENT, { detail: userObj }));
    return { success: true, user: userObj };
}

function moxiLogout() {
    if (typeof window === 'undefined') return;
    try {
        localStorage.removeItem(MOXI_AUTH_USER_KEY);
        clearUserData();
        window.dispatchEvent(new CustomEvent(MOXI_AUTH_EVENT, { detail: null }));
        window.location.hash = '#/intro';
    } catch (e) {
        console.warn('[moxiAuth] logout error:', e);
    }
}

function useMoxiAuth() {
    const React = require('react');
    const [user, setUser] = React.useState(() => getMoxiUser());

    React.useEffect(() => {
        const handler = (e) => setUser(e.detail !== undefined ? e.detail : getMoxiUser());
        window.addEventListener(MOXI_AUTH_EVENT, handler);
        return () => window.removeEventListener(MOXI_AUTH_EVENT, handler);
    }, []);

    return {
        user,
        isAuthenticated: user !== null,
        login: moxiLogin,
        register: moxiRegister,
        logout: moxiLogout
    };
}

module.exports = {
    getMoxiUser,
    isMoxiAuthenticated,
    moxiLogin,
    moxiRegister,
    moxiLogout,
    useMoxiAuth,
    MOXI_AUTH_EVENT
};
