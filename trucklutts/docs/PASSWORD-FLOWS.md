# Password recovery and changes

- Forgot password returns the same acknowledgement for registered and unknown email addresses.
  Existing accounts receive the branded reset email in the request's language. Requests are limited.
- Public reset links contain 32 cryptographically random bytes and expire in one hour. The database
  stores only their SHA-256 digest. Authorized staff-generated links use the same format with their
  existing 24-hour expiry. Links created before this update need to be requested again.
- Reset pages reject invalid, expired and used links before displaying a form. The action checks
  again on submission. Conditional writes in a transaction allow only one simultaneous reset to
  succeed. Password updates invalidate every outstanding reset link for that account.
- New passwords require matching confirmation, at least eight characters and no more than 72 UTF-8
  bytes (bcrypt's limit). The same shared fields provide accessible show/hide controls on both pages.
- Signed-in changes require the current password and are rate-limited. Passwords are hashed with
  bcrypt. Password changes/reset send a security notification containing no password or reset token.
- A per-account password version stored in SiteSetting revokes older sessions. Changing a password
  refreshes the current browser's cookie; a password reset requires signing in again. Existing sessions
  remain valid until that account changes its password. No database migration is needed.

Run the isolated action check with:

```powershell
node --conditions=react-server --env-file=.env --import tsx scripts/verify-password-flows.ts
```

The script creates and cleans up a temporary account and intercepts all provider calls. It verifies
forgot/reset/change, translated email links, token storage/expiry, confirmation, concurrent use,
new-password login, notifications and session revocation. It never changes a real user's password.
Live email delivery still requires the verified sender and provider settings described in
[EMAIL-NOTIFICATIONS.md](./EMAIL-NOTIFICATIONS.md).
