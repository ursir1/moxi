// Copyright (C) 2026 Moxi
const React = require('react');

const SPOTLIGHT_STORAGE_KEY = 'moxi_spotlight_requests';
const SPOTLIGHT_EVENT = 'moxi-spotlight-changed';
const MAX_SPOTLIGHT_CATALOGS = 10;

const memoryCache = new Map();

function getCatalogKey(req) {
    if (!req || !req.path) return '';
    const base = String(req.base || '').replace(/\/manifest\.json\/?$/i, '').replace(/\/+$/, '').toLowerCase();
    const type = String(req.path.type || '').toLowerCase();
    const id = String(req.path.id || '').toLowerCase();
    const extra = Array.isArray(req.path.extra)
        ? req.path.extra.map(([k, v]) => `${k}=${v}`).sort().join('&').toLowerCase()
        : '';
    return `${base}::${type}::${id}::${extra}`;
}

function getStoredSpotlightRequests() {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(SPOTLIGHT_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.slice(0, MAX_SPOTLIGHT_CATALOGS) : [];
    } catch (_e) {
        return [];
    }
}

function setStoredSpotlightRequests(requests) {
    if (typeof window === 'undefined') return;
    try {
        if (!Array.isArray(requests) || requests.length === 0) {
            localStorage.removeItem(SPOTLIGHT_STORAGE_KEY);
        } else {
            localStorage.setItem(SPOTLIGHT_STORAGE_KEY, JSON.stringify(requests.slice(0, MAX_SPOTLIGHT_CATALOGS)));
        }
        window.dispatchEvent(new CustomEvent(SPOTLIGHT_EVENT));
    } catch (_e) {
        // ignore storage quota errors
    }
}

function buildCatalogUrl(req) {
    if (!req || !req.base || !req.path) return null;
    const base = String(req.base).replace(/\/manifest\.json\/?$/i, '').replace(/\/+$/, '');
    const type = encodeURIComponent(req.path.type || 'movie');
    const id = encodeURIComponent(req.path.id || 'top');
    const extra = Array.isArray(req.path.extra) && req.path.extra.length > 0
        ? '/' + req.path.extra.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&')
        : '';
    return `${base}/catalog/${type}/${id}${extra}.json`;
}

function upgradeBackgroundResolution(url) {
    if (typeof url !== 'string' || !url) return url;
    // 1. Metahub: upgrade /background/medium/ or /background/small/ to /background/large/ (1080p Full HD)
    if (url.includes('images.metahub.space/background/') || url.includes('live.metahub.space/background/')) {
        return url.replace(/\/background\/(?:medium|small)\//, '/background/large/');
    }
    // 2. TMDB: upgrade w500, w780, w1280 to original
    if (url.includes('image.tmdb.org/t/p/')) {
        return url.replace(/\/t\/p\/(?:w500|w780|w1280)\//, '/t/p/original/');
    }
    return url;
}

function normalizeSpotlightItem(meta) {
    if (!meta || !meta.id) return null;
    const type = meta.type || 'movie';
    const id = meta.id;
    const detailsPath = `#/metadetails/${encodeURIComponent(type)}/${encodeURIComponent(id)}`;
    return {
        id,
        type,
        name: meta.name || '',
        description: meta.description || '',
        logo: meta.logo || null,
        background: upgradeBackgroundResolution(meta.background) || null,
        poster: meta.poster || null,
        posterShape: meta.posterShape || 'poster',
        releaseInfo: meta.releaseInfo || (meta.year ? String(meta.year) : null),
        runtime: meta.runtime || null,
        released: meta.released ? new Date(meta.released) : null,
        trailerStreams: Array.isArray(meta.trailerStreams) ? meta.trailerStreams : [],
        links: Array.isArray(meta.links) ? meta.links : (Array.isArray(meta.genres) ? meta.genres.map((g) => ({ name: g, category: 'Genres', url: `stremio:///search?search=${encodeURIComponent(g)}` })) : []),
        behaviorHints: meta.behaviorHints || {},
        inLibrary: false,
        watched: false,
        deepLinks: {
            metaDetailsVideos: detailsPath,
            metaDetailsStreams: detailsPath,
            player: detailsPath,
            ...(meta.deepLinks || {})
        }
    };
}

function getDailyRotationOffset(catalogKey = '') {
    const today = new Date();
    // Daily seed changes every day at midnight local time
    const startOfYear = new Date(today.getFullYear(), 0, 1);
    const dayOfYear = Math.floor((today - startOfYear) / (1000 * 60 * 60 * 24));
    let hash = dayOfYear * 31;
    const str = String(catalogKey || 'default');
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash) + str.charCodeAt(i);
        hash |= 0;
    }
    return Math.abs(hash);
}

