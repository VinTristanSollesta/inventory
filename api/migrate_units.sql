-- Run once for an existing installation after migrate_categories.sql.
-- Select the application database before importing this file.
-- Existing products are assigned the default unit "pc".
CREATE TABLE IF NOT EXISTS units_of_measure (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(40) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_units_of_measure_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO units_of_measure (name)
VALUES ('pc')
ON DUPLICATE KEY UPDATE id = id;

ALTER TABLE products
  ADD COLUMN unit_id INT UNSIGNED NULL AFTER category_id;

UPDATE products
SET unit_id = (
  SELECT id FROM units_of_measure WHERE name = 'pc' LIMIT 1
)
WHERE unit_id IS NULL;

ALTER TABLE products
  MODIFY unit_id INT UNSIGNED NOT NULL,
  ADD KEY idx_products_unit (unit_id),
  ADD CONSTRAINT fk_products_unit FOREIGN KEY (unit_id)
    REFERENCES units_of_measure (id) ON UPDATE CASCADE ON DELETE RESTRICT;

UPDATE products
SET stock_status = CASE
  WHEN quantity = 0 THEN 'out_of_stock'
  WHEN quantity < 5 THEN 'low_stock'
  ELSE 'in_stock'
END;
