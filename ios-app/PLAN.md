# Name Pond for iPhone: project plan

Goal: ship the existing Name Pond web app as a native iPhone app on the App Store, free, offline, private.

## Approach
Wrap the web app in a Capacitor iOS shell (WKWebView inside a real Xcode project). This reuses 100% of the UI and logic, keeps iteration fast, and adds native features that matter for App Review.

## Phases
| # | Phase | Output | Status |
|---|-------|--------|--------|
| 1 | Offline bundle | Fonts bundled locally; no CDN/network calls; app-style CSS (no text selection, no zoom, safe areas) | Done, verified 0 external requests |
| 2 | Native hooks | Haptics on key actions, iOS share sheet for shortlist image, storage mirrored to native Preferences (survives WebView storage eviction) | Done |
| 3 | iOS project | Capacitor project, iPhone-only, portrait-only, iOS 15+, status bar and splash config | Done |
| 4 | Brand assets | 1024 app icon, launch screen | Done |
| 5 | Compliance | Privacy manifest, encryption flag, privacy policy, third-party notices, "Data Not Collected" label | Done (policy needs your email and hosting) |
| 6 | Store assets | Screenshots at 6.9" and 6.5", listing copy, review notes | Done |
| 7 | Build and test (needs Mac) | Run on simulator and a real iPhone; fix any device-only issues | **You** |
| 8 | TestFlight | Archive, upload, internal then external beta | **You** |
| 9 | Submit | App Store Connect metadata, review, release | **You** |

## Requirements only you can provide
- A Mac with Xcode 16 or newer
- Apple Developer Program membership (US$99/year)
- Your own bundle ID (placeholder: app.namepond.baby) and Team
- A hosted privacy policy URL, a support URL and a contact email

## Risks and mitigations
| Risk | Mitigation |
|------|-----------|
| Guideline 4.2 "minimum functionality" (web-wrapper rejection) | Real native features (haptics, share sheet, native storage), offline, polished native-feeling UX, review notes explain them |
| Name meanings, nicknames and pronunciations are AI-generated or hand-written and not verified | In-app and store disclaimer. Consider a review pass before launch |
| Dataset is US-only (SSA) | Say so in the listing. Roadmap: international names |
| Real-device quirks (touch drag-to-rank, TTS voices, scroll bounce) not testable here | TestFlight pass using the checklist in LAUNCH-GUIDE.md |
| Bundle ID or team mismatch at signing | Change in Xcode, Signing and Capabilities |

## Added after first review
Data audit, shorter setup, night theme, Dynamic Type, deep links, daily notification, automated tests.

## Not in v1 (roadmap)
Home screen widget (needs Swift/WidgetKit), iCloud sync between partners, App Store preview video, iPad layout, localization, human review of name meanings.
