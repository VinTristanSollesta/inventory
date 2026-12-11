-- Run once after importing schema.sql to migrate existing inventory records.
-- Select the application database before importing this file.
-- Source tables are intentionally kept in place as a backup.
INSERT INTO products (
  `date`,
  product_name,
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
  IF(status IN ('assigned', 'retired'), 'out', 'in'),
  1,
  CASE
    WHEN status IN ('assigned', 'retired') THEN 'out_of_stock'
    WHEN status = 'maintenance' THEN 'low_stock'
    ELSE 'in_stock'
  END,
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
  inventory_status,
  quantity,
  stock_status,
  product_condition,
  location
)
SELECT
  DATE(created_at),
  CONCAT(name, ' [SKU: ', sku, ']'),
  'in',
  quantity,
  CASE
    WHEN quantity = 0 THEN 'out_of_stock'
    WHEN quantity <= reorder_level THEN 'low_stock'
    ELSE 'in_stock'
  END,
  'good',
  location
FROM materials;
