import { AppInterface, SCRIPT_VERSION, STATES } from "@utils/global";
import { BxLogger } from "@utils/bx-logger";
import { BxEventBus } from "@utils/bx-event-bus";
import { renderString } from "@utils/utils";
import { GlobalPref, StorageKey } from "@/enums/pref-keys";
import { getGlobalPref } from "@/utils/pref-utils";
import { BlockFeature, NativeMkbMode, TouchControllerMode } from "@/enums/pref-values";
import { PATCHES, type PatchName } from "./patcher";
import { PatcherUtils } from "./patcher-utils";

import codeProcessGamepad from "./patches/process-gamepad.js" with { type: "text" };
import codeControllerCustomization from "./patches/controller-customization.js" with { type: "text" };
import codeRemotePlayKeepAlive from "./patches/remote-play-keep-alive.js" with { type: "text" };

/**
 * play.xbox.com is built with native ES modules, so the webpack-based Patcher doesn't work there.
 * This patcher fetches the target chunks synchronously at document-start, patches them,
 * and redirects the original chunk URLs to the patched versions (blob: URLs) with an import map.
 * It requires the page's Content Security Policy to be relaxed (the browser extension does that).
 */

const LOG_TAG = 'EsmPatcher';

// play.xbox.com versions of the patches in PATCHES
const ESM_PATCHES = {
    esmBroadcastPollingMode(str: string) {
        const setter = /\bsetPollingMode:([\w$]+)=>\{/;
        if (!setter.test(str)) {
            return false;
        }

        return str.replace(setter, (match, mode) =>
            `${match}window.BxEventBus.Stream.emit("ui.pollingMode.changed",{mode:${mode}});`);
    },

    // Expose the input channel (both protocol versions extend the same base class)
    esmExposeInputChannel(str: string) {
        const match = /[{;]constructor\((\w+),(\w+),(\w+)\)\{this\.dataChannel=\1,this\.element=\2,/.exec(str);
        if (!match) {
            return false;
        }

        const index = match.index + match[0].indexOf('{this.') + 1;
        return PatcherUtils.insertAt(str, index, 'window.BX_EXPOSED.inputChannel=this,');
    },

    // Keep gamepad input on the main thread so it can be modified
    esmDisableGamepadOffload(str: string) {
        const text = 'async tryInitializeGamepadInputWorker(){';
        if (!str.includes(text)) {
            return false;
        }

        return str.replace(text, text + 'return null;');
    },

    esmPatchPollGamepads(str: string) {
        const start = str.indexOf('pollGamepads=()=>{');
        const end = PatcherUtils.indexOf(str, '};', PatcherUtils.indexOf(str, 'scheduleTimer(', start, 3000), 100);
        if (start < 0 || end < 0) {
            return false;
        }

        let codeBlock = str.substring(start, end);
        if (!codeBlock.includes('this.pollGamepadsIntervalMs-')) {
            return false;
        }

        // Patch polling rate
        codeBlock = codeBlock.replaceAll('this.pollGamepadsIntervalMs-', 'window.BX_STREAM_SETTINGS.controllerPollingRate-');

        // Block gamepad stats collecting
        if (getGlobalPref(GlobalPref.BLOCK_TRACKING)) {
            codeBlock = codeBlock.replace('this.inputPollingIntervalStats.addValue', '');
            codeBlock = codeBlock.replace('this.inputPollingDurationStats.addValue', '');
        }

        return str.substring(0, start) + codeBlock + str.substring(end);
    },

    // Controller shortcuts, controller customization & pausing input while Better xCloud's dialogs are showing
    esmPatchGamepadProcessor(str: string) {
        const funcMatch = /processGamePad\((\w+)\)\{if\(!\1\)return;let (\w+)=/.exec(str);
        if (!funcMatch) {
            return false;
        }

        const start = funcMatch.index;
        const gamepadVar = funcMatch[2];

        const mappingMatch = /let (\w+)=this\.gamepadMappings\.find\(/.exec(str.substring(start, start + 1000));
        if (!mappingMatch) {
            return false;
        }
        const mappingVar = mappingMatch[1];

        // Controller shortcuts: insert before reading the gamepad's timestamp
        let index = PatcherUtils.lastIndexOf(str, 'let ', PatcherUtils.indexOf(str, '=this.gamepadTimestamps.get(', start, 1500), 10);
        if (index < 0) {
            return false;
        }

        str = PatcherUtils.insertAt(str, index, renderString(codeProcessGamepad, { gamepadVar }) + ';');

        // Controller customization: insert at the end of the "update mapping" block
        index = PatcherUtils.indexOf(str, '}else ', PatcherUtils.indexOf(str, '.Virtual=!1,', index, 6000), 300);
        if (index < 0 || !str.startsWith('||this.applyDeadzoneSettle(', PatcherUtils.indexOf(str, '||', index, 10))) {
            return false;
        }

        str = PatcherUtils.insertAt(str, index, ';' + renderString(codeControllerCustomization, { xCloudGamepadVar: mappingVar }));

        // Don't send gamepad input when it's disabled (e.g. when a Better xCloud dialog is showing)
        str = str.replaceAll('this.inputSink.onGamepadInput(', '(window.BX_EXPOSED.disableGamepadPolling||this.bxSkipSendUntil>performance.now())||this.inputSink.onGamepadInput(');
        return str;
    },

    esmPatchAudioMediaStream(str: string) {
        const match = /(\w+)\.srcObject=this\.audioMediaStream,/.exec(str);
        if (!match) {
            return false;
        }

        return PatcherUtils.insertAt(str, match.index + match[0].length, `window.BX_EXPOSED.setupGainNode(${match[1]},this.audioMediaStream),`);
    },

    esmPatchCombinedAudioVideoMediaStream(str: string) {
        const match = /(\w+)\.srcObject=this\.combinedAudioVideoStream/.exec(str);
        if (!match) {
            return false;
        }

        return PatcherUtils.insertAt(str, match.index + match[0].length, `,window.BX_EXPOSED.setupGainNode(${match[1]},this.combinedAudioVideoStream)`);
    },

    esmStreamCombineSources(str: string) {
        const text = 'this.useCombinedAudioVideoStream=this.videoConfiguration.useCombinedAudioVideoStream??';
        if (!str.includes(text)) {
            return false;
        }

        return str.replace(text, 'this.useCombinedAudioVideoStream=!0,this.bxOrgUseCombinedAudioVideoStream=this.videoConfiguration.useCombinedAudioVideoStream??');
    },

    // Disable pausing the stream when the window loses focus
    esmDisablePauseOnWindowBlur(str: string) {
        const match = /onFocusChanged=(\w+)=>\{/.exec(str);
        if (!match) {
            return false;
        }

        return PatcherUtils.insertAt(str, match.index + match[0].length, `if(${match[1]}.type==="blur")return;`);
    },

    esmSkipFeedbackDialog(str: string) {
        const match = /\}shouldTransitionToFeedback\(\w+\)\{/.exec(str);
        if (!match) {
            return false;
        }

        return PatcherUtils.insertAt(str, match.index + match[0].length, 'return!1;');
    },

    esmRemotePlayResolutionAlias(str: string) {
        const match = /\.updateVideoConfigurationAsync\(\{userRequestedResolutionAlias:([\w$]+)\}\)/.exec(str);
        if (!match) {
            return false;
        }

        const alias = match[1];
        const resolution = `this.isRemotePlay?window.BX_EXPOSED.getRemotePlayResolutionAlias(${alias}):${alias}`;
        return str.replace(match[0], () => `.updateVideoConfigurationAsync({userRequestedResolutionAlias:${resolution}})`);
    },

    esmRemotePlayNativeMkb(str: string) {
        const handler = /\}handleTitleInputConfig\(([\w$]+)\)\{/;
        const reset = '}resetTitleInputConfig(){';
        if (!handler.test(str) || !str.includes(reset)) {
            return false;
        }

        const update = 'if(this.gameStream.isRemotePlay)window.BX_EXPOSED.handleRemotePlayInputConfig(this.gameStream,';
        return str.replace(handler, (match, config) => `${match}${update}${config});`)
            .replace(reset, `${reset}${update}null);`);
    },

    esmRemotePlayKeepAlive(str: string) {
        const match = /\}onServerDisconnectMessage\((\w+)\)\{/.exec(str);
        if (!match) {
            return false;
        }

        // The patch's code expects the message to be in the "e" variable
        const argVar = match[1];
        const newCode = argVar === 'e' ? codeRemotePlayKeepAlive : `{let e=${argVar};${codeRemotePlayKeepAlive}}`;
        return PatcherUtils.insertAt(str, match.index + match[0].length, newCode);
    },

    esmEnableNativeMkb(str: string) {
        const match = /(\w+(?:\.\w+)*)\.mouseSupported&&\1\.keyboardSupported&&\1\.fullscreenSupported;/.exec(str);
        if (!match) {
            return false;
        }

        return PatcherUtils.insertAt(str, match.index + match[0].length, 'return!0;');
    },
} as const satisfies { [key: string]: (str: string) => string | false };

type EsmPatchName = keyof typeof ESM_PATCHES;
type AnyPatchName = PatchName | EsmPatchName;

type EsmTarget = {
    // Chunk name without the hash, e.g. "gameStreamAdapter" for "gameStreamAdapter-lxo25l0z.js"
    stem: string;
    // Only look for this chunk in another target chunk (for chunks with generic names)
    discoverFrom?: string;
    patches: AnyPatchName[];
};

type EsmPatcherCache = {
    signature: string;
    manifest: string | null;
    targets: Array<[string, string]>;
};

function getPatchFunction(name: AnyPatchName): (str: string) => string | false {
    return (ESM_PATCHES as any)[name] || (PATCHES as any)[name];
}

function buildTargets(): EsmTarget[] {
    const touch = STATES.userAgent.capabilities.touch;
    const nativeMkb = !!AppInterface && getGlobalPref(GlobalPref.NATIVE_MKB_MODE) === NativeMkbMode.ON;
    const blockTracking = getGlobalPref(GlobalPref.BLOCK_TRACKING);
    const remotePlay = !getGlobalPref(GlobalPref.BLOCK_FEATURES).includes(BlockFeature.REMOTE_PLAY);
    const volumeControl = getGlobalPref(GlobalPref.AUDIO_VOLUME_CONTROL_ENABLED);
    const combineSources = getGlobalPref(GlobalPref.STREAM_COMBINE_SOURCES);
    const touchMode = getGlobalPref(GlobalPref.TOUCH_CONTROLLER_MODE);

    const targets: Array<{ stem: string, discoverFrom?: string, patches: Array<AnyPatchName | false> }> = [
        {
            stem: 'shared-cone',
            patches: ['exposeReactCreateComponent', 'esmBroadcastPollingMode'],
        },
        {
            stem: 'CapabilitiesSystem',
            patches: [nativeMkb && 'esmEnableNativeMkb'],
        },
        {
            stem: 'StreamSessionRequest',
            patches: [
                'exposeStreamSession',
                'supportLocalCoOp',
                blockTracking && 'blockWebRtcStatsCollector',
                remotePlay && 'esmRemotePlayKeepAlive',
                remotePlay && touch && 'patchUpdateInputConfigurationAsync',
            ],
        },
        {
            stem: 'WebRtcStreamV1',
            patches: [
                'esmExposeInputChannel',
                'esmDisableGamepadOffload',
                'esmPatchPollGamepads',
                'esmPatchGamepadProcessor',
                'playVibration',
                getGlobalPref(GlobalPref.STREAM_PREVENT_RESOLUTION_DROPS) && 'patchStreamMetadata',
                volumeControl && !combineSources && 'esmPatchAudioMediaStream',
                volumeControl && combineSources && 'esmPatchCombinedAudioVideoMediaStream',
                combineSources && 'esmStreamCombineSources',
            ],
        },
        {
            stem: 'gameStreamAdapter',
            patches: [
                'patchXcloudTitleInfo',
                remotePlay && 'patchRemotePlayMkb',
                remotePlay && 'esmRemotePlayNativeMkb',
                remotePlay && 'esmRemotePlayResolutionAlias',
                'esmDisablePauseOnWindowBlur',
                getGlobalPref(GlobalPref.UI_DISABLE_FEEDBACK_DIALOG) && 'esmSkipFeedbackDialog',
                nativeMkb && 'patchMouseAndKeyboardEnabled',
                nativeMkb && 'disableNativeRequestPointerLock',
            ],
        },
        {
            // Touch Adaptation Kit
            stem: 'dist',
            discoverFrom: 'gameStreamAdapter',
            patches: touch ? [
                touchMode === TouchControllerMode.ALL && 'exposeTouchLayoutManager',
                getGlobalPref(GlobalPref.TOUCH_CONTROLLER_DEFAULT_OPACITY) !== 100 && 'patchTouchControlDefaultOpacity',
            ] : [],
        },
    ];

    return targets
        .map(target => ({ ...target, patches: target.patches.filter((p): p is AnyPatchName => !!p) }))
        .filter(target => target.patches.length > 0);
}

export class EsmPatcher {
    static status: { applied: AnyPatchName[], missing: AnyPatchName[], durationMs: number } | null = null;
    static readonly loaded = new Set<string>();
    static failure?: 'disabled' | 'failed';

    private static readonly CHUNK_REGEX = /(?:["'`]|\/|\.\/)([\w.\-]+?)-([\w\-]{8})\.js/g;
    private static readonly MANIFEST_REGEX = /\/assets\/manifest-[\w\-]+\.js/;

    static isSupported(): boolean {
        if (typeof HTMLScriptElement.supports === 'function' && !HTMLScriptElement.supports('importmap')) {
            return false;
        }

        // Patched chunks are loaded from blob: URLs, which the site's CSP doesn't allow.
        // A CSP without 'unsafe-eval' means it hasn't been relaxed.
        try {
            new Function('');
            return true;
        } catch (e) {
            return false;
        }
    }

    static init() {
        if (window.top !== window) {
            return;
        }

        try {
            BxEventBus.Script.on('patches.loaded', ({ patches }) => {
                for (const patch of patches) {
                    EsmPatcher.loaded.add(patch);
                }
            });
            EsmPatcher.run();
        } catch (e) {
            EsmPatcher.failure = 'failed';
            EsmPatcher.status = null;
            BxLogger.error(LOG_TAG, 'Failed to patch', e);
        }
    }

    private static getSync(url: string): string | null {
        try {
            const xhr = new XMLHttpRequest();
            xhr.open('GET', url, false);
            xhr.send();
            return xhr.status === 200 ? xhr.responseText : null;
        } catch (e) {
            return null;
        }
    }

    private static getManifestUrl(text: string): string | null {
        return EsmPatcher.MANIFEST_REGEX.exec(text)?.[0] || null;
    }

    private static discover(targets: EsmTarget[], texts: Map<string, string>): { manifest: string | null, entries: Array<[string, string]> } {
        const targetsMap = new Map(targets.map(target => [target.stem, target]));
        const html = EsmPatcher.getSync(window.location.href) || '';
        const manifest = EsmPatcher.getManifestUrl(html);

        const entries: Array<[string, string]> = [];
        const seen = new Set<string>();
        const queue: Array<{ from: string | null, text: string }> = [{ from: null, text: html }];
        if (manifest) {
            queue.push({ from: null, text: EsmPatcher.getSync(manifest) || '' });
        }

        while (queue.length) {
            const { from, text } = queue.shift()!;
            for (const match of text.matchAll(EsmPatcher.CHUNK_REGEX)) {
                const stem = match[1]!;
                const target = targetsMap.get(stem);
                if (!target || (target.discoverFrom && target.discoverFrom !== from)) {
                    continue;
                }

                const url = `${window.location.origin}/assets/${stem}-${match[2]}.js`;
                if (seen.has(url)) {
                    continue;
                }
                seen.add(url);

                const chunk = EsmPatcher.getSync(url);
                if (chunk === null) {
                    continue;
                }

                texts.set(url, chunk);
                entries.push([stem, url]);
                queue.push({ from: stem, text: chunk });
            }
        }

        return { manifest, entries };
    }

    // Make the patched chunk work from a blob: URL
    private static rewriteChunk(text: string, url: string): string {
        const origin = window.location.origin;
        text = text
            .replace(/(["'`])\.\/([\w.\-]+\.js)\1/g, (match, quote, file) => `${quote}${origin}/assets/${file}${quote}`)
            .replace(/\bimport\.meta\b/g, `(${JSON.stringify({ url })})`);

        // Relative & root-relative specifiers can't be resolved from a blob: URL,
        // so resolve dynamic imports' specifiers against the original URL (e.g. React Router's route modules)
        const resolver = `const __bxImport=(s,o)=>import(new URL(s,${JSON.stringify(url)}).href,o);`;
        return resolver + text.replace(/(?<![\w$.])import\(/g, '__bxImport(');
    }

    private static run() {
        const startTime = performance.now();
        const targets = buildTargets();
        if (!targets.length) {
            return;
        }

        const signature = SCRIPT_VERSION + '|' + JSON.stringify(targets);
        const disabledManifest = window.localStorage.getItem(StorageKey.ESM_PATCHES_DISABLED);

        let cache: EsmPatcherCache | null = null;
        try {
            cache = JSON.parse(window.localStorage.getItem(StorageKey.ESM_PATCHES_CACHE) || 'null');
        } catch (e) {}

        const texts = new Map<string, string>();
        let manifest: string | null = null;
        let entries: Array<[string, string]> = [];

        let fromCache = false;
        if (cache && cache.signature === signature && cache.targets.length > 0) {
            fromCache = true;
            manifest = cache.manifest;
            entries = cache.targets;
            for (const [, url] of entries) {
                const text = EsmPatcher.getSync(url);
                if (text === null) {
                    // Stale cache
                    fromCache = false;
                    texts.clear();
                    break;
                }
                texts.set(url, text);
            }
        }

        if (!fromCache) {
            ({ manifest, entries } = EsmPatcher.discover(targets, texts));
        }

        // An empty string means the version of the website is unknown
        if (disabledManifest !== null && disabledManifest === (manifest || '')) {
            EsmPatcher.failure = 'disabled';
            BxLogger.warning(LOG_TAG, 'Patching is disabled for this version of the website');
            return;
        }

        // Patch chunks
        const imports: Record<string, string> = {};
        const matchedEntries: Array<[string, string]> = [];
        const remainingPatches = new Set(targets.flatMap(target => target.patches));
        const appliedPatches: AnyPatchName[] = [];

        for (const [stem, url] of entries) {
            const target = targets.find(target => target.stem === stem);
            let text = texts.get(url);
            if (!target || !text) {
                continue;
            }

            const chunkPatches: AnyPatchName[] = [];
            for (const patchName of target.patches) {
                if (!remainingPatches.has(patchName)) {
                    continue;
                }

                let patched: string | false = false;
                try {
                    patched = getPatchFunction(patchName)(text);
                } catch (e) {
                    BxLogger.error(LOG_TAG, patchName, e);
                }

                if (patched) {
                    text = patched;
                    chunkPatches.push(patchName);
                    remainingPatches.delete(patchName);
                }
            }

            if (!chunkPatches.length) {
                continue;
            }

            appliedPatches.push(...chunkPatches);
            matchedEntries.push([stem, url]);

            // Lazy stream modules may not execute until the first game starts.
            const notify = `\n;window.BxEventBus.Script.emit("patches.loaded",{patches:${JSON.stringify(chunkPatches)}});`;
            const blob = new Blob([EsmPatcher.rewriteChunk(text, url), notify], { type: 'text/javascript' });
            imports[url] = URL.createObjectURL(blob);
            BxLogger.info(LOG_TAG, `✅ [${stem}] ${chunkPatches.join(', ')}`);
        }

        window.localStorage.setItem(StorageKey.ESM_PATCHES_CACHE, JSON.stringify({
            signature,
            manifest,
            targets: matchedEntries,
        } satisfies EsmPatcherCache));

        EsmPatcher.status = {
            applied: appliedPatches,
            missing: Array.from(remainingPatches),
            durationMs: Math.round(performance.now() - startTime),
        };

        if (remainingPatches.size) {
            BxLogger.warning(LOG_TAG, 'Missing patches', Array.from(remainingPatches));
        }

        if (!matchedEntries.length) {
            return;
        }

        EsmPatcher.installImportMap(imports);
        EsmPatcher.watchForProblems(new Set(Object.values(imports)), manifest, fromCache);

        BxLogger.info(LOG_TAG, `Done in ${EsmPatcher.status.durationMs}ms`);
    }

    private static installImportMap(imports: Record<string, string>) {
        // Has to be added before the page adds any module script or modulepreload link
        const $script = document.createElement('script');
        $script.type = 'importmap';
        $script.textContent = JSON.stringify({ imports });
        (document.documentElement || document).appendChild($script);

        // The import map is registered at this point. Remove it so it doesn't interfere with React's hydration.
        $script.remove();
    }

    private static watchForProblems(blobUrls: Set<string>, manifest: string | null, fromCache: boolean) {
        const reloadKey = 'BetterXcloud.EsmPatches.Reloaded';

        // Disable patching for this version of the website when a patched chunk fails to load
        let handled = false;
        const onBrokenChunk = (error: unknown) => {
            if (handled) {
                return;
            }
            handled = true;

            EsmPatcher.failure = 'failed';
            EsmPatcher.status = null;
            BxLogger.error(LOG_TAG, 'Patched chunk is broken, disabling patches', error);
            window.localStorage.setItem(StorageKey.ESM_PATCHES_DISABLED, manifest || '');
            window.localStorage.removeItem(StorageKey.ESM_PATCHES_CACHE);

            // Only reload once per session
            if (!window.sessionStorage.getItem(reloadKey + '.Broken')) {
                window.sessionStorage.setItem(reloadKey + '.Broken', '1');
                window.location.reload();
            }
        };

        const isFromPatchedChunk = (error: unknown) => {
            if (!(error instanceof SyntaxError)) {
                return false;
            }

            const stack = String(error.stack || '');
            return Array.from(blobUrls).some(url => stack.includes(url));
        };

        window.addEventListener('error', e => {
            if (e.filename && blobUrls.has(e.filename) && e.error instanceof SyntaxError) {
                onBrokenChunk(e.error);
            }
        }, true);

        // Chunks loaded with import()
        window.addEventListener('unhandledrejection', e => {
            isFromPatchedChunk(e.reason) && onBrokenChunk(e.reason);
        });

        if (!fromCache) {
            return;
        }

        // Check if the website has been updated since the cache was created
        document.addEventListener('DOMContentLoaded', () => {
            const $script = Array.from(document.querySelectorAll<HTMLScriptElement>('script[type=module]')).find($elm => !$elm.src && EsmPatcher.MANIFEST_REGEX.test($elm.textContent || ''));
            const currentManifest = $script ? EsmPatcher.getManifestUrl($script.textContent || '') : null;
            if (!currentManifest || currentManifest === manifest) {
                return;
            }

            BxLogger.warning(LOG_TAG, 'Website has been updated, refreshing patches');
            window.localStorage.removeItem(StorageKey.ESM_PATCHES_CACHE);

            // Only reload once per website version
            if (window.sessionStorage.getItem(reloadKey) !== currentManifest) {
                window.sessionStorage.setItem(reloadKey, currentManifest);
                window.location.reload();
            }
        }, { once: true });
    }
}
