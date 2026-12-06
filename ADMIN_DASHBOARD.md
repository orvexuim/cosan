# COSAN — Admin Dashboard & Image Uploads

## Structure
`frontend/admin.html` (shell) + `frontend/assets/js/admin.js` (logic) + `frontend/assets/css/admin.css` (COSMAN black/gold/cream). Vanilla JS, no build step. Collapsible sidebar, responsive.

### Sections & backend support
| Section | Status | Source |
|---|---|---|
| Overview | ✅ real data | `/admin/dashboard/stats`, `/admin/analytics/sales`, `/admin/analytics/top-products`, `/admin/analytics/order-stats` |
| Products | ✅ CRUD + uploads | `/admin/products`, `/products` (POST/PUT/DELETE) |
| Categories | ✅ CRUD | `/categories` |
| Orders | ✅ list + status | `/orders/all`, `/orders/:id/status` |
| Customers | ✅ list | `/admin/customers` (new) |
| Inventory | ✅ derived from variants | `/admin/products` |
| Discounts | ✅ list/create/delete | `/coupons` |
| Analytics | ✅ real charts | `/admin/analytics/*` |
| Admin Users | ✅ roles | `/admin/users`, `/admin/users/:id/role` |
| Store Settings | ⚠️ not supported | No backend settings model — shown read-only |

Charts are SVG built from real analytics; no hardcoded stats. Date filters: Today / 7 / 30 / 90 days.

## New / changed API endpoints
- `GET /api/v1/admin/products` — paginated, includes inactive, variants, category (admin only).
- `GET /api/v1/admin/customers` — users with order count + total spent (admin only).
- `POST /api/v1/uploads/images` — multipart `images` (1–6), admin only → `[{ url, publicId }]`.
- `DELETE /api/v1/uploads/images` — body `{ url, publicId }`, admin only; refuses (409) if still referenced by a product.

## Image upload workflow
Admin browser → `POST /uploads/images` (Bearer) → multer memory (5MB/file, max 6) → MIME + **magic-byte** validation → Cloudinary `upload_stream` → `{ url, publicId }` → form stores URLs → product saved with `mainImage` = first image, `images` = the rest.

- Allowed: JPG, JPEG, PNG, WebP (GIF/AVIF/BMP also pass signature check).
- Progress shown via XHR upload events; previews, remove, and reorder (◀ ▶) before saving.
- If Cloudinary is not configured the API returns **503** and the UI shows a clear error — it never fakes success.

## Cloudinary configuration
Set on the **backend** (never in frontend):
```
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```
Create a free Cloudinary account → Dashboard → copy cloud name / API key / API secret. Credentials live only in the server environment. `local_dev` cloud name is treated as "not configured".

## Database
No migration required: `Product.mainImage String` + `Product.images String[]` already support multiple images. `images` validation relaxed to allow single-image products. No `prisma db push`; migration history unchanged.

## Testing
```
cd backend && npm test        # 160 passed, 1 skipped
```
New: `tests/unit/upload.service.test.js` (503 unconfigured, multi-upload, signature rejection, Cloudinary failure, delete-referenced 409). Live RBAC verified: admin 200 / customer 403 on `/admin/products`, `/admin/customers`, `/admin/dashboard/stats`; upload customer 403, invalid file 400.

## Deployment considerations
- Set Cloudinary env vars in the host; keep `CORS_ORIGIN` correct; serve frontend over HTTPS.
- Uploads are memory-buffered (≤6×5MB) — ensure host request-size limits allow ~30MB.
- `publicId` is returned per upload; persist it if you need to delete Cloudinary assets on product edit (current delete endpoint requires the client to supply it).

## Limitations
- Stock/active filters apply to the current server page (backend list is paginated).
- Coupon creation uses simple prompts (not a full form).
- Store Settings has no backend model yet.
- Deleting an image from the form before saving does not delete it from Cloudinary (no publicId persisted on the product).
