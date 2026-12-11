-- Run once after importing schema.sql to migrate existing inventory records.
-- Select the application database before importing this file.
-- Source tables are intentionally kept in place as a backup.
-- On an existing products table, run migrate_categories.sql first.
INSERT INTO categories (name)
VALUES ('Uncategorized')
ON DUPLICATE KEY UPDATE id = id;

INSERT INTO units_of_measure (name)
VALUES ('pc')
ON DUPLICATE KEY UPDATE id = id;

INSERT INTO products (
  `date`,
  product_name,
  category_id,
  unit_id,
  inventory_status,
  quantity,
  stock_status,
  product_condition,
  location
)
SELECT
  DATE(created_at),
  CONCAT(
    name,
    ' [', asset_tag, ']',
    IF(brand IS NOT NULL AND brand <> '', CONCAT(' - ', brand), ''),
    IF(model IS NOT NULL AND model <> '', CONCAT(' ', model), '')
  ),
  (SELECT id FROM categories WHERE name = 'Uncategorized' LIMIT 1),
  (SELECT id FROM units_of_measure WHERE name = 'pc' LIMIT 1),
  IF(status IN ('assigned', 'retired'), 'out', 'in'),
  1,
  'low_stock',
  CASE
    WHEN status = 'maintenance' THEN 'fair'
    WHEN status = 'retired' THEN 'poor'
    ELSE 'good'
  END,
  location
FROM equipments;

INSERT INTO products (
  `date`,
  product_name,
  category_id,
  inventory_status,
  quantity,
  stock_status,
  product_condition,
  location
)
SELECT
  DATE(created_at),
  CONCAT(name, ' [SKU: ', sku, ']'),
  (SELECT id FROM categories WHERE name = 'Uncategorized' LIMIT 1),
  (SELECT id FROM units_of_measure WHERE name = 'pc' LIMIT 1),
  'in',
  quantity,
  CASE
    WHEN quantity = 0 THEN 'out_of_stock'
    WHEN quantity < 5 THEN 'low_stock'
    ELSE 'in_stock'
  END,
  'good',
  location
FROM materials;