async function fetchExtraCatalogMetas(req) {
    const key = getCatalogKey(req);
    if (!key) return [];
    if (memoryCache.has(key)) return memoryCache.get(key);
    const url = buildCatalogUrl(req);
    if (!url) return [];
    try {
        const res = await fetch(url);
        if (!res.ok) return [];
        const data = await res.json();
        const metas = Array.isArray(data?.metas) ? data.metas : [];
        const normalized = metas
            .filter((m) => m && typeof m.background === 'string' && m.background.length > 0)
            .map(normalizeSpotlightItem)
            .filter(Boolean)
            .slice(0, 20); // Keep up to 20 items per catalog for rich daily variety
        memoryCache.set(key, normalized);
        return normalized;
    } catch (_e) {
        return [];
    }
}

function useExtraSpotlightItems() {
    const [extraItems, setExtraItems] = React.useState([]);
    const [version, setVersion] = React.useState(0);

    React.useEffect(() => {
        const onUpdate = () => setVersion((v) => v + 1);
        window.addEventListener(SPOTLIGHT_EVENT, onUpdate);
        window.addEventListener('storage', onUpdate);
        return () => {
            window.removeEventListener(SPOTLIGHT_EVENT, onUpdate);
            window.removeEventListener('storage', onUpdate);
        };
    }, []);

    React.useEffect(() => {
        let cancelled = false;
        const stored = getStoredSpotlightRequests();
        const extraReqs = stored.slice(3);
        if (extraReqs.length === 0) {
            setExtraItems([]);
            return undefined;
        }
        Promise.all(extraReqs.map(fetchExtraCatalogMetas)).then((lists) => {
            if (cancelled) return;
            const merged = [];
            const seen = new Set();
            // Rotate each catalog's list by its daily offset so a fresh movie is at index 0 every day
            const rotatedLists = lists.map((items, idx) => {
                if (!Array.isArray(items) || items.length <= 1) return items || [];
                const reqKey = extraReqs[idx] ? getCatalogKey(extraReqs[idx]) : String(idx);
                const offset = getDailyRotationOffset(reqKey) % items.length;
                return [...items.slice(offset), ...items.slice(0, offset)];
            });
            const maxLen = Math.max(0, ...rotatedLists.map((l) => (Array.isArray(l) ? l.length : 0)));
            for (let i = 0; i < maxLen; i++) {
                rotatedLists.forEach((items) => {
                    const item = items[i];
                    if (item?.id && !seen.has(item.id)) {
                        seen.add(item.id);
                        merged.push(item);
                    }
                });
            }
            setExtraItems(merged);
        }).catch((err) => {
            console.warn('[useExtraSpotlightItems] fetch error:', err);
        });
        return () => { cancelled = true; };
    }, [version]);

    return extraItems;
}

module.exports = {
    MAX_SPOTLIGHT_CATALOGS,
    getCatalogKey,
    getDailyRotationOffset,
    upgradeBackgroundResolution,
    getStoredSpotlightRequests,
    setStoredSpotlightRequests,
    useExtraSpotlightItems
};
