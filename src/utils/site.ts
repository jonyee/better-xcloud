// Helpers to support both www.xbox.com/play (legacy) and play.xbox.com (new experience)

export const IS_PLAY_XBOX_COM = window.location.hostname === 'play.xbox.com';
export const IS_PLAY_XBOX_USERSCRIPT = IS_PLAY_XBOX_COM && Bun.env.BUILD_TARGET !== 'extension';

const LOCALE_PREFIX = '(?:/[a-zA-Z]{2}-[a-zA-Z]{2})?';
const RE_PLAY_XBOX_STREAM = new RegExp(`^${LOCALE_PREFIX}/stream/`);
const RE_PLAY_XBOX_REMOTE_PLAY_LIST = new RegExp(`^${LOCALE_PREFIX}/remoteplay/?$`);
const RE_PLAY_XBOX_REMOTE_PLAY_STREAM = new RegExp(`^${LOCALE_PREFIX}/remoteplay/[^/]+`);
const RE_PLAY_XBOX_LOCALE = /^\/([a-zA-Z]{2}-[a-zA-Z]{2})(?:\/|$)/;

export function isCloudStreamPage(pathname = window.location.pathname): boolean {
    return IS_PLAY_XBOX_COM ? RE_PLAY_XBOX_STREAM.test(pathname) : pathname.includes('/play/launch/');
}

export function isRemotePlayListPage(pathname = window.location.pathname): boolean {
    return IS_PLAY_XBOX_COM && RE_PLAY_XBOX_REMOTE_PLAY_LIST.test(pathname);
}

export function isRemotePlayStreamPage(pathname = window.location.pathname): boolean {
    return IS_PLAY_XBOX_COM ? RE_PLAY_XBOX_REMOTE_PLAY_STREAM.test(pathname) : pathname.includes('/play/consoles/launch/');
}

export function isStreamPage(pathname = window.location.pathname): boolean {
    return isCloudStreamPage(pathname) || isRemotePlayStreamPage(pathname);
}

// e.g. "https://www.xbox.com/en-US/play" or "https://play.xbox.com/en-US"
export function getHomeUrl(): string {
    if (IS_PLAY_XBOX_COM) {
        const locale = RE_PLAY_XBOX_LOCALE.exec(window.location.pathname)?.[1];
        return window.location.origin + (locale ? `/${locale}` : '');
    }

    return window.location.href.substring(0, 31);
}

export function getRemotePlayStreamPath(serverId: string): string {
    return IS_PLAY_XBOX_COM ? `/remoteplay/${serverId}` : `/consoles/launch/${serverId}`;
}

/**
 * play.xbox.com hydrates the whole document with React 18, which fails when
 * there are unexpected elements in <html>, so wait until it's done.
 */
export function isDocumentHydrated(): boolean {
    if (!IS_PLAY_XBOX_COM) {
        return true;
    }

    const $root = document.documentElement;
    const key = $root && Object.keys($root).find(key => key.startsWith('__reactContainer$'));
    if (!key) {
        return false;
    }

    const state = ($root as any)[key]?.stateNode?.current?.memoizedState;
    return !!state && state.isDehydrated === false;
}

const hydrationCallbacks: Array<() => void> = [];
let hydrationTimer: number | null = null;

export function onDocumentHydrated(callback: () => void) {
    if (isDocumentHydrated()) {
        callback();
        return;
    }

    hydrationCallbacks.push(callback);
    if (hydrationTimer) {
        return;
    }

    const startTime = Date.now();
    hydrationTimer = window.setInterval(() => {
        // Give up waiting after 30s
        if (!isDocumentHydrated() && Date.now() - startTime < 30000) {
            return;
        }

        window.clearInterval(hydrationTimer!);
        hydrationTimer = null;
        hydrationCallbacks.splice(0).forEach(callback => callback());
    }, 100);
}

export function appendToDocumentRoot($elm: Node) {
    onDocumentHydrated(() => document.documentElement.appendChild($elm));
}
