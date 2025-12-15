-- Create database
CREATE DATABASE IF NOT EXISTS my_webapp;
USE my_webapp;

-- Create users table (only run once)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'ROLE_USER',
    email VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- If your users table already exists and you just need the role column:
-- ALTER TABLE users ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'ROLE_USER';

-- Create equipment table
CREATE TABLE IF NOT EXISTS equipment (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    qty INT DEFAULT 0
);

-- Create messages table (contact form)
CREATE TABLE IF NOT EXISTS messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150),
    email VARCHAR(255),
    message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

USE my_webapp;

-- If the column does NOT exist, add it:
ALTER TABLE users
  ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'ROLE_USER';
  
  USE my_webapp;
DESCRIBE users;

USE my_webapp;
UPDATE users SET role='ROLE_ADMIN' WHERE username='yourusername';

ALTER TABLE users ADD COLUMN email VARCHAR(255);

-- SELECT * FROM users WHERE id = ?;
SELECT id, username, role, created_at FROM users WHERE id = ?


USE my_webapp;

CREATE TABLE IF NOT EXISTS equipment (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  qty INT NOT NULL DEFAULT 0,
  image_url VARCHAR(1024),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SHOW TABLES;

USE my_webapp;

-- create table if it somehow doesn't exist (safe)
CREATE TABLE IF NOT EXISTS equipment (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  description TEXT,
  qty INT DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- insert sample equipment (run this once)
INSERT INTO equipment (name, description, qty) VALUES
  ('Treadmill', 'High-end treadmill for cardio', 3),
  ('Dumbbells set', 'Weights from 5kg to 30kg', 12),
  ('Exercise Bike', 'Stationary spin bike', 2);

-- verify
SELECT * FROM equipment LIMIT 50;

USE my_webapp;

SHOW COLUMNS FROM users;

ALTER TABLE users
  ADD COLUMN updated_at TIMESTAMP NULL DEFAULT NULL;

-- UPDATE users SET role='ROLE_ADMIN' WHERE username='keerthana';

UPDATE users
SET role = 'ROLE_ADMIN', updated_at = NOW()
WHERE username = 'keerthanamusku';


if (req.session.role !== 'ROLE_ADMIN') return res.status(403);


USE my_webapp;
SELECT id, username, role FROM users ORDER BY id;


USE my_webapp;
SELECT id, username, email, role, created_at FROM users;







