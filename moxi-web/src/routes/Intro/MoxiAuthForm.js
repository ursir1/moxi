// Copyright (C) 2026 Moxi
const React = require('react');
const { Image } = require('stremio/components');
const { getSyncConfig } = require('stremio/common/moxiSync');
const { moxiLogin, moxiRegister } = require('stremio/common/moxiAuth');
const styles = require('./MoxiAuthForm.less');

const MoxiAuthForm = ({ onSuccess, onReconfigure }) => {
    const syncConfig = React.useMemo(() => getSyncConfig(), []);
    const [tab, setTab] = React.useState('login'); // 'login' | 'register'
    const [email, setEmail] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [confirmPassword, setConfirmPassword] = React.useState('');
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');

    const backendLabel = React.useMemo(() => {
        if (syncConfig.provider === 'cloudflare') {
            try {
                const host = new URL(syncConfig.cloudflareUrl).hostname;
                return `⚡ Cloudflare Sync (${host})`;
            } catch (_) {
                return '⚡ Cloudflare KV Sync';
            }
        }
        if (syncConfig.provider === 'supabase') {
            return '🚀 Supabase Database';
        }
        return '🔒 Local Offline Mode';
    }, [syncConfig]);

    const handleSubmit = async (e) => {
        e?.preventDefault();
        setError('');

        const cleanEmail = (email || '').trim();
        if (!cleanEmail || !cleanEmail.includes('@')) {
            setError('Please enter a valid email address.');
            return;
        }

        if (!password) {
            setError('Please enter your password.');
            return;
        }

        if (tab === 'register') {
            if (password.length < 4) {
                setError('Password must be at least 4 characters long.');
                return;
            }
            if (password !== confirmPassword) {
                setError('Passwords do not match.');
                return;
            }
        }

        setLoading(true);
        try {
            const res = tab === 'login'
                ? await moxiLogin(cleanEmail, password)
                : await moxiRegister(cleanEmail, password);

            if (res.success) {
                onSuccess?.(res.user);
            } else {
                setError(res.error || 'Authentication failed. Please check your credentials.');
            }
        } catch (err) {
            setError(err.message || 'An unexpected error occurred.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={styles['auth-wrapper']}>
            <div className={styles['auth-card']}>
                <div className={styles['logo-container']}>
                    <Image className={styles['logo']} src={require('/assets/images/logo.png')} alt={'Moxi'} />
                </div>

                <div className={styles['backend-badge']}>
                    <span>{backendLabel}</span>
                </div>

                <h1 className={styles['title']}>
                    {tab === 'login' ? 'Welcome Back' : 'Create Account'}
                </h1>
                <p className={styles['subtitle']}>
                    {tab === 'login'
                        ? 'Sign in with your email to access your private addons, library, and profiles.'
                        : 'Sign up to create your own private viewing space on your family cloud.'}
                </p>

                <div className={styles['tab-switcher']}>
                    <button
                        type="button"
                        className={`${styles['tab-btn']} ${tab === 'login' ? styles['active'] : ''}`}
                        onClick={() => { setTab('login'); setError(''); }}
                    >
                        Sign In
                    </button>
                    <button
                        type="button"
                        className={`${styles['tab-btn']} ${tab === 'register' ? styles['active'] : ''}`}
                        onClick={() => { setTab('register'); setError(''); }}
                    >
                        Create Account
                    </button>
                </div>

                <form className={styles['form-body']} onSubmit={handleSubmit}>
                    {error && (
                        <div className={styles['error-banner']}>
                            {error}
                        </div>
                    )}

                    <div className={styles['input-group']}>
                        <label>Email Address</label>
                        <input
                            type="email"
                            placeholder="you@family.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            autoComplete="email"
                            required
                        />
                    </div>

                    <div className={styles['input-group']}>
                        <label>Password</label>
                        <input
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                            required
                        />
                    </div>

                    {tab === 'register' && (
                        <div className={styles['input-group']}>
                            <label>Confirm Password</label>
                            <input
                                type="password"
                                placeholder="••••••••"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                autoComplete="new-password"
                                required
                            />
                        </div>
                    )}

                    <button
                        type="submit"
                        className={styles['submit-btn']}
                        disabled={loading}
                    >
                        {loading
                            ? 'Connecting...'
                            : tab === 'login'
                                ? 'Sign In to Moxi →'
                                : 'Create Account & Start Watching →'}
                    </button>
                </form>

                <div className={styles['footer-actions']}>
                    {syncConfig.provider === 'local' && (
                        <button
                            type="button"
                            className={styles['reconfig-link']}
                            onClick={() => {
                                moxiLogin('guest@local', 'guest');
                                onSuccess?.({ email: 'guest@local' });
                            }}
                        >
                            Or continue without an account (Quick Offline Access) →
                        </button>
                    )}

                    <button
                        type="button"
                        className={styles['reconfig-link']}
                        onClick={onReconfigure}
                    >
                        ⚙️ Change Storage Backend (Cloudflare / Supabase / Local)
                    </button>
                </div>
            </div>
        </div>
    );
};

module.exports = MoxiAuthForm;
