// Copyright (C) 2017-2023 Smart code 203358507

require('spatial-navigation-polyfill');
const React = require('react');
const { useTranslation } = require('react-i18next');
const { createPath, useLocation, useNavigate } = require('react-router');
const { useCore } = require('stremio/core');
const { Routes, useGoBack } = require('stremio-router');
const { Chromecast, ServicesProvider, GamepadProvider } = require('stremio/services');
const { FullscreenProvider, ToastProvider, TooltipProvider, ShortcutsProvider, DiscordProvider, CONSTANTS, useBinaryState, useProfile, withCoreSuspender, usePlatform, moxiDataBridge } = require('stremio/common');
const ServicesToaster = require('./ServicesToaster');
const SearchParamsHandler = require('./SearchParamsHandler');
const DeepLinkHandler = require('./DeepLinkHandler');
const { default: ShellOpenHandler } = require('./ShellOpenHandler');
const { default: UpdaterBanner } = require('./UpdaterBanner');
const MoxiProfileScreen = require('stremio/components/MoxiProfileScreen');
const MoxiProfileModal = require('stremio/components/MoxiProfileModal');
const { default: ShortcutsModal } = require('./ShortcutsModal');
const { default: GamepadModal } = require('./GamepadModal');
const { default: useInterfaceScale } = require('./useInterfaceScale');
const styles = require('./styles');

const ProtectedRoutes = withCoreSuspender(Routes);
const NAVIGATE_TABS_ROUTES = ['/', '/discover', '/library', '/calendar', '/addons', '/settings'];

