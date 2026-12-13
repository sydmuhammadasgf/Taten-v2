# TATEN — QA status and implementation notes

## Changes in this release
- Preserved the user's uploaded green-and-white wallet mark as `taten-logo.png`, `icon-192.png`, `icon-512.png`, and `favicon.png`.
- Added dedicated pages: owner profile (local single-user profile), subscription tracker (uses the existing bills table), financial notes (local settings storage), transaction archive view (soft-deleted records), activity log, and data-integrity check.
- Added these pages to the responsive navigation and existing PWA shell.
- Existing local-first finance modules, theme controls, PIN/biometric hooks, backup/restore, analytics, and service worker were retained.

## Important limitations — not represented as completed
- Cloud backup and cross-device sync are not activated: this project has no configured cloud provider, backend, account authentication, or server-side encryption/key-management service.
- Browser notification delivery while the app is fully closed is not guaranteed. Current reminders are checked when the app opens or becomes visible.
- iOS installation and notification capabilities vary by Safari/iOS version and must be tested on actual devices.
- Receipt OCR, PDF generation with embedded logo, full historical FX charting, device-session management, and full biometric authentication require additional implementation/integration.

## Verification performed
- Source files, manifest JSON, and service-worker shell references were inspected.
- TypeScript/JSX syntax is checked separately with the TypeScript transpiler.
- Full dependency install, production build, and runtime/browser tests could not be completed in this environment because `npm install` did not finish. Do not treat this ZIP as a production-certified release until `npm install`, `npm run typecheck`, `npm run build`, and device/browser tests pass.

## Local commands
```bash
npm install
npm run typecheck
npm run build
npm run preview
```
Serve the production build over HTTPS to enable PWA installation and service-worker functionality outside localhost.
