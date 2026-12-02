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
    'moxi_spotlight_requests',
    'search_history'
];

function isSyncedKey(key) {
    if (!key || typeof key !== 'string') return false;
    return SYNCED_KEYS.includes(key) ||
        key.startsWith('moxi_profile_watched_') ||
        key.startsWith('moxi_hero_');
}

let pushTimer = null;
let isApplyingRemote = false;

function showSyncError(msg) {
    if (typeof document === 'undefined') return;
    try {
        const el = document.createElement('div');
        el.textContent = 'Moxi Sync Error: ' + msg;
        el.style.cssText = 'position:fixed;bottom:16px;right:16px;z-index:99999;background:#b91c1c;color:#fff;padding:10px 14px;border-radius:8px;font:13px/1.4 sans-serif;box-shadow:0 4px 12px rgba(0,0,0,0.4);max-width:360px;';
        document.body.appendChild(el);
        setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 6000);
    } catch (_e) {}
}

function schedulePush(delay = 1500) {
    if (isApplyingRemote) return;
    const config = getSyncConfig();
    if (config.provider === 'local') return;

    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(async () => {
        try {
            const authUser = getMoxiUser();
            const syncId = (authUser && authUser.email) ? authUser.email : getSyncId();
            const snapshot = {};
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && isSyncedKey(key)) {
                    const item = localStorage.getItem(key);
                    if (item !== null) {
                        try {
                            snapshot[key] = JSON.parse(item);
                        } catch (_) {
                            snapshot[key] = item;
                        }
                    }
                }
            }
            if (Object.keys(snapshot).length > 0) {
                const ok = await pushRemoteSync(syncId, snapshot);
                if (!ok) {
                    showSyncError('Cloudflare/Supabase rejected push (check size or network)');
                }
            }
        } catch (err) {
            console.warn('[moxiDataBridge] Push sync failed:', err);
            showSyncError(err?.message || 'Push failed');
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
        let coreDataChanged = false;
        try {
            for (const key of Object.keys(remoteData)) {
                if (!isSyncedKey(key)) continue;
                const remoteVal = remoteData[key];
                if (remoteVal === undefined || remoteVal === null) continue;

                if (key === 'profile') {
                    const localRaw = localStorage.getItem('profile');
                    let localProfile = {};
                    try { localProfile = localRaw ? JSON.parse(localRaw) : {}; } catch (_) {}
                    const remoteProfile = typeof remoteVal === 'string' ? JSON.parse(remoteVal) : remoteVal;
                    const resolvedAddons = Array.isArray(remoteProfile.addons)
                        ? remoteProfile.addons
                        : (localProfile.addons || []);
                    const merged = {
                        ...localProfile,
                        ...remoteProfile,
                        addons: resolvedAddons,
                        settings: { ...(remoteProfile.settings || {}), ...(localProfile.settings || {}) }
                    };
                    const nextRaw = JSON.stringify(merged);
                    if (localRaw !== nextRaw) {
                        coreDataChanged = true;
                    }
                    localStorage.setItem('profile', nextRaw);
                } else if (key === 'library') {
                    const localRaw = localStorage.getItem('library');
                    let localLib = {};
                    try { localLib = localRaw ? JSON.parse(localRaw) : {}; } catch (_) {}
                    const remoteLib = typeof remoteVal === 'string' ? JSON.parse(remoteVal) : remoteVal;
                    const merged = { ...remoteLib, ...localLib };
                    const nextRaw = JSON.stringify(merged);
                    if (localRaw !== nextRaw) {
                        coreDataChanged = true;
                    }
                    localStorage.setItem('library', nextRaw);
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

    // Hook Storage.prototype.setItem and localStorage.setItem to capture all changes made by WASM, UI, and Moxi
    try {
        if (typeof Storage !== 'undefined' && Storage.prototype && Storage.prototype.setItem) {
            const originalStorageSetItem = Storage.prototype.setItem;
            Storage.prototype.setItem = function (key, value) {
                originalStorageSetItem.apply(this, arguments);
                if (this === window.localStorage && !isApplyingRemote && isSyncedKey(key)) {
                    schedulePush();
                }
            };
        }
    } catch (_e) {}

    const originalSetItem = window.localStorage.setItem.bind(window.localStorage);
    window.localStorage.setItem = function (key, value) {
        originalSetItem(key, value);
        if (!isApplyingRemote && isSyncedKey(key)) {
            schedulePush();
        }
    };

    // Listen for storage events from other tabs
    window.addEventListener('storage', (event) => {
        if (!isApplyingRemote && isSyncedKey(event.key)) {
            schedulePush(2000);
        }
    });

    // Listen for manual sync triggers
    window.addEventListener('moxi-sync-changed', () => {
        pullAndApplyRemote();
    });

    // Listen for profile changes to push to cloud
    window.addEventListener('moxi-profile-changed', () => {
        if (!isApplyingRemote) {
            schedulePush(500);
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
