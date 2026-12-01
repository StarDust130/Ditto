# Ditto v1.0.1 — release candidate

This update improves repeated writing corrections and matches more common form labels.

- Alt+Shift+G and the pencil sparkle can correct consecutive drafts in the same tab. A failed request can be tried again without refreshing the page.
- Writing reconnects when an already-open supported tab becomes active after the extension reloads or its worker stops. Existing drafts stay in place.
- My Information shows Writing activity for the last hour, including request outcomes, filters and details. Draft text, URLs and keys are not stored in this activity.
- Autofill recognizes more contact, address and profile-link labels, including optional wording and Portfolio / GitHub / LinkedIn alternatives. It fills only compatible, saved values.
- The compact autofill card closes after five seconds. Fill all and Undo remain available in the toolbar.

## Install or update

Extract `ditto-v1.0.1-chromium.zip` to a permanent folder and load the folder as an unpacked extension in desktop Chrome or Brave. For an existing installation, export a profile backup, replace the files in the same folder, then click **Reload** on the extensions page. Verify the ZIP with its accompanying SHA-256 file. See the [README](../README.md#install) for the browser steps. Edge and the final manual release review remain pending.

Autofill works offline. Grammar correction requires your own Groq API key and sends only the selected text or active draft when you request a check. Native text fields, textareas and ordinary top-level contenteditable drafts are supported. Embedded frames, complex formatting and mobile browsers remain outside this release. Refresh an existing page if its autofill card needs to restart after updating.
