import { BxEvent } from "@utils/bx-event";
import { LoadingScreen } from "@modules/loading-screen";
import { BxEventBus } from "./bx-event-bus";
import { NavigationDialogManager } from "@/modules/ui/dialog/navigation-dialog";
import { IS_PLAY_XBOX_COM, isStreamPage } from "./site";

export function patchHistoryMethod(type: 'pushState' | 'replaceState') {
    const orig = window.history[type];

    return function(this: History, ...args: Parameters<History['pushState']>) {
        const currentPath = window.location.pathname;
        const inStream = IS_PLAY_XBOX_COM && isStreamPage(currentPath);
        if (!inStream) {
            BxEvent.dispatch(window, BxEvent.POPSTATE, { arguments: args });
        }

        orig.apply(this, args);
        // Menu changes can replace history state without leaving the stream.
        if (inStream && window.location.pathname !== currentPath) {
            BxEvent.dispatch(window, BxEvent.POPSTATE, { arguments: args });
        }
    };
};


export function onHistoryChanged(e: PopStateEvent) {
    // @ts-ignore
    if (e && e.arguments && e.arguments[0] && e.arguments[0].origin === 'better-xcloud') {
        return;
    }

    // Hide Navigation dialog
    NavigationDialogManager.getInstance().hide();

    LoadingScreen.reset();
    BxEventBus.Stream.emit('state.stopped', {});
}
