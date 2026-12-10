<div align="center">
    <img src="https://raw.githubusercontent.com/redphx/better-xcloud/refs/heads/typescript/resources/logos/better-xcloud.png" width="256"/>  
    <h1>Better xCloud</h1>
    <!-- Latest Version Badge -->
    <a href="https://github.com/redphx/better-xcloud/releases"><img src="https://img.shields.io/github/v/release/redphx/better-xcloud?label=latest" alt="Latest version" /></a>
    <!-- Total Downloads Badge -->
    <a href="https://github.com/redphx/better-xcloud/releases"><img src="https://img.shields.io/github/downloads/redphx/better-xcloud/total?color=%23e15f2c" alt="Total downloads" /></a>
    <!-- Total Stars Badge -->
    <a href="https://github.com/redphx/better-xcloud/stargazers"><img src="https://img.shields.io/github/stars/redphx/better-xcloud?color=%23cca400" alt="Total stars" /></a>
</div>

### Improve Xbox Cloud Gaming (xCloud) experience on [xbox.com/play](https://www.xbox.com/play) and [play.xbox.com](https://play.xbox.com) (preview). It also allows you to use Remote Play on the xCloud website.  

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
Visit the [home page](https://better-xcloud.github.io) to know how to install Better xCloud on your device.

## Full documentations
- For the full details please visit: [**better-xcloud.github.io**](https://better-xcloud.github.io)  
- [Demo video](https://youtu.be/hyp69Jrb2sQ)

## ⚠️ UPDATE Nov 06

### play.xbox.com (preview)

The new `play.xbox.com` website loads its code as native ES modules and blocks modified code with its Content Security Policy, so a userscript alone can't patch it. To use Better xCloud there, use the browser extension:

1. Build it: `bun build.ts --version <version> --extension` (output: `dist/extension`)
2. Load it as an unpacked extension:
    - Chrome/Edge: `chrome://extensions` > enable `Developer mode` > `Load unpacked` > select `dist/extension`
    - Firefox 128+: `about:debugging` > `This Firefox` > `Load Temporary Add-on...` > select `dist/extension/manifest.json`, then allow the extension to access `play.xbox.com`
3. Disable the Better xCloud userscript if you have it installed

The extension removes the Content Security Policy of `play.xbox.com` and runs Better xCloud before the website's code. Without it the userscript still runs on `play.xbox.com`, but features that need to modify the website's code are disabled.

Not available on `play.xbox.com` yet: Better xCloud's buttons in the stream menu & Guide, hiding sections on the home page, custom game card icons, Remote Play's popup (use the website's Remote Play page instead).

### Opt-out of play.xbox.com

If it redirects you to `play.xbox.com` and you prefer `xbox.com/play`, you can opt-out by:  

1. Log in to the `play.xbox.com` website
2. Press on the profile image at top-right, select `Exit preview`
3. Fill the dialog or press `Cancel` if you want
4. You will be redirected to `xbox.com/play`
5. If you're using Better xCloud Android app, make sure to force close it and open again (clear app cache if needed)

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
