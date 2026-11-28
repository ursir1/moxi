// Copyright (C) 2026 Moxi
const React = require('react');
const PropTypes = require('prop-types');
const classnames = require('classnames');
const {
    PRESET_AVATARS,
    useMoxiProfile,
    resolveAvatarUrl
} = require('stremio/common/moxiProfiles');
const styles = require('../MoxiProfileScreen/styles');

const MoxiProfileModal = ({ isOpen, onClose }) => {
    const {
        activeProfile,
        saveProfile
    } = useMoxiProfile();

    const [selectedAvatar, setSelectedAvatar] = React.useState(activeProfile?.avatar || 'luffy');
    const [profileName, setProfileName] = React.useState(activeProfile?.name || '');
    const [isKid, setIsKid] = React.useState(!!activeProfile?.isKid);
    const [avatarCategory, setAvatarCategory] = React.useState('All');
    const fileInputRef = React.useRef(null);

    React.useEffect(() => {
        if (isOpen && activeProfile) {
            setSelectedAvatar(activeProfile.avatar || 'luffy');
            setProfileName(activeProfile.name || '');
            setIsKid(!!activeProfile.isKid);
            setAvatarCategory('All');
        }
    }, [isOpen, activeProfile]);

    if (!isOpen || !activeProfile) return null;

    const isLocked = !!activeProfile.isLocked;
    const isKidsLocked = isLocked && activeProfile.id === 'prof_kids';

    const filteredAvatars = PRESET_AVATARS.filter((preset) => {
        if (avatarCategory === 'All') return true;
        if (avatarCategory === 'Anime') return preset.category === 'Anime';
        if (avatarCategory === 'Heroes') return preset.category === 'Comics & Heroes' || preset.category === 'Pop Culture';
        if (avatarCategory === 'Cartoons') return preset.category === 'Kids & Cartoons';
        return true;
    });

    const onSave = () => {
        const trimmedName = profileName.trim();
        saveProfile({
            ...activeProfile,
            name: isLocked ? activeProfile.name : (trimmedName || activeProfile.name),
            avatar: selectedAvatar,
            isKid: isKidsLocked ? true : isKid
        });
        onClose?.();
    };

    const onFileUpload = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            const dataUrl = event.target?.result;
            if (typeof dataUrl === 'string') {
                setSelectedAvatar(dataUrl);
            }
        };
        reader.readAsDataURL(file);
    };

    return (
        <div
            className={styles['editor-backdrop']}
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose?.();
            }}
        >
            <div className={styles['editor-card']}>
                <div className={styles['editor-header']}>
                    <div>
                        <div className={styles['editor-title']}>Edit Profile</div>
                        <div className={styles['editor-subtitle']}>
                            Customize your avatar and profile preferences
                        </div>
                    </div>
                    <button
                        className={styles['editor-close']}
                        onClick={onClose}
                        aria-label="Close"
                    >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                <div className={styles['editor-grid']}>
                    {/* Left Column: Identity & Settings */}
                    <div className={styles['editor-identity']}>
                        <div
                            className={styles['editor-preview-wrap']}
                            onClick={() => fileInputRef.current?.click()}
                            title="Upload custom photo"
                        >
                            <div
                                className={styles['editor-preview-avatar']}
                                style={{ backgroundImage: `url('${resolveAvatarUrl(selectedAvatar)}')` }}
                            >
                                {isKid && (
                                    <div className={styles['kids-badge']}>kids</div>
                                )}
                            </div>
                            <button
                                type="button"
                                className={styles['preview-camera-btn']}
                                aria-label="Upload photo"
                            >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                                    <circle cx="12" cy="13" r="4" />
                                </svg>
                            </button>
                        </div>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={onFileUpload}
                        />

                        <div className={styles['input-group']}>
                            <div className={styles['label-row']}>
                                <label className={styles['label']}>Name</label>
                                {isLocked && (
                                    <span className={styles['locked-pill']}>Prebuilt</span>
                                )}
                            </div>
                            <input
                                className={styles['text-field']}
                                type="text"
                                placeholder="Profile name..."
                                value={profileName}
                                disabled={isLocked}
                                onChange={(e) => {
                                    if (!isLocked) setProfileName(e.target.value);
                                }}
                            />
                        </div>

                        <div
                            className={classnames(styles['toggle-row'], {
                                [styles['disabled']]: isKidsLocked
                            })}
                            onClick={() => {
                                if (!isKidsLocked) setIsKid(!isKid);
                            }}
                        >
                            <div className={styles['toggle-text']}>
                                <span className={styles['toggle-title']}>Kids Mode</span>
                                <span className={styles['toggle-desc']}>Age-safe content filters</span>
                            </div>
                            <div className={classnames(styles['toggle-switch'], {
                                [styles['on']]: isKid
                            })}>
                                <div className={styles['toggle-knob']} />
                            </div>
                        </div>

                        <button
                            type="button"
                            className={styles['upload-btn']}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="17 8 12 3 7 8" />
                                <line x1="12" y1="3" x2="12" y2="15" />
                            </svg>
                            <span>Upload Custom Photo</span>
                        </button>
                    </div>

                    {/* Right Column: Curated Avatar Gallery */}
                    <div className={styles['editor-gallery']}>
                        <div className={styles['gallery-header']}>
                            <span className={styles['label']}>Choose Avatar</span>
                            <div className={styles['category-tabs']}>
                                {['All', 'Anime', 'Heroes', 'Cartoons'].map((cat) => (
                                    <button
                                        key={cat}
                                        type="button"
                                        className={classnames(styles['category-tab'], {
                                            [styles['active']]: avatarCategory === cat
                                        })}
                                        onClick={() => setAvatarCategory(cat)}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className={styles['avatar-choices']}>
                            {filteredAvatars.map((preset) => {
                                const isChosen = selectedAvatar === preset.id;
                                return (
                                    <div
                                        key={preset.id}
                                        title={preset.name}
                                        className={classnames(styles['choice-item'], {
                                            [styles['chosen']]: isChosen
                                        })}
                                        onClick={() => setSelectedAvatar(preset.id)}
                                    >
                                        <div
                                            className={styles['choice-thumb']}
                                            style={{ backgroundImage: `url('${resolveAvatarUrl(preset.id)}')` }}
                                        >
                                            {isChosen && (
                                                <div className={styles['chosen-check']}>
                                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                                        <polyline points="20 6 9 17 4 12" />
                                                    </svg>
                                                </div>
                                            )}
                                        </div>
                                        <span className={styles['choice-label']}>
                                            {preset.name.split(' ')[0]}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className={styles['editor-footer']}>
                    <div className={styles['footer-left']} />
                    <div className={styles['footer-right']}>
                        <button
                            type="button"
                            className={styles['cancel-btn']}
                            onClick={onClose}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className={styles['save-btn']}
                            onClick={onSave}
                        >
                            Save Changes
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

MoxiProfileModal.propTypes = {
    isOpen: PropTypes.bool.isRequired,
    onClose: PropTypes.func.isRequired
};

module.exports = MoxiProfileModal;
