# Phase 1 Anonymized Permission & RLS Verification Output

Executed against isolated Supabase dev database (`loom-store-dev`) inside a rolled-back transaction using four separate synthetic sessions (`guest`, `customer_a`, `customer_b`, `owner`). Zero real user records or credentials used.

## Database Constraint Checks (Task 1.6)
- Duplicate SKU (`TEST-SKU-16`): **REJECTED** (`unique_violation`)
- Duplicate `(product_id, color, size)` combo: **REJECTED** (`unique_violation`)
- Negative variant stock (`-1`): **REJECTED** (`check_violation`)
- Negative variant price (`-100`): **REJECTED** (`check_violation`)
- Invalid product status (`unknown`): **REJECTED** (`check_violation`)

## Supabase Security Advisor
- `get_advisors(type="security")`: **0 lints / 0 warnings**

## 4-Session Row-Level Security & Storage Policy Matrix (Task 1.11)

| Actor | Check | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| `guest` (`anon`) | `read_published_products_only` | `23` | `23` | **PASS** |
| `guest` (`anon`) | `read_published_variants_only` | `138` | `138` | **PASS** |
| `guest` (`anon`) | `cannot_read_profiles` | `0` | `0` | **PASS** |
| `guest` (`anon`) | `cannot_read_staff_members` | `0` | `0` | **PASS** |
| `guest` (`anon`) | `read_published_storage_only` | `1` | `1` | **PASS** |
| `guest` (`anon`) | `denied_write_staff_members` | `denied` | `denied` | **PASS** |
| `customer_a` | `read_published_products_only` | `23` | `23` | **PASS** |
| `customer_a` | `read_only_own_profile` | `1` | `1` | **PASS** |
| `customer_a` | `read_only_own_cart` | `1` | `1` | **PASS** |
| `customer_a` | `read_only_own_wishlist` | `1` | `1` | **PASS** |
| `customer_a` | `denied_self_escalate_staff` | `denied` | `denied` | **PASS** |
| `customer_a` | `denied_update_variant_stock` | `0 rows` | `0 rows` | **PASS** |
| `customer_a` | `denied_insert_stock_move` | `denied` | `denied` | **PASS** |
| `customer_a` | `draft_storage_hidden` | `1` | `1` | **PASS** |
| `customer_a` | `denied_storage_upload` | `denied` | `denied` | **PASS** |
| `customer_b` | `cannot_read_customer_a_profile` | `0` | `0` | **PASS** |
| `customer_b` | `cannot_read_customer_a_cart` | `0` | `0` | **PASS** |
| `customer_b` | `cannot_read_customer_a_wishlist` | `0` | `0` | **PASS** |
| `customer_b` | `cannot_mutate_customer_a_cart` | `0 rows` | `0 rows` | **PASS** |
| `owner` (`staff_members`) | `read_all_products_incl_draft` | `24` | `24` | **PASS** |
| `owner` (`staff_members`) | `read_all_144_variants` | `144` | `144` | **PASS** |
| `owner` (`staff_members`) | `read_own_staff_membership` | `1` | `1` | **PASS** |
| `owner` (`staff_members`) | `allowed_update_variant_stock` | `1 row` | `1 row` | **PASS** |
| `owner` (`staff_members`) | `allowed_insert_stock_move` | `inserted` | `inserted` | **PASS** |
| `owner` (`staff_members`) | `read_published_and_draft_storage` | `2` | `2` | **PASS** |
| `owner` (`staff_members`) | `allowed_storage_upload` | `inserted` | `inserted` | **PASS** |

**Summary:** 26 / 26 checks passed.
