<div align="center">
    <img src="https://raw.githubusercontent.com/redphx/better-xcloud/refs/heads/typescript/resources/logos/better-xcloud.png" width="256"/>  
    <h1>Better xCloud</h1>
    <!-- Latest Version Badge -->
    <a href="https://github.com/jonyee/better-xcloud/releases"><img src="https://img.shields.io/github/v/release/jonyee/better-xcloud?label=latest" alt="Latest version" /></a>
    <!-- Total Downloads Badge -->
    <a href="https://github.com/jonyee/better-xcloud/releases"><img src="https://img.shields.io/github/downloads/jonyee/better-xcloud/total?color=%23e15f2c" alt="Total downloads" /></a>
    <!-- Total Stars Badge -->
    <a href="https://github.com/redphx/better-xcloud/stargazers"><img src="https://img.shields.io/github/stars/redphx/better-xcloud?color=%23cca400" alt="Total stars" /></a>
</div>

Better xCloud adds streaming controls and Remote Play settings to [xbox.com/play](https://www.xbox.com/play). Support for [play.xbox.com](https://play.xbox.com) is experimental.

> [!WARNING]
> I only provide Better xCloud on the official repos. Don't download it from anywhere else  
> Fake websites:
>   - betterxcloud.com
>   - betterxcloud.net

> [!IMPORTANT]  
> I only accept pull requests for:
> - Custom touch controls
> - Bug fixes
> AI Slop PRs will be ignored

**Supported platforms:**  
- Windows
- macOS
- Linux, SteamOS (including Steam Deck)
- Android, Android TV (including Meta Quest VR Headsets): [redphx/better-xcloud-android](https://github.com/redphx/better-xcloud-android)
- iOS, iPadOS

This script makes me spend more time with xCloud, and I hope the same thing happens to you.  
If you like this project please give it a 🌟. Thank you 🙏.

## How to install

Choose either the Tampermonkey script or the browser extension. To use `play.xbox.com`, disable **Opt-out play.xbox.com** in Tampermonkey.

### Browser extension for play.xbox.com

The optional extension enables streaming features such as Remote Play resolution selection. It also works on `www.xbox.com/play`.

> [!WARNING]
> The extension removes the Content Security Policy from `https://play.xbox.com/` HTML pages, including those fetched by Xbox's service worker, so the browser can load modified streaming modules. This reduces protection against unwanted scripts on those pages. The Tampermonkey script leaves the policy intact.

1. Extract `better-xcloud-extension.zip` from a [fork release](https://github.com/jonyee/better-xcloud/releases) that includes it. To build from source instead, run `bun install --frozen-lockfile` and `bun build.ts --version 6.7.14.5 --variant full --extension`. Use the resulting `dist/extension` folder.
2. Disable the Better xCloud userscript in Tampermonkey to avoid running it twice.
3. In Edge, open `edge://extensions`. In Chrome, open `chrome://extensions`. Turn on **Developer mode**, select **Load unpacked**, and select the folder containing `manifest.json`. In Firefox 128 or later, use `about:debugging` > **This Firefox** > **Load Temporary Add-on**, select `manifest.json`, and allow access to `play.xbox.com`.
4. Reload [play.xbox.com](https://play.xbox.com) and open **Remote Play**. Choose **Target resolution** above the console list, then select your console to connect. Better xCloud saves your choice and also shows it in **Remote Play** settings.

### Quick actions on play.xbox.com

During a stream, expand Xbox's **Quick actions**. Use **Better xCloud** to open settings, **Stream stats** to pin or hide the stats bar, **Reload page** to refresh the stream, or **Back to home** to leave the stream page. Better xCloud pauses its keyboard shortcuts and emulated input while you're using menus or another window.

With **Quick Glance** enabled, expanding Quick actions shows the received video resolution, frame rate, bitrate, and round-trip network latency. The received resolution can differ from **Target resolution**. A dash means a measurement isn't available yet. To customize the pinned bar, open **Better xCloud** > **Stream stats**.

Under **Advanced** > **Patch diagnostics**, **Loaded** means the modified Xbox module ran. Some modules load only when you start streaming. **Missing** means Better xCloud couldn't apply a patch to this version of the site. The Tampermonkey script doesn't apply module patches on the new site.

The new site doesn't yet support Better xCloud's console picker, Guide buttons, home page section controls, or custom game card icons.

### Tampermonkey

**[Install Better xCloud (jonyee fork)](https://github.com/jonyee/better-xcloud/releases/latest/download/better-xcloud.user.js)** in Tampermonkey, then reload Xbox Cloud Gaming. New-site support starts with the first release that includes the extension. The userscript alone can't modify the new site's streaming modules.

If you installed the upstream script or a previous test build, use this link once to replace it. Enable automatic updates for Better xCloud in Tampermonkey if you previously disabled them. The new script checks this fork's [releases](https://github.com/jonyee/better-xcloud/releases), not upstream.

On the legacy site, open **Remote Play** > **Target resolution** in the top bar. On both sites, **720p (HQ)** and **1440p** are specific to Remote Play, not the main **Stream** settings. For 1440p, set your Xbox Series X|S display output to 1440p or 4K UHD.

Visit the [upstream installation guide](https://better-xcloud.github.io) for other devices.

## Publishing a fork release

After merging into `typescript`, tag the merged commit with `v` followed by the upstream version and an increasing fork revision. For example, to publish the release after `v6.7.14.1` (assuming `fork` points to `jonyee/better-xcloud`):

```sh
git fetch fork typescript
git tag v6.7.14.2 FETCH_HEAD
git push fork refs/tags/v6.7.14.2
```

[GitHub Actions](https://github.com/jonyee/better-xcloud/actions/workflows/release.yml) type-checks and builds the tagged source, then publishes `better-xcloud.user.js`, `better-xcloud.meta.js`, `better-xcloud-extension.zip`, and `opt-out-play-xbox-com.user.js`. When you change the opt-out script, bump its `@version` in `scripts/opt-out-play-xbox-com.user.js` so Tampermonkey detects the update.

## Full documentations
- For the full details please visit: [**better-xcloud.github.io**](https://better-xcloud.github.io)  
- [Demo video](https://youtu.be/hyp69Jrb2sQ)

## Return to the legacy site

If you prefer `xbox.com/play`, [install the optional opt-out script](https://github.com/jonyee/better-xcloud/releases/latest/download/opt-out-play-xbox-com.user.js) in Tampermonkey and reload the page. Xbox may still redirect you to the new site.

### Exit the preview manually

1. Sign in to [play.xbox.com](https://play.xbox.com).
2. Open your profile menu and select **Exit preview**.
3. Submit your feedback or select **Cancel**. Xbox should return you to `xbox.com/play`.
4. If you use the Better xCloud Android app, force close it and reopen it. Clear the app cache if needed.

<img height="400" alt="image" src="https://github.com/user-attachments/assets/1b66be2f-3ece-46f4-85b7-e0721e03a383" />

⚠️ Please DO NOT report **Better xCloud**'s bugs on [/r/xcloud subreddit](https://reddit.com/r/xcloud/). Report bugs in [Issues](https://github.com/redphx/better-xcloud/issues) or [Telegram channel](https://t.me/betterxcloud) instead.

## Donation
If you think this project is useful and want to support future developments, please consider making a donate via [my Ko-fi page](https://ko-fi.com/redphx).  
Or you can give this project a star, that's also helpful.  
Thank you.  

## Translation  
Help translating **Better xCloud** to another languagues using [Crowdin](https://crowdin.com/project/better-xcloud).  
Use [this post](https://github.com/redphx/better-xcloud/discussions/131) for discussion. 

## Acknowledgements  
- The mouse controlling feature is heavily inspired by the "Mouse spinning" feature in [Yuzu emulator](https://github.com/yuzu-emu/yuzu-mainline)
- [n-thumann/xbox-cloud-server-selector](https://github.com/n-thumann/xbox-cloud-server-selector) for the idea of IPv6 feature
- Icons by [Phosphor Icons](https://phosphoricons.com)
- [PromptFont](https://shinmera.com/promptfont) by Yukari "Shinmera" Hafner

## Disclaimers  
- Use it at your own risk.
- This project is not affiliated with Xbox in any way. All Xbox logos/icons/trademarks are copyright of their respective owners.
