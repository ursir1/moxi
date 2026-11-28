// Copyright (C) 2017-2026 Smart code 203358507

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCore } from 'stremio/core';
import {
    MAX_SPOTLIGHT_CATALOGS,
    getCatalogKey,
    getStoredSpotlightRequests,
    setStoredSpotlightRequests
} from 'stremio/common/moxiSpotlight';

export const MAX_CATALOGS = MAX_SPOTLIGHT_CATALOGS;

const NUDGE_DURATION = 2400;

export type Nudge = {
    id: number,
    keepOne: boolean,
};

const useBoardSpotlight = (profile: Profile, catalogs: BoardCatalog[]) => {
    const core = useCore();
    const spotlight = profile.settings.boardSpotlight;
    const [nudge, setNudge] = useState<Nudge | null>(null);
    const [storedReqs, setStoredReqs] = useState(getStoredSpotlightRequests);

    const mergedCatalogs = useMemo(() => {
        if (storedReqs.length <= 3) return catalogs;
        const indexMap = new Map<string, number>();
        storedReqs.forEach((req, idx) => {
            indexMap.set(getCatalogKey(req), idx);
        });
        return catalogs.map((catalog) => {
            const idx = indexMap.get(getCatalogKey(catalog.request));
            return {
                ...catalog,
                selected: idx !== undefined ? idx : null,
            };
        });
    }, [catalogs, storedReqs]);

    const picks = useMemo(() => {
        return mergedCatalogs
            .filter(({ selected }) => selected !== null)
            .sort((a, b) => (a.selected ?? 0) - (b.selected ?? 0));
    }, [mergedCatalogs]);

    const isDefault = useMemo(() => {
        const defaults = catalogs.filter((catalog) => catalog.default);
        return picks.length === defaults.length && picks.every((pick, index) => getCatalogKey(pick.request) === getCatalogKey(defaults[index].request));
    }, [catalogs, picks]);

    useEffect(() => {
        if (nudge !== null) {
            const timeout = setTimeout(() => setNudge(null), NUDGE_DURATION);
            return () => clearTimeout(timeout);
        }
    }, [nudge]);

    const update = useCallback((changes: Partial<BoardSpotlight>) => {
        core.transport.dispatch({
            action: 'Ctx',
            args: {
                action: 'UpdateSettings',
                args: {
                    ...profile.settings,
                    boardSpotlight: {
                        ...profile.settings.boardSpotlight,
                        ...changes,
                    },
                },
            },
        });
    }, [profile.settings, core.transport]);

    const applyCatalogRequests = useCallback((nextRequests: typeof spotlight.catalogs) => {
        const capped = nextRequests.slice(0, MAX_CATALOGS);
        const extraToStore = capped.length > 3 ? capped : [];
        setStoredSpotlightRequests(extraToStore);
        setStoredReqs(extraToStore);
        update({ catalogs: capped.slice(0, 3) });
    }, [update]);

    const toggleEnabled = useCallback(() => update({ enabled: !spotlight.enabled }), [spotlight.enabled, update]);
    const toggleCatalogRows = useCallback(() => update({ showCatalogRows: !spotlight.showCatalogRows }), [spotlight.showCatalogRows, update]);
    const reset = useCallback(() => {
        setNudge(null);
        setStoredSpotlightRequests([]);
        setStoredReqs([]);
        update({ catalogs: [] });
    }, [update]);

    const remove = useCallback((catalog: BoardCatalog) => {
        setNudge(null);
        const targetKey = getCatalogKey(catalog.request);
        const next = picks.filter((pick) => getCatalogKey(pick.request) !== targetKey).map(({ request }) => request);
        applyCatalogRequests(next);
    }, [picks, applyCatalogRequests]);

    const toggle = useCallback((catalog: BoardCatalog) => {
        if (catalog.selected === null && picks.length < MAX_CATALOGS) {
            setNudge(null);
            applyCatalogRequests([...picks, catalog].map(({ request }) => request));
        } else if (catalog.selected !== null && picks.length > 1) {
            remove(catalog);
        } else {
            setNudge((nudge) => ({ id: (nudge?.id ?? 0) + 1, keepOne: catalog.selected !== null }));
        }
    }, [picks, applyCatalogRequests, remove]);

    return {
        enabled: spotlight.enabled,
        showCatalogRows: spotlight.showCatalogRows,
        mergedCatalogs,
        picks,
        isDefault,
        nudge,
        toggleEnabled,
        toggleCatalogRows,
        toggle,
        remove,
        reset,
    };
};

export default useBoardSpotlight;
