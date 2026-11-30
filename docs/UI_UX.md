# 🎨 UI / UX

## Design direction

Quiet, minimal, fast. Ditto is a utility, not a dashboard-heavy SaaS. Use a neutral background, subtle borders, a single violet accent (#7C3AED), rounded 10–12px corners, clear typography and Lucide icons. Light/dark via system preference. No remote fonts, heavy animations or unnecessary decorative elements.

## 1. In-page autofill card

```text
┌───────────────────────────────┐
│ ⚡ Ditto                    × │
│ 5 matching fields found       │
│ [       Autofill form       ] │
└───────────────────────────────┘
```

Top-right, approximately 300px wide on desktop, with 16px inset. Non-modal and dismissible. Show only when at least one eligible confident empty-field match exists. If several form groups match, let the user choose; show counts for selected group. After filling show “4 filled · 1 skipped” and Undo. Suppress until reopened or the user navigates after dismissal. On narrow/mobile viewports, use a compact card positioned away from active fields and the keyboard. Never block normal website interaction.

## 2. Toolbar popup

```text
┌───────────────────────────────┐
│ ⚡ Ditto         [Enabled ●] │
│ This site: Allowed            │
│ [ Autofill / Show form card ] │
│                               │
│ Saved information          →  │
│ Writing assistant          →  │
│ Settings                  →  │
└───────────────────────────────┘
```

One quick action and simple navigation. Disabled/no-access/no-match states explain next steps. Do not reveal saved personal values in the toolbar by default.

## 3. Settings page

Single responsive page with **Saved information**, **Writing**, **Privacy & data** sections. Searchable field list with label/value, optional aliases, edit/delete and Add field. Provide common field suggestions (name, email, phone, GitHub, LinkedIn, portfolio, education) but do not require all of them. Support multiline answers. Mask sensitive-looking values where appropriate and warn against credential storage. Confirm destructive reset/import. Include clear Groq connection status, masked key and model selection.

## 4. Writing assistant

```text
┌───────────────────────────────┐
│ Your answer                ✨ │
│ i want to lern more ai ...    │
└───────────────────────────────┘
  ✨ Fix grammar
     Improve writing
     Hinglish → English

  Suggested revision
  I want to learn more about AI.
  [Cancel]             [Apply]
```

One icon for the focused eligible field; do not inject buttons into the host form itself. Anchor next to the field using viewport geometry; reposition on scroll/resize. Preview original and revised text; show loading/cancel/error states. Restore focus after applying. No automatic edits.

## Accessibility and quality

- Use WXT Shadow DOM UI for style isolation, not security. Keep page overlays outside form submission behavior; button types explicit.
- Keyboard access, Escape to close, readable contrast, visible focus, accessible names, live status announcements.
- No arbitrary huge z-index to defeat website dialogs; avoid obscuring existing controls. Touch targets at least 44px for mobile.
- Test narrow widths, dark mode, zoom, keyboard navigation, long custom answers and errors. Respect reduced motion.
