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
                    Your watch history, profiles, and favorites belong to you. Moxi is decentralized and does not track or store your viewing habits on central servers. Choose how you want your data saved:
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
                            All 5 profiles, heroes, and watch progress stay exclusively inside this device. No cloud setup needed.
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
                            Sync across phone, TV, and PC using your own free personal Cloudflare Worker. Zero hosting cost.
                        </div>

                        {provider === 'cloudflare' && (
                            <div className={styles['inputs-container']} onClick={(e) => e.stopPropagation()}>
                                <div className={styles['input-group']}>
                                    <label>Worker Sync URL</label>
                                    <input
                                        type="url"
                                        placeholder="https://my-sync.username.workers.dev"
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
                            <span className={styles['option-tag']}>Database · Multi-Device</span>
                        </div>
                        <div className={styles['option-desc']}>
                            Connect your own free Supabase cloud project for complete database ownership and cross-device sync.
                        </div>

                        {provider === 'supabase' && (
                            <div className={styles['inputs-container']} onClick={(e) => e.stopPropagation()}>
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
