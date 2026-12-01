// Copyright (C) 2017-2026 Smart code 203358507

import React from 'react';
import { Group, Row } from '../components';

type Props = {
    profile?: Profile,
    trakt?: {
        authenticated: boolean,
        toggle: () => void,
    },
};

const Integrations = (_props: Props) => {
    return (
        <Group>
            <Row
                rowId={'coming-soon'}
                label={'Coming soon'}
                description={'Privacy-first integrations are on the way.'}
                icon={'link'}
            />
        </Group>
    );
};

export default Integrations;
