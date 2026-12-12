-- Run once on an existing installation after importing schema.sql.
-- Select the application database before importing this file.
CREATE TABLE IF NOT EXISTS product_assignments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id INT UNSIGNED NOT NULL,
  location VARCHAR(160) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  notes VARCHAR(1000) NULL,
  assigned_by INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_product_assignments_product (product_id),
  KEY idx_product_assignments_location (location),
  CONSTRAINT fk_product_assignments_product FOREIGN KEY (product_id)
    REFERENCES products (id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_product_assignments_user FOREIGN KEY (assigned_by)
    REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inventory_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id INT UNSIGNED NULL,
  product_name VARCHAR(500) NOT NULL,
  action ENUM('assigned', 'returned') NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  location VARCHAR(160) NOT NULL,
  notes VARCHAR(1000) NULL,
  actor_id INT UNSIGNED NULL,
  actor_name VARCHAR(150) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_inventory_logs_product (product_id),
  KEY idx_inventory_logs_created_at (created_at),
  CONSTRAINT fk_inventory_logs_product FOREIGN KEY (product_id)
    REFERENCES products (id) ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_inventory_logs_actor FOREIGN KEY (actor_id)
    REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
