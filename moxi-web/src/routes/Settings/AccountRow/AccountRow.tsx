// Copyright (C) 2017-2026 Smart code 203358507

import React, { useMemo } from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import Icon from '@stremio/stremio-icons/react';
import { Button } from 'stremio/components';
import { PAGES } from '../constants';
import getAvatar from '../getAvatar';
import styles from './AccountRow.less';
const { useMoxiProfile } = require('stremio/common/moxiProfiles');
const { getSyncConfig } = require('stremio/common/moxiSync');
const { getMoxiUser } = require('stremio/common/moxiAuth');

type Props = {
    className?: string,
    profile: Profile,
    card?: boolean,
    selected?: boolean,
    onClick?: (event: React.MouseEvent<HTMLDivElement>) => void,
};

const AccountRow = ({ className, profile, card, selected, onClick }: Props) => {
    const { t } = useTranslation();
    const { activeProfile } = useMoxiProfile();
    const syncCfg = useMemo(() => getSyncConfig(), []);

    const avatar = useMemo(() => getAvatar(profile.auth), [profile.auth, activeProfile]);
    const moxiUser = useMemo(() => getMoxiUser(), []);
    const userEmail = moxiUser ? moxiUser.email : (profile.auth ? profile.auth.user?.email : null);
    const title = activeProfile?.name || 'Primary Profile';
    const caption = userEmail || 'Local Offline Account';

    return (
        <Button
            className={classNames(className, styles['account-row'], { [styles['card']]: card, [styles['selected']]: selected })}
            href={`#/settings/${PAGES.ACCOUNT}`}
            title={title}
            data-page={PAGES.ACCOUNT}
            aria-current={selected ? 'page' : undefined}
            onClick={onClick}
        >
            <div className={styles['avatar']} style={{ backgroundImage: avatar }} />
            <div className={styles['text']}>
                <div className={styles['title']}>{title}</div>
                <div className={styles['caption']}>{caption}</div>
            </div>
            <Icon className={styles['chevron']} name={'chevron-forward'} />
        </Button>
    );
};

export default AccountRow;
