# 🎨 UI / UX

## Design direction

Quiet, minimal, fast. Ditto is a utility, not a dashboard-heavy SaaS. Use a neutral background, subtle borders, a single violet accent (#7C3AED), rounded 10–12px corners, clear typography and Lucide icons. Light/dark via system preference. No remote fonts, heavy animations or unnecessary decorative elements.

## 1. In-page autofill card

The compact card puts the Ditto logo, match count and **Fill all** on one row. It uses a neutral light or dark surface and typically sits at the top right, up to 260px wide with a 12px inset. Show when a matching empty field enters the viewport. If several forms are in view, let the user choose and show the count for that form. Fill eligible matches in the selected form, including fields below the fold. The card closes after five seconds. A fill or undo in progress pauses the timer, and its result gets a fresh five seconds. The toolbar can still undo a fill after the card closes. After a toolbar fill or dismissal, keep the card hidden until navigation.

## 2. Toolbar popup

Compact 252px toolbar with the Ditto logo and name, an Autofill button, and a My Information settings row. Autofill fills the active page directly and closes the toolbar on success. If several forms match, ask which one to fill inside the toolbar. Undo last fill appears when the active page has unchanged Ditto values. The toolbar follows the system appearance, while the on-page card also supports the override in Preferences.

## 3. Settings page

Single responsive page with **Saved information**, **Writing**, **Privacy & data** sections. Searchable field list with label/value, optional aliases, edit/delete and Add field. Provide common field suggestions (name, email, phone, GitHub, LinkedIn, portfolio, education) but do not require all of them. Support multiline answers. Mask sensitive-looking values where appropriate and warn against credential storage. Confirm destructive reset/import. Include clear Groq connection status, masked key and model selection.

## 4. Writing assistant

Show one small pencil sparkle in the upper right of the active eligible field after the user starts a draft. A click or **Alt+Shift+G** requests grammar and spelling correction and replaces the draft in place. Match the field’s background in Auto mode and use a neutral round button. Show a spinner while checking, a short checkmark animation on success, and a small message on failure. Disable animations when reduced motion is requested. Escape cancels a pending check.

The **Grammar icon** switch in the toolbar hides or shows the button across open pages. **Alt+Shift+G** works with the button hidden when grammar checking is enabled.

The UI stays outside the host form in a shadow root. It repositions on scroll and resize, hides when the field leaves view, and follows the site or saved appearance. Applying requires the original field and draft to still match.

## Accessibility and quality

- Use WXT Shadow DOM UI for style isolation, not security. Keep page overlays outside form submission behavior; button types explicit.
- Keyboard access, Escape to close, readable contrast, visible focus, accessible names, live status announcements.
- No arbitrary huge z-index to defeat website dialogs; avoid obscuring existing controls. Touch targets at least 44px for mobile.
- Test narrow widths, dark mode, zoom, keyboard navigation, long custom answers and errors. Respect reduced motion.
