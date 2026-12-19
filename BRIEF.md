# Name Pond: improvement brief (Dec 2026)

Audience: expecting parents choosing a name together, often one on a phone and one on a laptop.
Job of the app: help two people agree on a name without an account, ads or pressure.
Where it wins: free, private, offline, no sign-up, and it learns *why* you like a name.
Where rivals win: swipe-first browsing, live partner pairing, big brands (Nameberry, BabyCenter).
Design rule: keep the storybook pond. Fix what is broken, add desktop affordances, do not re-skin.

## From the accessibility review (WCAG 2.1 AA)
| # | Finding | Fix |
|---|---------|-----|
| A1 | Viewport blocks pinch zoom (maximum-scale=1, user-scalable=no): fails 1.4.4 | Allow zoom on the web build |
| A2 | Hint text (11px, white on mid-blue water) is about 3.7:1 | Larger, on a soft dark pill, 4.5:1 or better |
| A3 | View buttons (All, Liked, Kept, Matches) are 38px tall: below 44px | min-height 44px |
| A4 | Detail and menu panels have no dialog role or label; focus is not moved in or returned | role, aria-label, focus in on open and back to the opener on close |
| A5 | Esc, Back button and keyboard shortcuts are missing | Esc closes everything; Back closes the open panel; L, K, H, arrows |

## From the design critique
- Strength to keep: the pond is the memorable moment; ducks, fireflies and paper-cut shapes are distinctive.
- D1 Hover and pointer feedback is absent on desktop: add hover lift, cursor and a meaning tooltip on bubbles.
- D2 Touch wording ("Tap", "press and hold") shows on desktop: switch to "Click" and give the shortlist image a Download button.
- D3 A keyboard-shortcut cheat sheet should exist for people who use a mouse and keyboard.

## From the UX copy review
- C1 Empty states should say what to do next, in the same verb the button uses.
- C2 One verb per action everywhere: Like, Keep, Remove (already consistent; keep).
- C3 Trust line at the first step: "Free, private, works offline. No account."

## From the SEO audit and competitive scan
- S1 No canonical URL, social image, Twitter card, structured data, robots.txt, sitemap or 404 page.
- S2 Title is just "Name Pond": say what it is ("baby name picker for couples").
- S3 Positioning vs rivals: they are swipe, account and purchase based. Lead with "no account, no ads, works offline" and "tells you why a name fits".

## Out of scope for now (backlog)
Swipe mode, live partner sync (needs a server), a voice picker, CSV export, printable shortlist.

## Acceptance
All existing tests still pass, new tests cover keyboard shortcuts, Back button and dialog focus, and the zoom restriction is gone.
