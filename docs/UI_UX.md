# 🎨 UI / UX

## Design direction

Quiet, minimal, fast. Ditto is a utility, not a dashboard-heavy SaaS. Use a neutral background, subtle borders, a single violet accent (#7C3AED), rounded 10–12px corners, clear typography and Lucide icons. Light/dark via system preference. No remote fonts, heavy animations or unnecessary decorative elements.

## 1. In-page autofill card

```text
┌───────────────────────────────┐
│ Autofill                    × │
│ 5 matching fields             │
│ [          Fill all         ] │
└───────────────────────────────┘
```

Typically top-right, 236px wide with a 12px inset. Show when a matching empty field enters the viewport. If several forms are in view, let the user choose and show the count for that form. Fill eligible matches in the selected form, including fields below the fold. After filling from the card, show the result and Undo near that form. Hide the result when the form leaves view. After a toolbar fill or dismissal, keep the card hidden until navigation.

## 2. Toolbar popup

Compact 252px toolbar with the Ditto logo and name, an Autofill button, and a My Information settings row. Autofill fills the active page directly and closes the toolbar on success. If several forms match, ask which one to fill inside the toolbar. Undo last fill appears when the active page has unchanged Ditto values. The toolbar follows the system appearance, while the on-page card also supports the override in Preferences.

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
