// Copyright (C) 2026 Moxi
const React = require('react');

const SPOTLIGHT_STORAGE_KEY = 'moxi_spotlight_requests';
const SPOTLIGHT_EVENT = 'moxi-spotlight-changed';
const MAX_SPOTLIGHT_CATALOGS = 10;

const memoryCache = new Map();

function getCatalogKey(req) {
    if (!req || !req.path) return '';
    return `${req.base || ''}::${req.path.type || ''}::${req.path.id || ''}`;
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
    return `${base}/catalog/${type}/${id}.json`;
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
        const withBg = metas
            .filter((m) => m && typeof m.background === 'string' && m.background.length > 0)
            .slice(0, 6);
        memoryCache.set(key, withBg);
        return withBg;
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
            lists.forEach((items) => {
                items.forEach((item) => {
                    if (item?.id && !seen.has(item.id)) {
                        seen.add(item.id);
                        merged.push(item);
                    }
                });
            });
            setExtraItems(merged);
        });
        return () => { cancelled = true; };
    }, [version]);

    return extraItems;
}

module.exports = {
    MAX_SPOTLIGHT_CATALOGS,
    getCatalogKey,
    getStoredSpotlightRequests,
    setStoredSpotlightRequests,
    useExtraSpotlightItems
};
