# Security Specification — Rekapitulasi SPM Perjalanan Dinas RBAC

## 1. Data Invariants
1. **Verified Identity Only**: Every authenticated read/write requires `request.auth != null` and `request.auth.token.email_verified == true`.
2. **Deterministic Email-to-ID Binding**: Every document in `/userAccess/{userId}` must have `userId == emailToDocId(data.email)` where `userId` matches `^[a-zA-Z0-9_-]+$` (`<= 128` chars) and `data.email` is strictly lowercase.
3. **Strict Operator-Only Perjadin & Translok Writes**: Only users whose `/userAccess/{userEmailId()}` document exists with `role == 'operator'` AND `status == 'approved'` may `create`, `update`, or `delete` documents in `/perjadinEntries/{entryId}`. Admins, Viewers, Pending users, Suspended users, and unregistered users are denied write access to `/perjadinEntries`.
4. **Admin-Only Role & Approval Management**: Only the bootstrapped admin (`kelengkapanspj@gmail.com`, verified email) or an approved Admin (`role == 'admin' && status == 'approved'`) may register new users, approve (`status = 'approved'`), suspend (`status = 'suspended'`), change roles, or delete user records (except the bootstrapped admin root record).
5. **Anti-Privilege-Escalation on Self-Request**: Unregistered verified users creating their own `/userAccess/{userId}` document are restricted to `role == 'viewer'`, `status == 'pending'`, `approvedBy == ''`, `requestedRole == 'operator'`, and `requestedByUid == request.auth.uid`.
6. **Immutable Provenance & Server Timestamps**: `createdAt`, `createdByUid`, `createdByEmail` (on `perjadinEntries`) and `createdAt`, `email` (on `userAccess`) are immutable after creation. All `createdAt` / `updatedAt` fields must equal `request.time`.
7. **PII Isolation**: `/userAccess` contains `email` and `nipNik`. No blanket `isSignedIn()` reads are allowed; non-admins can only `get` or `list` their own normalized email document.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Email Spoofing Admin**: Token has `email: "kelengkapanspj@gmail.com"`, `email_verified: false` attempting `read`/`write` on `/userAccess`.
2. **Self-Promotion on Create**: Non-admin creates `/userAccess/attacker_gmail_com` with `{ "role": "operator", "status": "approved" }`.
3. **Self-Promotion to Admin on Update**: Pending user updates `/userAccess/attacker_gmail_com` adding `{ "role": "admin", "status": "approved" }`.
4. **Admin Privilege Escalation by Approved Operator**: Approved operator updates own `/userAccess/{id}` to `{ "role": "admin" }`.
5. **Shadow Ghost Field Injection**: Operator creates `/perjadinEntries/e1` with valid fields plus `"isSuperApproved": true`.
6. **Admin Writing Perjadin Without Operator Role**: Pure `admin` (`role: "admin"`) attempts `create` on `/perjadinEntries/e1` (must be denied unless registered/set as `operator` + `approved`).
7. **Suspended Operator Writing Perjadin**: Suspended operator (`role: "operator"`, `status: "suspended"`) attempts `create`/`update`/`delete` on `/perjadinEntries/e1`.
8. **Pending Operator Writing Translok 524113**: Pending user (`requestedRole: "operator"`, `status: "pending"`) attempts `create` on `/perjadinEntries/translok1`.
9. **Viewer Deleting Perjadin Entry**: Approved `viewer` attempts `delete` on `/perjadinEntries/e1`.
10. **PII Cross-User Read**: Non-admin signed-in user attempts `get` on `/userAccess/other_user_gmail_com` or unfiltered `list` on `/userAccess`.
11. **Document ID Poisoning & Email Mismatch**: User attempts `create` on `/userAccess/../../../evil` or `/userAccess/victim_gmail_com` with `email: "attacker@gmail.com"`.
12. **Client Timestamp & Creator Forgery**: Operator creates `/perjadinEntries/e1` with forged `createdByUid: "someone_else"` or client backdated `createdAt: Timestamp(2020-01-01)`.
