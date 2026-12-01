# 🎯 Product requirements — V1

## Problem

Users repeatedly type the same personal, academic and professional details across websites. Standard autofill does not reliably support arbitrary questions such as GitHub URL, college, or a reusable introduction. Users also want quick help improving their own English answers.

## Product

Ditto is a browser extension for anyone who fills forms frequently. Save information once, use it on different websites, and optionally improve written answers through Groq. One profile per device, no login, no sync, no hosted backend.

## Core user journeys

- **Setup:** Install from GitHub Releases, allow browser site access at installation, and add saved information.
- **Autofill:** Visit a permitted page → form detected → top-right card appears with match count → click Autofill → review result and Undo if needed.
- **New information:** Open settings, add a label, value and optional aliases. New entries become available to other forms immediately.
- **Writing:** Type in an eligible field → click the pencil sparkle → spelling and grammar are corrected in the field.
- **Transfer:** Export profile JSON on one device and import on another. Re-enter API key separately.

## Requirements / acceptance

| ID | Feature | Done when |
|---|---|---|
| P01 | Profile | Add/edit/delete arbitrary fields; survive restart; validate inputs. |
| P02 | Detection | Identify visible standard inputs and supported Google Forms questions, including dynamically rendered fields. |
| P03 | Page card | Show once per page when confident matches exist; dismiss or reopen; never cover form controls. |
| P04 | Matching | Handle common label variants and custom aliases; skip uncertain or conflicting fields. |
| P05 | Fill | Fill empty fields only, never submit; report actual results. |
| P06 | Undo | Restore only unchanged values from the last batch. |
| P07 | Writing | Explicit Groq request with in-place correction, loading, cancellation and error feedback. |
| P08 | Tone preservation | Correct only English spelling, grammar and necessary punctuation. Preserve wording, tone, names and numbers wherever possible. |
| P09 | Portability | Validated JSON import/export; exclude API key; confirm replacement/merge. |
| P10 | Detection controls | The card appears automatically on supported pages. The user can pause detection globally or restrict browser site access. |
| P11 | Distribution | Chromium ZIP from GitHub; documented manual install/update. |

## Scope boundaries

**V1:** Text, email, telephone, URL, textarea and safe compatible native controls (e.g. a select with an exact option). One active form group; explicit selection when ambiguous. Desktop Chromium (Chrome/Brave/Edge) after testing. Firefox Android follows as a signed build, not a release blocker.

**Not V1:** Cloud sync, accounts, payments, full answer generation from a profile, automatic application/submission, auto-learning from all typing, resume parsing, file uploads, passwords/OTP/payment fields, CAPTCHA, canvas editors or complex rich-text widgets or guaranteed all-site support.

## Success targets (not measured yet)

- All curated unambiguous field fixtures match correctly; zero known wrong or sensitive-field fills in the release test suite.
- Autofill functions offline; no AI calls until requested.
- Initial scan and match target under 200 ms on typical fixture pages; no noticeable typing lag.
- Writing preserves facts, language intent and meaning; targets must be evaluated before public claims.
