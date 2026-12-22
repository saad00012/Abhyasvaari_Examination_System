# Excel Bulk Import

(To be implemented in Phase 2)
- Supports XLSX, UTF-8 CSV, and ZIP of images.
- Stream-parsed in `apps/worker` via BullMQ with idempotent retries and safe rollback.
