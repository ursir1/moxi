// Copyright (C) 2017-2023 Smart code 203358507

const React = require('react');
const classnames = require('classnames');
const useTranslate = require('stremio/common/useTranslate');
const { default: useVisibleCatalogs } = require('stremio/common/useVisibleCatalogs');
const { useStreamingServer, useNotifications, withCoreSuspender, useProfile } = require('stremio/common');
const { ContinueWatchingItem, EventModal, LiveTvContinueWatchingItem, MainNavBars, MetaItem, MetaRow } = require('stremio/components');
const useBoard = require('./useBoard');
const useContinueWatchingPreview = require('./useContinueWatchingPreview');
const { default: useLiveTvContinueWatching } = require('./useLiveTvContinueWatching');
const { default: Spotlight, Placeholder: SpotlightPlaceholder } = require('./Spotlight');
const { default: useScrolledPast } = require('./Spotlight/useScrolledPast');
const styles = require('./styles');
const { default: StreamingServerWarning } = require('./StreamingServerWarning');
const { default: RemoteNotification } = require('stremio/components/RemoteNotification');
const { useMoxiProfile, getProfileWatchedIds, isKidSafeItem, isFamilySafeItem } = require('stremio/common/moxiProfiles');
const { useExtraSpotlightItems, getDailyRotationOffset } = require('stremio/common/moxiSpotlight');

class SpotlightErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }
    static getDerivedStateFromError() {
        return { hasError: true };
    }
    componentDidCatch(err) {
        console.warn('[Spotlight] Caught render error, falling back:', err);
    }
    render() {
        if (this.state.hasError) {
            return this.props.fallback || null;
        }
        return this.props.children;
    }
}

const THRESHOLD = 5;

