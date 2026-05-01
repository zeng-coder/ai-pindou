# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

"莫愁拼豆" (Mochou Pindou) — a bead art franchise SaaS system consisting of:
- **Customer mini program** (root) — WeChat Mini Program for customers to browse, generate AI patterns, place orders
- **Owner mini program** (`owner/`) — separate mini program for store owners to manage staff and view stats
- **Web admin panel** (`web/`) — static HTML admin dashboard using `@cloudbase/js-sdk`
- **CloudBase backend** — cloud functions + NoSQL document database

## Commands

No build step is needed for mini program code — WeChat Developer Tools handles compilation.
- `npm install` — install dependencies (Vant Weapp, CloudBase SDKs)
- Cloud functions are deployed individually via WeChat Developer Tools or `tcb` CLI (upload each function directory)

## Architecture

### Backend: CloudBase Cloud Functions

All business logic lives in `cloudfunctions/`. Each cloud function uses an **action dispatch pattern**: the entry receives `event.action` and switches to the corresponding method.

- **`baseService/index.js`** — `BaseService` class providing:
  - Tenant isolation (auto-injects `ownerId` into queries and created records)
  - Role-based permission checks (`requirePermission`, `checkPermission`)
  - Unified CRUD: `query`, `getOne`, `create`, `update`, `delete` (soft delete)
  - Error handling with typed error responses
  - Context extraction from `cloud.getWXContext()` (openid, appid, unionid)
- **`authService`** — Login (`wx.login` code → openid), user CRUD, role management, staff add/remove, web admin login, phone login
- **`aiService`** — AI pattern generation (extends `BaseService`), pattern history, color palette management. Currently uses mock pixel generation; real AI model integration is stubbed at `_callAIModel()`
- **`orderService`** — Order lifecycle (extends `BaseService`)
- **`staffService`** — Staff CRUD with dual-write to `staffs` + `users` collections
- **`createCollection`** / **`initDb`** — Database initialization utilities

### Frontend: Mini Program

- **`shared/services/index.js`** — `CloudService` (wraps `wx.cloud.callFunction`) and `DatabaseService` (wraps `wx.cloud.database()` CRUD). Both used from mini program pages.
- **`shared/constants/index.js`** — Enum constants: `ROLE`, `ORDER_STATUS`, `TASK_STATUS`, `RESPONSE_CODE`, etc.
- **`shared/utils/index.js`** — Utility functions: `Logger`, `formatDate`, `deepClone`, `generateId`, `debounce`, `throttle`, validation, money formatting
- **21 pages** in `pages/` — each follows the standard WeChat page structure (`.js` + `.wxml` + `.wxss` + `.json`)
- **UI library**: Vant Weapp v0.5.29, components registered globally in `app.json` under `usingComponents`
- **`app.js`** — Initializes `wx.cloud`, manages global session (`globalData.userRecord`, `role`, `openId`), persists session to `wx.storage`

### Role System (4 tiers)

| Role | Level | Permissions |
|------|-------|------------|
| `admin` | 3 | Full access, manage all owners, web login |
| `owner` | 2 | Manage own store, staff, orders; view stats |
| `staff` | 1 | Create/update orders and records within store |
| `customer` | 0 | Browse, place orders, use AI generation |

Tenant isolation: every record carries `ownerId`. `BaseService.getTenantQuery()` automatically scopes queries to the caller's `ownerId`.

### Database Collections

Schema definitions in `database-schemas/`. Key collections: `users`, `owners`, `orders`, `pattern_generations`, `staffs`, `owner_configs`, `color_palettes`, `goods`, `stores`, `works`, `collects`.

### CloudBase Environment

- Environment ID: `cloud1-d1gjep4vzdcd45ab9`
- Mini program AppID: `wx648479b652fcc6de`
- Cloud function runtime: Node.js 18.15

### API Convention

All cloud functions return `{ code: number, message: string, data?: any, type?: string }`. Success code is `0`. Error types: `PERMISSION_DENIED`, `NOT_FOUND`, `VALIDATION_ERROR`, `SERVER_ERROR`, `AUTH_ERROR`, `DB_ERROR`.
