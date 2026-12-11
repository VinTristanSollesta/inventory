CREATE DATABASE IF NOT EXISTS adieduph_adi_inventory
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE adieduph_adi_inventory;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  google_sub VARCHAR(255) NULL,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(254) NOT NULL,
  role ENUM('admin', 'staff', 'viewer') NOT NULL DEFAULT 'viewer',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_google_sub (google_sub),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS products (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  date DATE NOT NULL,
  product_name VARCHAR(500) NOT NULL,
  inventory_status ENUM('in', 'out') NOT NULL,
  quantity INT UNSIGNED NOT NULL DEFAULT 0,
  stock_status ENUM('in_stock', 'low_stock', 'out_of_stock') NOT NULL DEFAULT 'in_stock',
  product_condition ENUM('new', 'good', 'fair', 'poor', 'damaged') NOT NULL DEFAULT 'good',
  location VARCHAR(160) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_products_date (date),
  KEY idx_products_stock_status (stock_status),
  KEY idx_products_inventory_status (inventory_status)
) ENGINE=InnoDB;
