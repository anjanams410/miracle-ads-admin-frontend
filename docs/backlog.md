# Backlog: Admin Dashboard (`miracle-admin`)

Staff-only web app for running Miracle Ads: moderation, users, reports, payments, audit.
API work these stories depend on is tracked in `miracle-ads` → `docs/product/backlog.md` (epic E7).

Status: ✅ done · 🟡 in progress · ⬜ to do. Release: R1 (private beta) · R2 (public launch / MVP) · PM (post-MVP).
Pri: M must · S should · C could. Pts: 1 pt ≈ 2 focused hours.

## Progress (2026-12-08)
✅ Done and tested locally (29/29 E2E checks): **AD-101, 102, 103, 104 · AD-201, 202, 203 · AD-301, 302, 303, 304, 306 ·
AD-401, 402 · AD-501, 502, 503, 504 · AD-602 (take down) · AD-801, 803 · AD-901 · AD-1002**. That is the whole R1 admin scope,
plus a few R2 stories.
🟡 Partly done: AD-305 bulk approve (API ready, no UI yet) · AD-601 (search is inside Moderation) · AD-1001 (role change
on an existing user works; an invite flow doesn't exist yet).
✅ Also done: **AD-700, 701, 702, 703, 704** (payments behind the D3 switch, tested end to end).
⬜ Next: AD-204, AD-802, AD-902, AD-1101.

| Epic | Name | Release | Depends on (API) |
|---|---|---|---|
| A1 | Staff login, 2FA & roles | R1 | MA-701, MA-702 |
| A2 | Overview dashboard (KPIs) | R1 | MA-706 |
| A3 | Moderation workspace | R1 | MA-704 |
| A4 | Reports (complaints) | R1 | existing `/admin/reports` |
| A5 | Users | R1 | MA-705 |
| A6 | All listings | R2 | MA-704 |
| A7 | Payments & revenue | R2 | MA-707 |
| A8 | Safety configuration | R2 | MA-708 |
| A9 | Audit log | R1 | MA-703 |
| A10 | Staff management | R2 | MA-701 |
| A11 | Categories editor | PM | MA-709 |

## Roles (who can do what)
| Capability | super_admin | moderator | finance | viewer |
|---|:-:|:-:|:-:|:-:|
| See overview KPIs | ✅ | ✅ | ✅ | ✅ |
| Approve / reject ads, handle reports | ✅ | ✅ | | |
| Block users, verify sellers | ✅ | ✅ | | |
| Record/confirm payments, apply Top Ads | ✅ | | ✅ | |
| Revenue reports, CSV export | ✅ | | ✅ | ✅ |
| Safety config (banned words, blocked phones) | ✅ | ✅ | | |
| Manage staff & roles | ✅ | | | |
| Audit log | ✅ | | ✅ (payments only) | |

---

## A1: Staff login, 2FA & roles
| ID | User story | Pri | Pts | Rel |
|---|---|---|---|---|
| AD-101 | As a staff member, I log in with mobile + password, then a 6-digit code from my authenticator app. | M | 3 | R1 |
| AD-102 | As a new staff member, I set up 2FA by scanning a QR code on first login. | M | 2 | R1 |
| AD-103 | As a staff member, I'm logged out after 8 h or 30 min of inactivity. | M | 1 | R1 |
| AD-104 | As a staff member, I only see menus and buttons my role allows (the API enforces it too). | M | 2 | R1 |

**AD-101 acceptance**
- A wrong code 5 times locks the admin login for 15 min, and it's written to the audit log.
- Tokens live in memory or an httpOnly cookie, never in localStorage.
- A normal user account (no staff role) cannot log in here, even with the correct password.

## A2: Overview dashboard
| ID | User story | Pri | Pts | Rel |
|---|---|---|---|---|
| AD-201 | As the owner, I see today's numbers at a glance: pending ads, new ads, new users, open reports, revenue. | M | 2 | R1 |
| AD-202 | As the owner, I see 30-day trends (ads/day, users/day, enquiries/day, revenue/day). | M | 3 | R1 |
| AD-203 | As a moderator lead, I see moderation speed (median time to review, oldest pending ad), **counted in office hours only** (D4: moderation is office-hours only). | M | 2 | R1 |
| AD-204 | As the owner, I see a category/district breakdown of live ads. | S | 2 | R2 |

## A3: Moderation workspace (the most used screen)
| ID | User story | Pri | Pts | Rel |
|---|---|---|---|---|
| AD-301 | As a moderator, I work through a queue (oldest first) showing photos, all fields, seller history and auto-flags. | M | 3 | R1 |
| AD-302 | As a moderator, I approve with one click/keyboard key (A) and reject (R) with a reason template plus an optional note. | M | 2 | R1 |
| AD-303 | As a moderator, an ad I open is locked for me for 5 min so two people don't review it twice. | M | 2 | R1 |
| AD-304 | As a moderator, I see why an ad was flagged (banned word, blocked phone, duplicate, new seller). | M | 2 | R1 |
| AD-305 | As a moderator, I can bulk-approve ads from trusted/verified sellers. | S | 2 | R2 |
| AD-306 | As a moderator, I can open the seller's other ads and past rejections from the ad. | M | 1 | R1 |

## A4: Reports
| ID | User story | Pri | Pts | Rel |
|---|---|---|---|---|
| AD-401 | As a moderator, I see open reports grouped by ad (most-reported first). | M | 2 | R1 |
| AD-402 | As a moderator, from a report I can take the ad down, block the seller, or dismiss the report. | M | 2 | R1 |

## A5: Users
| ID | User story | Pri | Pts | Rel |
|---|---|---|---|---|
| AD-501 | As a moderator, I search users by phone or name. | M | 1 | R1 |
| AD-502 | As a moderator, I open a user profile: their ads, reports against them, payments, notes. | M | 2 | R1 |
| AD-503 | As a moderator, I block/unblock a user with a reason (logged). | M | 1 | R1 |
| AD-504 | As a moderator, I mark a business as "Verified seller". | S | 1 | R2 |

## A6: All listings
| ID | User story | Pri | Pts | Rel |
|---|---|---|---|---|
| AD-601 | As staff, I search all ads by text, ID, phone, status, category, district. | M | 2 | R2 |
| AD-602 | As staff, I can take down a live ad with a reason (seller is notified). | M | 1 | R2 |

## A7: Payments & revenue
| ID | User story | Pri | Pts | Rel |
|---|---|---|---|---|
| AD-700 | As the super admin, I switch paid promotions on/off (D3: built but hidden until prices are decided). While off, the Payments menu shows only the switch. | M | 1 | R2 |
| AD-701 | As finance, I manage promotion packages and prices. | M | 2 | R2 |
| AD-702 | As finance, I see bank-transfer slips waiting for confirmation, confirm or reject them, and the promotion starts automatically. | M | 3 | R2 |
| AD-703 | As the owner, I see monthly revenue by package and by category. | M | 2 | R2 |
| AD-704 | As the owner and partner, I export the payment ledger to CSV for accounting and the monthly shareholder report. | M | 1 | R2 |

## A8: Safety configuration
| ID | User story | Pri | Pts | Rel |
|---|---|---|---|---|
| AD-801 | As a moderator, I maintain banned words (Sinhala/English) and blocked phone numbers. | S | 2 | R2 |
| AD-802 | As a moderator, I maintain the list of valid SLBFE licence numbers. | S | 1 | R2 |
| AD-803 | As staff, I manage reject-reason templates. | S | 1 | R2 |

## A9: Audit log
| ID | User story | Pri | Pts | Rel |
|---|---|---|---|---|
| AD-901 | As the super admin, I see every staff action (who, what, when, from which IP) and can filter by person or ad. | M | 2 | R1 |
| AD-902 | As finance, I see payment-related audit entries. | S | 1 | R2 |

## A10: Staff management
| ID | User story | Pri | Pts | Rel |
|---|---|---|---|---|
| AD-1001 | As the super admin, I invite a staff member, assign a role, and can revoke access immediately. | M | 2 | R2 |
| AD-1002 | As the super admin, I can reset a staff member's 2FA. | M | 1 | R2 |

## A11: Categories editor (post-MVP)
| ID | User story | Pri | Pts | Rel |
|---|---|---|---|---|
| AD-1101 | As the super admin, I add sub-categories and fields without a code release. | C | 5 | PM |

---

## Release 1 scope (admin): ≈ 38 pts
A1 (all) · A2: 201–203 · A3: 301–304, 306 · A4 (all) · A5: 501–503 · A9: 901

## UX principles
- **Speed over decoration:** moderators review hundreds of ads, so the keyboard is first-class (A/R/J/K).
- **Show the risk:** flags, new-seller badge and past rejections are visible without extra clicks.
- **Undo window:** reject/take-down shows "Undo" for 10 s before it is sent.
- **Desktop first, tablet OK:** staff work at a desk. Phone is view-only for the owner's KPIs.
- **Sinhala + English UI:** staff may prefer Sinhala.
