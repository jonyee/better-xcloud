import { BxEvent } from "@/utils/bx-event";
import { BxEventBus } from "@/utils/bx-event-bus";
import { BxIcon, type BxIconRaw } from "@/utils/bx-icon";
import { BxLogger } from "@/utils/bx-logger";
import { STATES } from "@/utils/global";
import { ButtonStyle, CE, createButton } from "@/utils/html";
import { getHomeUrl } from "@/utils/site";
import type { StreamSettingsData } from "@/utils/stream-settings";
import { t } from "@/utils/translation";
import { SettingsDialog } from "../ui/dialog/settings-dialog";
import { StreamBadges } from "./stream-badges";
import { StreamStats } from "./stream-stats";

const TOGGLE = 'button[data-testid="stream-quick-actions-toggle"]';

function action(icon: BxIconRaw, title: string, onClick: () => void) {
    return createButton({
        icon, title, onClick,
        attributes: { 'aria-label': title },
        style: ButtonStyle.GHOST | ButtonStyle.FOCUSABLE,
    });
}

export function setupPlayXboxStreamUi() {
    let pollingMode: StreamSettingsData['xCloudPollingMode'] | undefined;
    let expanded = false;
    let $toggle: HTMLButtonElement | null = null;
    let $menu: HTMLElement | null = null;
    let listeners: AbortController | undefined;

    const $stats = action(BxIcon.STREAM_STATS, t('stream-stats'), () => StreamStats.getInstance().toggle());
    $stats.setAttribute('aria-pressed', 'false');
    const $actions = CE('div', { class: 'bx-quick-actions', role: 'group', 'aria-label': t('better-xcloud') },
        action(BxIcon.BETTER_XCLOUD, t('better-xcloud'), () => SettingsDialog.getInstance().show()),
        $stats,
        action(BxIcon.REFRESH, t('reload-page'), () => {
            if (confirm(t('confirm-reload-stream'))) {
                window.location.reload();
            }
        }),
        action(BxIcon.HOME, t('back-to-home'), () => {
            if (confirm(t('back-to-home-confirm'))) {
                window.location.assign(getHomeUrl());
            }
        }),
    );

    const updateFocus = () => {
        // Without module patches, rely on visible Xbox menus and browser focus.
        const xboxDialog = pollingMode === undefined && document.querySelector('[role="dialog"]:not([aria-hidden="true"], [hidden], [inert])');
        const blocked = !STATES.isPlaying || !document.hasFocus() || document.hidden || expanded || $menu ||
            window.BX_EXPOSED.disableGamepadPolling || xboxDialog ||
            document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');
        const mode = blocked ? 'all' : pollingMode ?? 'none';
        if (window.BX_STREAM_SETTINGS.xCloudPollingMode !== mode) {
            window.BX_STREAM_SETTINGS.xCloudPollingMode = mode;
            BxEvent.dispatch(window, BxEvent.XCLOUD_POLLING_MODE_CHANGED);
        }
    };

    const updateHud = () => {
        $toggle = document.querySelector<HTMLButtonElement>(TOGGLE);
        // Xbox measures this row to position the drawer on either side of the screen.
        const $row = $toggle?.previousElementSibling?.matches('[aria-hidden]') ?
            $toggle.previousElementSibling : document.getElementById('NexusId')?.parentElement;
        if ($toggle && $row && $actions.parentElement !== $row) {
            $row.appendChild($actions);
        } else if (!$toggle && $actions.isConnected) {
            $actions.remove();
        }

        const $nextMenu = document.querySelector<HTMLElement>('#game-stream [role="menubar"]');
        if ($nextMenu !== $menu) {
            $menu = $nextMenu;
            if ($menu && STATES.currentStream.peerConnection) {
                StreamBadges.getInstance().render().then($badges => {
                    if ($nextMenu === $menu && $nextMenu?.isConnected) {
                        $nextMenu.appendChild($badges);
                    }
                }).catch(error => BxLogger.error('StreamBadges', 'Failed to render stream badges', error));
            }
        }

        const open = $toggle?.getAttribute('aria-expanded') === 'true' && !$toggle.closest('[hidden], [inert], [aria-hidden="true"]');
        if (open !== expanded) {
            expanded = open;
            BxEventBus.Stream.emit('ui.streamHud.rendered', { expanded });
        }
        updateFocus();
    };

    const observer = new MutationObserver(updateHud);
    BxEventBus.Stream.on('ui.stats.changed', ({ pinned }) => $stats.setAttribute('aria-pressed', String(pinned)));
    BxEventBus.Stream.on('ui.pollingMode.changed', ({ mode }) => {
        pollingMode = mode;
        if (STATES.isPlaying) {
            updateFocus();
        }
    });

    // Dialog events fire before the manager has switched gamepad polling.
    const onDialogChanged = () => queueMicrotask(updateFocus);
    BxEventBus.Stream.on('state.playing', () => {
        if (listeners) {
            return;
        }
        listeners = new AbortController();
        const { signal } = listeners;
        window.BX_EXPOSED.showStreamMenu = () => $toggle?.click();
        window.addEventListener('blur', updateFocus, { signal });
        window.addEventListener('focus', updateFocus, { signal });
        document.addEventListener('visibilitychange', updateFocus, { signal });
        document.addEventListener('focusin', updateFocus, { signal });
        document.addEventListener('focusout', onDialogChanged, { signal });
        BxEventBus.Script.on('dialog.shown', onDialogChanged);
        BxEventBus.Script.on('dialog.dismissed', onDialogChanged);
        observer.observe(document.body, {
            subtree: true, childList: true,
            attributeFilter: ['aria-expanded', 'hidden', 'inert', 'aria-hidden'],
        });
        updateHud();
    });

    BxEventBus.Stream.on('state.stopped', () => {
        if (!listeners) {
            return;
        }
        observer.disconnect();
        listeners.abort();
        listeners = undefined;
        BxEventBus.Script.off('dialog.shown', onDialogChanged);
        BxEventBus.Script.off('dialog.dismissed', onDialogChanged);
        delete window.BX_EXPOSED.showStreamMenu;
        $actions.remove();
        $toggle = null;
        $menu = null;
        expanded = false;
        pollingMode = undefined;
        updateFocus();
    });
}