const App = () => {
    const core = useCore();
    const profile = useProfile();
    const changeInterfaceScale = useInterfaceScale(profile);
    const { i18n } = useTranslation();
    const { shell } = usePlatform();
    const location = useLocation();
    const navigate = useNavigate();
    const goBack = useGoBack();
    const locationPath = createPath(location);
    const previousPathRef = React.useRef(locationPath);
    const [gamepadSupportEnabled, setGamepadSupportEnabled] = React.useState(false);
    const services = React.useMemo(() => {
        return {
            chromecast: new Chromecast(),
        };
    }, []);
    const [shortcutModalOpen,, closeShortcutsModal, toggleShortcutModal] = useBinaryState(false);
    const [gamepadModalOpen,, closeGamepadModal, toggleGamepadModal] = useBinaryState(false);
    const [avatarModalOpen, setAvatarModalOpen] = React.useState(false);

    React.useEffect(() => {
        const onOpenAvatar = () => {
            setAvatarModalOpen(true);
        };
        window.addEventListener('moxi-open-avatar-modal', onOpenAvatar);
        return () => window.removeEventListener('moxi-open-avatar-modal', onOpenAvatar);
    }, []);

    const onShortcut = React.useCallback((name, combo, key) => {
        switch (name) {
            case 'interfaceScale':
                changeInterfaceScale(['decrease', 'increase', 'reset'][combo]);
                break;
            case 'shortcuts':
                toggleShortcutModal();
                break;
            case 'gamepadGuide':
                toggleGamepadModal();
                break;
            case 'navigateSearch':
                navigate('/search');
                break;
            case 'navigateTabs': {
                const index = Number(key) - 1;
                if (index >= 0 && index < NAVIGATE_TABS_ROUTES.length)
                    navigate(NAVIGATE_TABS_ROUTES[index]);
                break;
            }
            case 'navigateHistory':
                if (combo === 0) {
                    goBack();
                } else {
                    navigate(1);
                }
                break;
        }
    }, [toggleShortcutModal, toggleGamepadModal, changeInterfaceScale, navigate, goBack]);

    React.useEffect(() => {
        const prevPath = previousPathRef.current;
        previousPathRef.current = locationPath;
        if (prevPath !== locationPath) {
            core.transport.analytics({
                event: 'LocationPathChanged',
                args: { prevPath }
            });
        }
    }, [locationPath, core.transport]);

    React.useEffect(() => {
        const onChromecastStateChange = () => {
            if (services.chromecast.active) {
                services.chromecast.transport.setOptions({
                    receiverApplicationId: CONSTANTS.CHROMECAST_RECEIVER_APP_ID,
                    autoJoinPolicy: chrome.cast.AutoJoinPolicy.PAGE_SCOPED,
                    resumeSavedSession: false,
                    language: null,
                    androidReceiverCompatible: true
                });
            }
        };
        services.chromecast.on('stateChanged', onChromecastStateChange);
        services.chromecast.start();

        window.services = services;
        return () => {
            services.chromecast.stop();
            services.chromecast.off('stateChanged', onChromecastStateChange);
        };
    }, [services]);

    React.useEffect(() => {
        if (typeof profile.settings?.interfaceLanguage === 'string') {
            i18n.changeLanguage(profile.settings.interfaceLanguage);
        }

        if (typeof profile.settings?.gamepadSupport === 'boolean') {
            setGamepadSupportEnabled(profile.settings.gamepadSupport);
        }

        if (profile.settings?.quitOnClose && shell.state.windowClosed) {
            shell.send('quit');
        }
    }, [profile.settings, i18n, shell]);

    React.useEffect(() => {
        const onWindowFocus = () => {
            if (profile && profile.auth !== null) {
                core.transport.dispatch({
                    action: 'Ctx',
                    args: {
                        action: 'PullAddonsFromAPI'
                    }
                });
                core.transport.dispatch({
                    action: 'Ctx',
                    args: {
                        action: 'PullUserFromAPI',
                        args: {}
                    }
                });
                core.transport.dispatch({
                    action: 'Ctx',
                    args: {
                        action: 'SyncLibraryWithAPI'
                    }
                });
                core.transport.dispatch({
                    action: 'Ctx',
                    args: {
                        action: 'PullNotifications'
                    }
                });
                core.transport.dispatch({
                    action: 'Ctx',
                    args: {
                        action: 'RemoteConfig',
                        args: {
                            action: 'Pull'
                        }
                    }
                });
            } else {
                // Decentralized Moxi Mode: Sync with user's Cloudflare KV / Supabase, never Stremio API
                if (moxiDataBridge && typeof moxiDataBridge.pullAndApplyRemote === 'function') {
                    moxiDataBridge.pullAndApplyRemote();
                }
            }
        };

        onWindowFocus();
        window.addEventListener('focus', onWindowFocus);

        return () => {
            window.removeEventListener('focus', onWindowFocus);
        };
    }, [core.transport, profile]);

    const prebuiltAddonsCheckedRef = React.useRef(false);
    React.useEffect(() => {
        if (!profile || !profile.addons || prebuiltAddonsCheckedRef.current) {
            return;
        }

        prebuiltAddonsCheckedRef.current = true;
        const PREBUILT_ADDONS = [
            {
                id: 'com.nuvio.tmdb.catalogs',
                url: 'https://catalog.nuvio.tv/manifest.json'
            },
            {
                id: 'community.animestream',
                url: 'https://animestream-addon.keypop3750.workers.dev/manifest.json'
            }
        ];

        PREBUILT_ADDONS.forEach(({ id, url }) => {
            const alreadyInstalled = profile.addons.some(
                (addon) => addon.transportUrl === url || addon.manifest?.id === id
            );
            if (!alreadyInstalled) {
                fetch(url)
                    .then((res) => res.json())
                    .then((manifest) => {
                        core.transport.dispatch({
                            action: 'Ctx',
                            args: {
                                action: 'InstallAddon',
                                args: {
                                    transportUrl: url,
                                    manifest: manifest,
                                }
                            }
                        });
                    })
                    .catch((err) => {
                        console.warn(`Could not auto-install ${id}:`, err);
                    });
            }
        });
    }, [profile, core.transport]);

    return (
        <ServicesProvider services={services}>
            <ToastProvider className={styles['toasts-container']}>
                <TooltipProvider className={styles['tooltip-container']}>
                    <GamepadProvider enabled={gamepadSupportEnabled} onGuide={toggleGamepadModal}>
                        <ShortcutsProvider onShortcut={onShortcut}>
                            <FullscreenProvider>
                                <DiscordProvider>
                                    {
                                        shortcutModalOpen && <ShortcutsModal onClose={closeShortcutsModal}/>
                                    }
                                    {
                                        gamepadModalOpen && <GamepadModal onClose={closeGamepadModal}/>
                                    }
                                    <ServicesToaster />
                                    <SearchParamsHandler />
                                    <DeepLinkHandler />
                                    <ShellOpenHandler />
                                    <UpdaterBanner className={styles['updater-banner-container']} />
                                    <ProtectedRoutes />
                                    <MoxiProfileScreen />
                                    <MoxiProfileModal
                                        isOpen={avatarModalOpen}
                                        onClose={() => setAvatarModalOpen(false)}
                                    />
                                </DiscordProvider>
                            </FullscreenProvider>
                        </ShortcutsProvider>
                    </GamepadProvider>
                </TooltipProvider>
            </ToastProvider>
        </ServicesProvider>
    );
};

module.exports = withCoreSuspender(App);
