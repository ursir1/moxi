// Copyright (C) 2026 Moxi
const React = require('react');
const { Image } = require('stremio/components');
const { getSyncConfig, saveSyncConfig } = require('stremio/common/moxiSync');
const styles = require('./MoxiSetupScreen.less');

const MoxiSetupScreen = ({ onComplete }) => {
    const initialConfig = React.useMemo(() => getSyncConfig(), []);
    const [provider, setProvider] = React.useState(initialConfig.provider || 'local');
    const [cloudflareUrl, setCloudflareUrl] = React.useState(initialConfig.cloudflareUrl || '');
    const [supabaseUrl, setSupabaseUrl] = React.useState(initialConfig.supabaseUrl || '');
    const [supabaseKey, setSupabaseKey] = React.useState(initialConfig.supabaseKey || '');

    const handleSaveAndContinue = (e) => {
        e?.preventDefault();
        saveSyncConfig({
            provider,
            cloudflareUrl,
            supabaseUrl,
            supabaseKey
        });
        onComplete?.();
    };

    return (
        <div className={styles['setup-container']}>
            <div className={styles['setup-card']}>
                <div className={styles['logo-container']}>
                    <Image className={styles['logo']} src={require('/assets/images/logo.png')} alt={'Moxi'} />
                </div>

                <div className={styles['badge-pill']}>
                    <span>🛡️ Privacy-First Streaming</span>
                </div>

                <h1 className={styles['title']}>Freedom & Data Privacy</h1>
                <p className={styles['subtitle']}>
                    Your watch history, profiles, and favorites belong to you. Moxi never tracks or stores your viewing data on central servers. Choose where your data lives:
                </p>

                <div className={styles['options-grid']}>
                    {/* Option 1: Local Storage */}
                    <div
                        className={`${styles['option-card']} ${provider === 'local' ? styles['active'] : ''}`}
                        onClick={() => setProvider('local')}
                    >
                        <div className={styles['option-header']}>
                            <div className={styles['option-name']}>
                                <span>🔒 Local Offline</span>
                            </div>
                            <span className={styles['option-tag']}>Default · 100% Private</span>
                        </div>
                        <div className={styles['option-desc']}>
                            All profiles, heroes, and watch progress stay strictly on this device. No account or cloud setup needed.
                        </div>
                    </div>

                    {/* Option 2: Cloudflare Sync */}
                    <div
                        className={`${styles['option-card']} ${provider === 'cloudflare' ? styles['active'] : ''}`}
                        onClick={() => setProvider('cloudflare')}
                    >
                        <div className={styles['option-header']}>
                            <div className={styles['option-name']}>
                                <span>⚡ Cloudflare KV Sync</span>
                            </div>
                            <span className={styles['option-tag']}>Instant · Free Sync</span>
                        </div>
                        <div className={styles['option-desc']}>
                            Go with Cloudflare for instant, zero-cost sync across your phone, PC, and TV using your own Cloudflare Worker.
                        </div>

                        {provider === 'cloudflare' && (
                            <div className={styles['inputs-container']} onClick={(e) => e.stopPropagation()}>
                                <a
                                    href="https://github.com/ursir1/moxi/blob/main/docs/cloudflare-sync-guide.md"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={styles['guide-link']}
                                >
                                    📖 Open 3-Minute Cloudflare Setup Guide →
                                </a>
                                <div className={styles['input-group']}>
                                    <label>Worker Sync URL</label>
                                    <input
                                        type="url"
                                        placeholder="https://moxi-sync.username.workers.dev"
                                        value={cloudflareUrl}
                                        onChange={(e) => setCloudflareUrl(e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Option 3: Supabase Sync */}
                    <div
                        className={`${styles['option-card']} ${provider === 'supabase' ? styles['active'] : ''}`}
                        onClick={() => setProvider('supabase')}
                    >
                        <div className={styles['option-header']}>
                            <div className={styles['option-name']}>
                                <span>🚀 Supabase Database</span>
                            </div>
                            <span className={styles['option-tag']}>More Options · Auth + DB</span>
                        </div>
                        <div className={styles['option-desc']}>
                            Go with Supabase for more options — free Postgres database, multi-device sync, plus Facebook & Apple login support.
                        </div>

                        {provider === 'supabase' && (
                            <div className={styles['inputs-container']} onClick={(e) => e.stopPropagation()}>
                                <a
                                    href="https://github.com/ursir1/moxi/blob/main/docs/supabase-sync-guide.md"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={styles['guide-link']}
                                >
                                    📖 Open 3-Minute Supabase Setup Guide →
                                </a>
                                <div className={styles['input-group']}>
                                    <label>Supabase Project URL</label>
                                    <input
                                        type="url"
                                        placeholder="https://xyzcompany.supabase.co"
                                        value={supabaseUrl}
                                        onChange={(e) => setSupabaseUrl(e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                                <div className={styles['input-group']}>
                                    <label>Anon / Public API Key</label>
                                    <input
                                        type="password"
                                        placeholder="eyJhbGciOiJIUzI1NiIsInR5c..."
                                        value={supabaseKey}
                                        onChange={(e) => setSupabaseKey(e.target.value)}
                                        autoComplete="off"
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <button className={styles['continue-btn']} onClick={handleSaveAndContinue}>
                    Continue to Login →
                </button>

                <div className={styles['footer-note']}>
                    <span>⚙️ You can change or reconfigure your cloud storage anytime in Settings.</span>
                </div>
            </div>
        </div>
    );
};

module.exports = MoxiSetupScreen;
