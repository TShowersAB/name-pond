# Launch guide: from this folder to the App Store

## 0. What is already done
The Xcode project is generated and configured (iPhone-only, portrait, iOS 15+, icon, launch screen, privacy manifest, encryption flag). The web app lives at the repo root; `npm run sync` copies it into `www/` and into Xcode. It has not been compiled or signed yet, because that needs macOS and Xcode.

## 1. One-time setup on your Mac
1. Install Xcode (App Store), open it once, accept the license.
2. Install Node 20+ (https://nodejs.org).
3. Join the Apple Developer Program (https://developer.apple.com/programs/).
4. Clone the repo (or use GitHub Desktop), then in Terminal: `cd name-pond/ios-app && npm install`

## 2. Open and run
```
npm run sync
npm run open
```
In Xcode: select the **App** target, then **Signing & Capabilities**:
- Check "Automatically manage signing", pick your **Team**
- Change **Bundle Identifier** from `app.namepond.baby` to your own (e.g. `com.yourname.namepond`). Also update `appId` in `capacitor.config.json` to match, then run `npm run sync`.
- Pick an iPhone simulator, press Run.

Note: this Capacitor version uses Swift Package Manager, so there are no CocoaPods. Xcode resolves the packages on first open (needs internet once).

## 3. Test on a real iPhone (important)
Plug in your phone, enable Developer Mode (Settings, Privacy and Security), choose it as the run destination. Checklist:
- [ ] Cabin intro plays, Skip works, setup flow completes
- [ ] Names float and tap smoothly; no page bounce or pinch-zoom
- [ ] Hear it works (speaker on, silent switch considered); slow second tap works
- [ ] Drag to rank on the Shortlist works with a finger
- [ ] Swipe left/right on suggestions
- [ ] Share image opens the iOS share sheet
- [ ] Haptics fire on Keep, Add, Finish setup
- [ ] Kill and relaunch: names are still there
- [ ] Airplane mode: everything still works
- [ ] Notch and home indicator don't cover buttons

If any layout item fails, fix `index.html` at the repo root, run `npm run sync`, run again.

Also check the features added since the first plan:
- [ ] Save your pond: the sign-in email link opens the website, not the app. Signing in from the app currently needs the 6-digit code option (see the Supabase notes) or a Universal Link on your own domain.
- [ ] Settings opens; time of day, animations switch, removed names and Report a bug work
- [ ] The anonymous usage card appears once after setup, and "No thanks" sends nothing

## 4. App Store Connect
1. https://appstoreconnect.apple.com, My Apps, + New App (iOS, your bundle ID, SKU anything).
2. Paste listing text from `store/listing.md`. Upload `store/screenshots/` (6.9" set; 6.5" if asked).
3. Privacy policy URL: `https://tshowersab.github.io/name-pond/docs/privacy-policy.html`. Support URL: `https://tshowersab.github.io/name-pond/docs/support.html`.
4. App Privacy: answer as listed under "App Privacy" in `store/listing.md` (email and saved pond for accounts; device ID, usage and country for opt-in analytics; no tracking). Age rating: all "None" (4+). Export compliance is pre-answered by `ITSAppUsesNonExemptEncryption=false`.
5. In Xcode: set destination "Any iOS Device (arm64)", **Product, Archive**, then **Distribute App, App Store Connect, Upload**.
6. Back in App Store Connect: TestFlight (test with friends and your partner), then attach the build to version 1.0 and **Submit for Review**. Paste the review notes from the listing file.

## 5. Updating the app
Edit the web app at the repo root, `npm run sync`, bump **Version/Build** in Xcode, Archive, Upload.

## Before submitting: three small to-dos
1. **Rate link:** after you create the app in App Store Connect, copy its numeric Apple ID into `APPSTORE_ID` in the root `index.html`, then `npm run sync`. The "Rate Name Pond" link appears once it is set.
2. **Notifications:** test the toggle in Settings on your phone (iOS will ask permission). It schedules the next 14 mornings and refreshes each time the app opens.
3. **Partner links:** `namepond://import?code=...` works when tapped, but Messages often shows custom links as plain text. The reliable path is still Share code, then paste into Import a code. Tappable links would need a Universal Link on a domain you own.

## Automated tests
From the repo root: `pip install playwright && playwright install chromium && python3 tests/run.py`. It covers data, setup, offline use, haptics, share, deep links, notifications, Settings, likes, consent, night mode, scenery and layout at phone to desktop sizes. GitHub Actions runs it on every push.

## Known limitations
- Name meanings, nicknames and pronunciations are not human-verified.
- Data is U.S. births only.
- The in-menu image share needs iOS 15 or newer.

## Changelog
- v1.0 optimizations: tap-delay and overscroll fixes, keyboard handling (sheet lifts and field scrolls into view), haptics on swipe/pass/drag-reorder/match, animations pause when backgrounded, automatic "lite" mode (scene extras off) if the phone can't hold ~40fps, name list loads after the first frame, Share code button (iOS share sheet) for partner votes.
- Round 2: data audit (docs/DATA-AUDIT.md), 5-step setup with optional fine-tune, night theme that follows dark mode, Dynamic Type (up to 135%), deep-link import, optional daily name notification, Rate link, automated tests.
- Not done: Home Screen widget, iCloud sync, App Store preview video, splitting the app into modules.

## Turning on ads (when you're ready)
The ad timing rules are built into `index.html` (search for `ADS_CFG`) and are switched off.
Rules: never in someone's first session, never in a session's first 5 active minutes, only right after a name panel or the menu closes, at least 4.5 active minutes apart, and a "Sorry for the ad, it helps pay the bills!" note shows after each ad.

1. **iPhone (AdMob):** create an AdMob app and an *interstitial* ad unit. Put the app id in `ios/App/App/Info.plist` (`GADApplicationIdentifier`, currently Google's test id) and add the full SKAdNetwork list from Google's iOS guide. Put the unit id in `ADS_CFG.iosUnit`, set `ADS_CFG.on=true`, keep `testAds:true` until you've seen a test ad on your phone, then set it to `false`.
2. **Web (Ad Placement API):** needs your own domain and approval for Google's Ad Placement API. Put your publisher id (`ca-pub-...`) in `ADS_CFG.webClient`, and add `ads.txt` at the site root.
3. **Before release:** update `docs/privacy-policy.html`, `PrivacyInfo.xcprivacy` and the App Privacy answers in `store/listing.md` to declare advertising data, the device ID used for ads and tracking (if users allow it).
4. **Preview without an ad account:** open the site with `?adtest=1` to see a stand-in ad at the same moments (`?adtest=0` turns it off).
