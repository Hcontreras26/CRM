-- ============================================================
-- Migración 373 (#1507): índice de products.subcategoria_id
-- ============================================================
-- categoria_id tiene índice desde la 009; subcategoria_id no. Cada categoría
-- que se borra hace que PostgreSQL busque los productos que la llevan como
-- subcategoría (ON DELETE SET NULL): sin índice recorre la tabla entera. Con
-- 20 000 productos, borrar 2100 categorías tardaba 24 s.

CREATE INDEX IF NOT EXISTS idx_products_subcategoria ON products (subcategoria_id);
