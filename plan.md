# IT Tech Support Operations — Final Master Plan
**Project Code:** `it_tech_supported`
**Document Version:** 1.0 — Final
**Status:** Approved for Execution

## 1. Executive Summary
This document is the definitive technical blueprint for **IT Tech Support Operations** (`it_tech_supported`), an application that manages organizational units, employees, dynamic IT assets, spare-parts inventory, software licenses, and maintenance tickets for an IT department.
The application is **offline-first**: all reads and writes happen against a local database, and synchronization with Firebase Firestore is performed **manually** through a dedicated "Sync Now" button. A dedicated screen exposes the state of every queued operation (pending / syncing / synced / conflict / failed) and allows retry and conflict resolution.

## 2. In Scope
1. Organizational units (divisions, departments, general administrations, circles) with self-referencing tree hierarchy.
2. Job positions (administrative / judicial / technical), optionally bound to a unit.
3. Employees with automatic user-account provisioning.
4. **Dynamic assets** (computers, printers, switches, and future types) defined by admin-configurable field schemas.
5. **Unified inventory** covering consumables, serialized parts, whole devices, and software licenses.
6. **Maintenance tickets** with full lifecycle: request -> acceptance -> parts approval (full/partial) -> execution -> completion -> rating / return.
7. **Users & RBAC** across five roles (`system_admin`, `network_engineer`, `support_engineer`, `specialist_employee`, `approval_authority`).
8. **Manual bidirectional sync** with Firebase Firestore / Remote cloud endpoint, plus a sync-operations dashboard and conflict resolver.
9. Full Arabic UI with RTL, strictly conforming to `design.md`.

## 3. Architecture & Entities
- Clean Architecture: Domain, Data, Presentation.
- UUIDv4 primary keys for offline-first creation.
- Optimistic updates with server versioning and idempotency keys.
- Status machine for maintenance tickets with strict validation and audit logging.
