# API

Versioned REST API under `/api/v1`.
- OpenAPI / Swagger UI available at `/api/docs`.
- Request validation via Zod / DTOs.
- Authentication via `Authorization: Bearer <supabase_jwt>`.
- Admin endpoints require both RBAC permissions and Supabase `aal2` (TOTP MFA).
