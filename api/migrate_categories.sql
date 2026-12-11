-- Run once for an existing installation after importing schema.sql.
-- Select the application database before importing this file.
-- Existing products are assigned to "Uncategorized" so the new required
-- category relationship does not discard or block existing inventory.
CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO categories (name)
VALUES ('Uncategorized')
ON DUPLICATE KEY UPDATE id = id;

ALTER TABLE products
  ADD COLUMN category_id INT UNSIGNED NULL AFTER product_name;

UPDATE products
SET category_id = (
  SELECT id FROM categories WHERE name = 'Uncategorized' LIMIT 1
)
WHERE category_id IS NULL;

ALTER TABLE products
  MODIFY category_id INT UNSIGNED NOT NULL,
  ADD KEY idx_products_category (category_id),
  ADD CONSTRAINT fk_products_category FOREIGN KEY (category_id)
    REFERENCES categories (id) ON UPDATE CASCADE ON DELETE RESTRICT;
