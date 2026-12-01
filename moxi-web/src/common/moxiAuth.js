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
    'moxi_active_profile_id',
    'moxi_active_profile',
    'moxi_hero_items',
    'moxi_watched_ids',
    'moxi_spotlight_requests',
    'search_history'
];

function isDataKey(key) {
    if (!key || typeof key !== 'string') return false;
    return DATA_KEYS.includes(key) ||
        key.startsWith('moxi_profile_watched_') ||
        key.startsWith('moxi_hero_');
}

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
        for (const key of Object.keys(data)) {
            if (isDataKey(key) && data[key] !== undefined && data[key] !== null) {
                const val = typeof data[key] === 'object' ? JSON.stringify(data[key]) : String(data[key]);
                localStorage.setItem(key, val);
            }
        }
        window.dispatchEvent(new CustomEvent('moxi-profile-changed'));
    } catch (e) {
        console.warn('[moxiAuth] applyUserData error:', e);
    }
}

function clearUserData() {
    try {
        for (const key of DATA_KEYS) {
            localStorage.removeItem(key);
        }
        const dynamicKeys = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && (k.startsWith('moxi_profile_watched_') || k.startsWith('moxi_hero_'))) {
                dynamicKeys.push(k);
            }
        }
        for (const k of dynamicKeys) {
            localStorage.removeItem(k);
        }
        window.dispatchEvent(new CustomEvent('moxi-profile-changed'));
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
            const defaultName = cleanEmail.split('@')[0];
            const capitalName = defaultName.charAt(0).toUpperCase() + defaultName.slice(1);
            const initialProfiles = [
                {
                    id: 'prof_' + Date.now(),
                    name: capitalName,
                    avatar: 'luffy',
                    isKid: false,
                    isDefault: true,
                    isLocked: false
                }
            ];
            localStorage.setItem('moxi_profiles', JSON.stringify(initialProfiles));
            localStorage.setItem('moxi_active_profile_id', initialProfiles[0].id);

            // Save initial snapshot to cloud
            try {
                await fetch(targetUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        email: cleanEmail,
                        data: {
                            moxi_profiles: initialProfiles,
                            moxi_active_profile_id: initialProfiles[0].id
                        }
                    })
                });
            } catch (_) {}

            const userObj = { email: cleanEmail, provider: 'cloudflare' };
            localStorage.setItem(MOXI_AUTH_USER_KEY, JSON.stringify(userObj));
            window.dispatchEvent(new CustomEvent(MOXI_AUTH_EVENT, { detail: userObj }));
            window.dispatchEvent(new CustomEvent('moxi-profile-changed'));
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
    const defaultName = cleanEmail.includes('@') ? cleanEmail.split('@')[0] : cleanEmail;
    const capitalName = defaultName.charAt(0).toUpperCase() + defaultName.slice(1);
    const initialProfiles = [
        {
            id: 'prof_' + Date.now(),
            name: capitalName,
            avatar: 'luffy',
            isKid: false,
            isDefault: true,
            isLocked: false
        }
    ];
    localStorage.setItem('moxi_profiles', JSON.stringify(initialProfiles));
    localStorage.setItem('moxi_active_profile_id', initialProfiles[0].id);

    const userObj = { email: cleanEmail, provider: 'local' };
    localStorage.setItem(MOXI_AUTH_USER_KEY, JSON.stringify(userObj));
    window.dispatchEvent(new CustomEvent(MOXI_AUTH_EVENT, { detail: userObj }));
    window.dispatchEvent(new CustomEvent('moxi-profile-changed'));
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
