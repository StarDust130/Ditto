# Ditto v1.0.0

- Save reusable answers locally, fill matching fields in one click and undo the last fill. The floating card closes after five seconds.
- Back up or restore your profile as JSON.
- Enable optional grammar and spelling correction with your own Groq API key. Click the pencil sparkle inside an eligible writing field to correct the text in place. Use **Grammar icon** in the toolbar to hide or show it.

Extract the Chromium ZIP to a permanent folder and load the folder as an unpacked extension. To update, back up your profile, replace the build files in that same folder and reload Ditto. See the README for installation and checksum instructions.

Autofill works offline. Grammar correction sends only the selected text or active draft to Groq after you request it. Grammar correction supports native text fields, textareas and ordinary drafts in contenteditable editors on top-level webpages. Complex formatting and mobile browsers are outside this release.
