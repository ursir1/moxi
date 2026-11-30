// Copyright (C) 2017-2023 Smart code 203358507

const React = require('react');
const { useNavigate } = require('react-router');
const PropTypes = require('prop-types');
const classnames = require('classnames');
const { useTranslation } = require('react-i18next');
const { default: Icon } = require('@stremio/stremio-icons/react');
const { useCore } = require('stremio/core');
const { Button } = require('stremio/components');
const { useFullscreen } = require('stremio/common/Fullscreen');
const useProfile = require('stremio/common/useProfile');
const { useMoxiProfile, resolveAvatarUrl } = require('stremio/common/moxiProfiles');
const { getSyncConfig } = require('stremio/common/moxiSync');
const { getMoxiUser, moxiLogout } = require('stremio/common/moxiAuth');
const usePWA = require('stremio/common/usePWA');
const { default: useInstallPrompt } = require('stremio/common/useInstallPrompt');
const { default: usePlayUrl } = require('stremio/common/usePlayUrl');
const useToast = require('stremio/common/Toast/useToast');
const { withCoreSuspender } = require('stremio/common/CoreSuspender');
const useStreamingServer = require('stremio/common/useStreamingServer');
const styles = require('./styles');

const NavMenuContent = ({ onClick }) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const core = useCore();
    const profile = useProfile();
    const { activeProfile } = useMoxiProfile();
    const streamingServer = useStreamingServer();
    const { handlePlayUrl } = usePlayUrl();
    const toast = useToast();
    const [fullscreen, requestFullscreen, exitFullscreen, , supported] = useFullscreen();
    const [, isAndroidPWA] = usePWA();
    const install = useInstallPrompt();
    const streamingServerWarningDismissed = React.useMemo(() => {
        return streamingServer.settings !== null && streamingServer.settings.type === 'Ready' || (
            !isNaN(profile.settings.streamingServerWarningDismissed.getTime()) &&
            profile.settings.streamingServerWarningDismissed.getTime() > Date.now()
        );
    }, [profile.settings, streamingServer.settings]);
    const logoutButtonOnClick = React.useCallback(() => {
        core.transport.dispatch({
            action: 'Ctx',
            args: {
                action: 'Logout'
            }
        });
    }, []);
    const onPlayMagnetLinkClick = React.useCallback(async () => {
        try {
            const clipboardText = await navigator.clipboard.readText();
            const handled = await handlePlayUrl(clipboardText);
            if (!handled) {
                toast.show({
                    type: 'error',
                    title: 'Clipboard does not contain a valid URL or magnet link.',
                    timeout: 5000
                });
            }
        } catch(e) {
            console.error(e);
        }
    }, [handlePlayUrl]);
    const syncCfg = React.useMemo(() => getSyncConfig(), []);
    const moxiUser = React.useMemo(() => getMoxiUser(), []);
    const userEmail = moxiUser ? moxiUser.email : (profile.auth ? profile.auth.user?.email : null);

    const handleAuth = React.useCallback(() => {
        if (profile.auth !== null) {
            logoutButtonOnClick();
        } else {
            moxiLogout();
        }
    }, [profile.auth, logoutButtonOnClick]);

    const activeAvatar = React.useMemo(() => {
        const fallback = (profile && profile.auth && profile.auth.user && profile.auth.user.avatar) ?
            profile.auth.user.avatar :
            require('/assets/images/default_avatar.png');
        return resolveAvatarUrl(activeProfile?.avatar, fallback);
    }, [profile, activeProfile]);

    return (
        <div className={classnames(styles['nav-menu-container'], 'animation-fade-in', { [styles['with-warning']]: !streamingServerWarningDismissed } )} onClick={onClick}>
            <div className={styles['user-info-container']}>
                <div
                    className={styles['avatar-container']}
                    style={{
                        backgroundImage: `url('${activeAvatar}')`,
                        cursor: 'pointer'
                    }}
                    title="Change Avatar"
                    onClick={(e) => {
                        e.stopPropagation();
                        window.dispatchEvent(new CustomEvent('moxi-open-avatar-modal'));
                    }}
                />
                <div className={styles['user-info-details']}>
                    <div className={styles['email-container']}>
                        <div className={styles['email-label']} style={{ fontWeight: 700, color: '#2FBF71' }}>
                            {activeProfile?.name || 'Primary Profile'}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#9ca3af', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={userEmail || 'Local Offline Account'}>
                            {userEmail || 'Local Offline Account'}
                        </div>
                    </div>
                    <Button className={styles['logout-button-container']} title={t('LOG_OUT')} onClick={handleAuth}>
                        <div className={styles['logout-label']}>{t('LOG_OUT')}</div>
                    </Button>
                </div>
            </div>
            <div className={styles['nav-menu-section']} style={{ borderBottom: '1px solid rgba(47, 191, 113, 0.2)' }}>
                <Button
                    className={styles['nav-menu-option-container']}
                    title="Who is Watching? (Switch Profile)"
                    onClick={(e) => {
                        e.stopPropagation();
                        window.dispatchEvent(new CustomEvent('moxi-open-profile-screen'));
                    }}
                >
                    <Icon className={styles['icon']} name={'person-outline'} style={{ color: '#2FBF71' }} />
                    <div className={styles['nav-menu-option-label']} style={{ color: '#2FBF71', fontWeight: 600 }}>
                        Switch Profile
                    </div>
                </Button>
                <Button
                    className={styles['nav-menu-option-container']}
                    title="Customize Profile Avatar"
                    onClick={(e) => {
                        e.stopPropagation();
                        window.dispatchEvent(new CustomEvent('moxi-open-avatar-modal'));
                    }}
                >
                    <Icon className={styles['icon']} name={'edit'} style={{ color: '#F2B51D' }} />
                    <div className={styles['nav-menu-option-label']} style={{ color: '#F2B51D', fontWeight: 600 }}>
                        Change Avatar
                    </div>
                </Button>
            </div>
            {
                (supported && !isAndroidPWA) || install !== null ?
                    <div className={styles['nav-menu-section']}>
                        {
                            supported && !isAndroidPWA ?
                                <Button className={styles['nav-menu-option-container']} title={fullscreen ? t('EXIT_FULLSCREEN') : t('ENTER_FULLSCREEN')} onClick={fullscreen ? exitFullscreen : requestFullscreen}>
                                    <Icon className={styles['icon']} name={fullscreen ? 'minimize' : 'maximize'} />
                                    <div className={styles['nav-menu-option-label']}>{fullscreen ? t('EXIT_FULLSCREEN') : t('ENTER_FULLSCREEN')}</div>
                                </Button>
                                :
                                null
                        }
                        {
                            install !== null ?
                                <Button className={styles['nav-menu-option-container']} title={t('INSTALL_APP')} onClick={install}>
                                    <Icon className={styles['icon']} name={'download'} />
                                    <div className={styles['nav-menu-option-label']}>{t('INSTALL_APP')}</div>
                                </Button>
                                :
                                null
                        }
                    </div>
                    :
                    null
            }
            <div className={styles['nav-menu-section']}>
                <Button className={styles['nav-menu-option-container']} title={ t('SETTINGS') } href={'#/settings'}>
                    <Icon className={styles['icon']} name={'settings'} />
                    <div className={styles['nav-menu-option-label']}>{ t('SETTINGS') }</div>
                </Button>
                <Button className={styles['nav-menu-option-container']} title={ t('ADDONS') } href={'#/addons'}>
                    <Icon className={styles['icon']} name={'addons-outline'} />
                    <div className={styles['nav-menu-option-label']}>{ t('ADDONS') }</div>
                </Button>
                <Button className={styles['nav-menu-option-container']} title={ t('PLAY_URL_MAGNET_LINK') } onClick={onPlayMagnetLinkClick}>
                    <Icon className={styles['icon']} name={'magnet-link'} />
                    <div className={styles['nav-menu-option-label']}>{ t('PLAY_URL_MAGNET_LINK') }</div>
                </Button>
                <Button className={styles['nav-menu-option-container']} title={ t('HELP_FEEDBACK') } href={'https://github.com/ursir1/moxi/issues'} target={'_blank'}>
                    <Icon className={styles['icon']} name={'help'} />
                    <div className={styles['nav-menu-option-label']}>{ t('HELP_FEEDBACK') }</div>
                </Button>
            </div>
            <div className={styles['nav-menu-section']}>
                <Button className={styles['nav-menu-option-container']} title={ t('TERMS_OF_SERVICE') } href={'https://github.com/ursir1/moxi/blob/main/docs/terms-of-service.md'} target={'_blank'}>
                    <div className={styles['nav-menu-option-label']}>{ t('TERMS_OF_SERVICE') }</div>
                </Button>
                <Button className={styles['nav-menu-option-container']} title={ t('PRIVACY_POLICY') } href={'https://github.com/ursir1/moxi/blob/main/docs/privacy-policy.md'} target={'_blank'}>
                    <div className={styles['nav-menu-option-label']}>{ t('PRIVACY_POLICY') }</div>
                </Button>
                {
                    profile.auth !== null ?
                        <Button className={styles['nav-menu-option-container']} title={ t('USER_PANEL') } href={'https://www.stremio.com/acc-settings'} target={'_blank'}>
                            <div className={styles['nav-menu-option-label']}>{ t('USER_PANEL') }</div>
                        </Button>
                        :
                        null
                }
            </div>
        </div>
    );
};

NavMenuContent.propTypes = {
    onClick: PropTypes.func
};

const NavMenuContentFallback = () => (
    <div className={styles['nav-menu-container']} />
);

module.exports = withCoreSuspender(NavMenuContent, NavMenuContentFallback);