const Board = () => {
    const t = useTranslate();
    const streamingServer = useStreamingServer();
    const continueWatchingPreview = useContinueWatchingPreview();
    const liveTvContinueWatching = useLiveTvContinueWatching();
    const [board, loadBoardRows] = useBoard();
    const notifications = useNotifications();
    const profile = useProfile();
    const { activeProfile } = useMoxiProfile();
    const profileContinueWatching = React.useMemo(() => {
        if (!continueWatchingPreview || !Array.isArray(continueWatchingPreview.items)) {
            return continueWatchingPreview;
        }
        const watchedSet = getProfileWatchedIds(activeProfile?.id);
        if (watchedSet.size > 0) {
            return {
                ...continueWatchingPreview,
                items: continueWatchingPreview.items.filter((item) => watchedSet.has(String(item._id || item.id)))
            };
        }
        if (activeProfile && !activeProfile.isDefault) {
            return {
                ...continueWatchingPreview,
                items: []
            };
        }
        return continueWatchingPreview;
    }, [continueWatchingPreview, activeProfile]);

    const liveTvCatalog = React.useMemo(() => ({
        items: (Array.isArray(liveTvContinueWatching.items) ? liveTvContinueWatching.items : [])
            .map((item) => ({ ...item, posterShape: 'landscape' })),
    }), [liveTvContinueWatching.items]);
    const isKid = !!activeProfile?.isKid || activeProfile?.id === 'prof_kids';
    const isFamily = activeProfile?.id === 'prof_family' || activeProfile?.name?.toLowerCase() === 'family';
    const MAX_BOARD_SPOTLIGHT = 10;
    const extraSpotlightItems = useExtraSpotlightItems();
    const spotlightItems = React.useMemo(() => {
        const base = board.spotlight?.type === 'Ready' && Array.isArray(board.spotlight.content) ? board.spotlight.content : [];
        const baseOffset = getDailyRotationOffset('base_spotlight');
        const rotatedBase = base.length > 1
            ? [...base.slice(baseOffset % base.length), ...base.slice(0, baseOffset % base.length)]
            : base;
        const raw = [];
        const seen = new Set();
        const baseQueue = [...rotatedBase];
        const extraQueue = [...extraSpotlightItems];

        while (raw.length < MAX_BOARD_SPOTLIGHT && (baseQueue.length > 0 || extraQueue.length > 0)) {
            if (baseQueue.length > 0) {
                const it = baseQueue.shift();
                if (it?.id && !seen.has(it.id)) {
                    seen.add(it.id);
                    raw.push(it);
                }
            }
            if (raw.length >= MAX_BOARD_SPOTLIGHT) break;
            if (extraQueue.length > 0) {
                const it = extraQueue.shift();
                if (it?.id && !seen.has(it.id)) {
                    seen.add(it.id);
                    raw.push(it);
                }
            }
        }
        if (isKid) {
            return raw.filter(isKidSafeItem);
        }
        if (isFamily) {
            return raw.filter(isFamilySafeItem);
        }
        return raw;
    }, [board.spotlight, extraSpotlightItems, isKid, isFamily]);
    const spotlightVisible = spotlightItems.length > 0 || board.spotlight?.type === 'Loading';
    const boardCatalogsOffset =
        (spotlightVisible ? 1 : 0) +
        (profileContinueWatching.items.length > 0 ? 1 : 0) +
        (liveTvCatalog.items.length > 0 ? 1 : 0);
    const showStreamingServerWarning = React.useMemo(() => {
        return streamingServer.settings !== null && streamingServer.settings.type === 'Err' && (
            isNaN(profile.settings.streamingServerWarningDismissed.getTime()) ||
            profile.settings.streamingServerWarningDismissed.getTime() < Date.now());
    }, [profile.settings, streamingServer.settings]);
    const filteredCatalogs = React.useMemo(() => {
        if (!Array.isArray(board.catalogs)) {
            return board.catalogs;
        }
        if (!isKid && !isFamily) {
            return board.catalogs;
        }
        const filterFn = isKid ? isKidSafeItem : isFamilySafeItem;
        return board.catalogs
            .map((catalog) => {
                if (catalog.content?.type === 'Ready' && Array.isArray(catalog.content.content)) {
                    const safeList = catalog.content.content.filter(filterFn);
                    return {
                        ...catalog,
                        content: {
                            ...catalog.content,
                            content: safeList
                        }
                    };
                }
                return catalog;
            })
            .filter((catalog) => {
                if (catalog.content?.type === 'Ready' && Array.isArray(catalog.content.content)) {
                    return catalog.content.content.length > 0;
                }
                return true;
            });
    }, [board.catalogs, isKid, isFamily]);
    const { catalogRows, scrollContainerRef, onScroll } = useVisibleCatalogs({
        catalogs: filteredCatalogs,
        loadRange: loadBoardRows,
        leadingRows: boardCatalogsOffset,
        preloadRows: THRESHOLD,
    });
    const spotlightSentinelRef = React.useRef(null);
    const scrolledPastSpotlight = useScrolledPast(spotlightSentinelRef, scrollContainerRef, spotlightItems.length > 0);
    return (
        <div className={styles['board-container']}>
            <EventModal />
            <RemoteNotification catalogs={filteredCatalogs} watching={profileContinueWatching.items} />
            <MainNavBars className={classnames(styles['board-content-container'], { [styles['with-spotlight']]: spotlightVisible, [styles['scrolled']]: scrolledPastSpotlight })} route={'board'}>
                <div ref={scrollContainerRef} className={styles['board-content']} onScroll={onScroll}>
                    <SpotlightErrorBoundary fallback={spotlightVisible ? <SpotlightPlaceholder className={styles['board-spotlight']} /> : null}>
                        {
                            spotlightItems.length > 0 ?
                                <Spotlight
                                    key={spotlightItems[0].id}
                                    className={styles['board-spotlight']}
                                    items={spotlightItems}
                                    sentinelRef={spotlightSentinelRef}
                                />
                                :
                                spotlightVisible ?
                                    <SpotlightPlaceholder className={styles['board-spotlight']} />
                                    :
                                    null
                        }
                    </SpotlightErrorBoundary>
                    {
                        profileContinueWatching.items.length > 0 ?
                            <MetaRow
                                className={classnames(styles['board-row'], styles['continue-watching-row'], 'animation-fade-in')}
                                title={t.string('BOARD_CONTINUE_WATCHING')}
                                catalog={profileContinueWatching}
                                itemComponent={ContinueWatchingItem}
                                notifications={notifications}
                            />
                            :
                            null
                    }
                    {
                        liveTvCatalog.items.length > 0 ?
                            <MetaRow
                                className={classnames(styles['board-row'], styles['board-row-landscape'], 'animation-fade-in')}
                                title={t.string('BOARD_CONTINUE_WATCHING_LIVE')}
                                catalog={liveTvCatalog}
                                itemComponent={LiveTvContinueWatchingItem}
                                notifications={notifications}
                            />
                            :
                            null
                    }
                    {catalogRows.map(({ catalog, index }) => {
                        switch (catalog.content?.type) {
                            case 'Ready': {
                                return (
                                    <MetaRow
                                        key={index}
                                        className={classnames(styles['board-row'], styles[`board-row-${catalog.content.content[0].posterShape}`], 'animation-fade-in')}
                                        catalog={catalog}
                                        itemComponent={MetaItem}
                                    />
                                );
                            }
                            case 'Err': {
                                if (catalog.content.content !== 'EmptyContent') {
                                    return (
                                        <MetaRow
                                            key={index}
                                            className={classnames(styles['board-row'], 'animation-fade-in')}
                                            catalog={catalog}
                                            message={catalog.content.content}
                                        />
                                    );
                                }
                                return null;
                            }
                            default: {
                                return (
                                    <MetaRow.Placeholder
                                        key={index}
                                        className={classnames(styles['board-row'], styles['board-row-poster'], 'animation-fade-in')}
                                        catalog={catalog}
                                        title={t.catalogTitle(catalog)}
                                    />
                                );
                            }
                        }
                    })}
                </div>
            </MainNavBars>
            {
                showStreamingServerWarning ?
                    <StreamingServerWarning className={styles['board-warning-container']} />
                    :
                    null
            }
        </div>
    );
};

const BoardFallback = () => (
    <div className={styles['board-container']}>
        <MainNavBars className={styles['board-content-container']} route={'board'} />
    </div>
);

module.exports = withCoreSuspender(Board, BoardFallback);
