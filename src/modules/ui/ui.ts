import { CE } from "@utils/html";
import { getHomeUrl, IS_PLAY_XBOX_COM } from "@/utils/site";


export function localRedirect(path: string) {
    const url = getHomeUrl() + path;

    // There's no #PageContent element on play.xbox.com
    if (IS_PLAY_XBOX_COM) {
        window.location.assign(url);
        return;
    }

    const $pageContent = document.getElementById('PageContent');
    if (!$pageContent) {
        return;
    }

    const $anchor = CE('a', {
            href: url,
            class: 'bx-hidden bx-offscreen',
        }, '');
    $anchor.addEventListener('click', e => {
        // Remove element after clicking on it
        window.setTimeout(() => {
            $pageContent.removeChild($anchor);
        }, 1000);
    });

    $pageContent.appendChild($anchor);
    $anchor.click();
}

window.localRedirect = localRedirect;
