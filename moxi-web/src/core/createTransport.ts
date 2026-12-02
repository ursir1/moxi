import Bridge from '@stremio/stremio-core-web/bridge';
const { schedulePush } = require('stremio/common/moxiDataBridge');

const worker = new Worker(`${process.env.COMMIT_HASH}/scripts/worker.js`);
const bridge = new Bridge(window, worker);

const createTransport = (): CoreTransport => {
    const init = (args: object): Promise<void> => {
        return bridge.call(['init'], [args]);
    };

    const pendingStates = new Map<string, Promise<object>>();

    const getState = (model: string): Promise<object> => {
        const pending = pendingStates.get(model);
        if (pending) {
            return pending.catch(() => bridge.call(['getState'], [model]));
        }

        const request: Promise<object> = bridge.call(['getState'], [model]);
        pendingStates.set(model, request);
        const settle = () => {
            if (pendingStates.get(model) === request) {
                pendingStates.delete(model);
            }
        };
        request.then(settle, settle);
        return request;
    };

    const dispatch = (action: DispatchAction, model?: string): Promise<void> => {
        pendingStates.clear();
        const result = bridge.call(['dispatch'], [action, model, location.hash]);
        const actionName = action && typeof action === 'object' ? (action as { action?: string }).action : undefined;
        if (actionName === 'Ctx' || actionName === 'Addons' || actionName === 'MetaDetails' || actionName === 'Player') {
            result.then(() => {
                if (actionName === 'Ctx' || actionName === 'Addons') {
                    setTimeout(async () => {
                        try {
                            const ctx = await getState('ctx') as { profile?: object } | null;
                            if (ctx && ctx.profile) {
                                localStorage.setItem('profile', JSON.stringify(ctx.profile));
                            }
                        } catch (_e) {}
                        schedulePush(300);
                    }, 1500);
                } else {
                    schedulePush(500);
                }
            }, () => {});
        }
        return result;
    };

    const encodeStream = (stream: Stream): Promise<string> => {
        return bridge.call(['encodeStream'], [stream]);
    };

    const decodeStream = (stream: string): Promise<Stream> => {
        return bridge.call(['decodeStream'], [stream]);
    };

    const analytics = (event: object): Promise<void> => {
        return bridge.call(['analytics'], [event, location.hash]);
    };

    return {
        init,
        getState,
        dispatch,
        encodeStream,
        decodeStream,
        analytics,
    };
};

export default createTransport;
