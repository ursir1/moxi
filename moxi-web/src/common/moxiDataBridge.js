// Copyright (C) 2026 Moxi
// Real-time Decentralized Data Bridge for Moxi
// Bridges Stremio Core WASM localStorage state (library, addons, recent progress)
// with User's chosen decentralized storage (Local, Cloudflare KV, or Supabase).

const { getSyncConfig, getSyncId, pullRemoteSync, pushRemoteSync } = require('./moxiSync');
const { getMoxiUser } = require('./moxiAuth');

const SYNCED_KEYS = [
    'library',
    'library_recent',
    'profile',
    'moxi_profiles',
    'moxi_active_profile_id',
    'moxi_active_profile',
    'moxi_hero_items',
    'moxi_watched_ids',
    'search_history'
];

let pushTimer = null;
let isApplyingRemote = false;

function schedulePush(delay = 1800) {
    if (isApplyingRemote) return;
    const config = getSyncConfig();
    if (config.provider === 'local') return;

    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(async () => {
        try {
            const authUser = getMoxiUser();
            const syncId = (authUser && authUser.email) ? authUser.email : getSyncId();
            const snapshot = {};
            for (const key of SYNCED_KEYS) {
                const item = localStorage.getItem(key);
                if (item !== null) {
                    try {
                        snapshot[key] = JSON.parse(item);
                    } catch (_) {
                        snapshot[key] = item;
                    }
                }
            }
            await pushRemoteSync(syncId, snapshot);
        } catch (err) {
            console.warn('[moxiDataBridge] Push sync failed:', err);
        }
    }, delay);
}

function mergeAddons(localAddons = [], remoteAddons = []) {
    const map = new Map();
    for (const a of localAddons) {
        if (a && a.transportUrl) map.set(a.transportUrl, a);
    }
    for (const a of remoteAddons) {
        if (a && a.transportUrl) map.set(a.transportUrl, a);
    }
    return Array.from(map.values());
}

async function pullAndApplyRemote() {
    const config = getSyncConfig();
    if (config.provider === 'local') return false;

    const authUser = getMoxiUser();
    const syncId = (authUser && authUser.email) ? authUser.email : getSyncId();
    try {
        const remoteData = await pullRemoteSync(syncId);
        if (!remoteData || typeof remoteData !== 'object') return false;

        isApplyingRemote = true;
        try {
            for (const key of Object.keys(remoteData)) {
                if (!SYNCED_KEYS.includes(key)) continue;
                const remoteVal = remoteData[key];
                if (remoteVal === undefined || remoteVal === null) continue;

                if (key === 'profile') {
                    const localRaw = localStorage.getItem('profile');
                    let localProfile = {};
                    try { localProfile = localRaw ? JSON.parse(localRaw) : {}; } catch (_) {}
                    const remoteProfile = typeof remoteVal === 'string' ? JSON.parse(remoteVal) : remoteVal;
                    const mergedAddons = mergeAddons(localProfile.addons || [], remoteProfile.addons || []);
                    const merged = {
                        ...localProfile,
                        ...remoteProfile,
                        addons: mergedAddons,
                        settings: { ...(remoteProfile.settings || {}), ...(localProfile.settings || {}) }
                    };
                    localStorage.setItem('profile', JSON.stringify(merged));
                } else if (key === 'library') {
                    const localRaw = localStorage.getItem('library');
                    let localLib = {};
                    try { localLib = localRaw ? JSON.parse(localRaw) : {}; } catch (_) {}
                    const remoteLib = typeof remoteVal === 'string' ? JSON.parse(remoteVal) : remoteVal;
                    const merged = { ...remoteLib, ...localLib };
                    localStorage.setItem('library', JSON.stringify(merged));
                } else {
                    const serialized = typeof remoteVal === 'object' ? JSON.stringify(remoteVal) : String(remoteVal);
                    localStorage.setItem(key, serialized);
                }
            }
        } finally {
            isApplyingRemote = false;
        }
        return true;
    } catch (err) {
        console.warn('[moxiDataBridge] Pull sync failed:', err);
        return false;
    }
}

let bridgeInitialized = false;

function initMoxiDataBridge() {
    if (bridgeInitialized || typeof window === 'undefined') return;
    bridgeInitialized = true;

    // Pull remote data immediately
    pullAndApplyRemote();

    // Hook localStorage.setItem to capture changes made by WASM core, UI, and Moxi
    const originalSetItem = window.localStorage.setItem.bind(window.localStorage);
    window.localStorage.setItem = function (key, value) {
        originalSetItem(key, value);
        if (!isApplyingRemote && SYNCED_KEYS.includes(key)) {
            schedulePush();
        }
    };

    // Listen for storage events from other tabs
    window.addEventListener('storage', (event) => {
        if (!isApplyingRemote && SYNCED_KEYS.includes(event.key)) {
            schedulePush(3000);
        }
    });

    // Listen for manual sync triggers
    window.addEventListener('moxi-sync-changed', () => {
        pullAndApplyRemote();
    });

    // Listen for profile changes to push to cloud
    window.addEventListener('moxi-profile-changed', () => {
        if (!isApplyingRemote) {
            schedulePush(1000);
        }
    });

    // Listen for user auth change (log in / account switch)
    window.addEventListener('moxi-auth-changed', () => {
        pullAndApplyRemote();
    });
}

module.exports = {
    initMoxiDataBridge,
    pullAndApplyRemote,
    schedulePush,
    SYNCED_KEYS
};
