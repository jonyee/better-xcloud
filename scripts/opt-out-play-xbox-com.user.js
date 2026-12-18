// ==UserScript==
// @name         Opt-out play.xbox.com
// @namespace    https://github.com/redphx
// @version      2026-12-17
// @description  Ask Xbox to exit the play.xbox.com preview and return to xbox.com/play (jonyee fork)
// @author       redphx
// @match        https://play.xbox.com/*
// @noframes
// @run-at       document-start
// @grant        none
// @updateURL    https://github.com/jonyee/better-xcloud/releases/latest/download/opt-out-play-xbox-com.user.js
// @downloadURL  https://github.com/jonyee/better-xcloud/releases/latest/download/opt-out-play-xbox-com.user.js
// ==/UserScript==
'use strict';

if (location.hostname === 'play.xbox.com' && !location.pathname.startsWith('/migration/')) {
    // Xbox can send the browser straight back to the preview.
    const attempted = 'better-xcloud.opt-out-attempted';
    if (!sessionStorage.getItem(attempted)) {
        sessionStorage.setItem(attempted, '1');
        const optOut = new URL('/migration/clear', location.origin);
        optOut.searchParams.set('returnUrl', 'https://www.xbox.com/play');
        location.replace(optOut.href);
    }
}
