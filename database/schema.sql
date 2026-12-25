-- INVENTORY MANAGEMENT SYSTEM - MySQL Schema

CREATE DATABASE IF NOT EXISTS ims CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ims;


-- USERS TABLE

CREATE TABLE IF NOT EXISTS Users (
    Users_ID INT AUTO_INCREMENT PRIMARY KEY,
    Username VARCHAR(100) NOT NULL UNIQUE,
    Passwords VARCHAR(255) NOT NULL,
    Roles ENUM('Admin', 'Staff') NOT NULL DEFAULT 'Staff',
    Created_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- CATEGORY TABLE

CREATE TABLE IF NOT EXISTS Category (
    Category_ID INT AUTO_INCREMENT PRIMARY KEY,
    Category_Name VARCHAR(100) NOT NULL UNIQUE,
    Created_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


-- SUPPLIER TABLE

CREATE TABLE IF NOT EXISTS Supplier (
    Supplier_ID INT AUTO_INCREMENT PRIMARY KEY,
    Supplier_Name VARCHAR(150) NOT NULL,
    Contact_Number VARCHAR(10) NOT NULL,
    Created_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_supplier_contact UNIQUE (Contact_Number)
);


-- CUSTOMER TABLE

CREATE TABLE IF NOT EXISTS Customer (
    Customer_ID INT AUTO_INCREMENT PRIMARY KEY,
    Customer_Name VARCHAR(150) NOT NULL,
    Contact_Number VARCHAR(10) NOT NULL,
    Created_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_customer_contact UNIQUE (Contact_Number)
);


-- PRODUCT TABLE

CREATE TABLE IF NOT EXISTS Product (
    Product_ID INT AUTO_INCREMENT PRIMARY KEY,
    Product_Name VARCHAR(150) NOT NULL,
    Unit_Price DECIMAL(10, 2) NOT NULL CHECK (Unit_Price >= 0),
    Quantity_In_Stock INT NOT NULL DEFAULT 0 CHECK (Quantity_In_Stock >= 0),
    Reorder_Level INT NOT NULL DEFAULT 10,
    Category_ID INT,
    Created_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_product_name UNIQUE (Product_Name),
    FOREIGN KEY (Category_ID) REFERENCES Category(Category_ID) ON DELETE SET NULL ON UPDATE CASCADE
);


-- PURCHASE TABLE

CREATE TABLE IF NOT EXISTS Purchase (
    Purchase_ID INT AUTO_INCREMENT PRIMARY KEY,
    Purchase_Date DATE NOT NULL,
    Supplier_ID INT NOT NULL,
    Users_ID INT NOT NULL,
    Version INT NOT NULL DEFAULT 1,
    Created_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (Supplier_ID) REFERENCES Supplier(Supplier_ID) ON DELETE RESTRICT ON UPDATE CASCADE,
    FOREIGN KEY (Users_ID) REFERENCES Users(Users_ID) ON DELETE RESTRICT ON UPDATE CASCADE
);


-- PURCHASE DETAILS TABLE

CREATE TABLE IF NOT EXISTS Purchase_Details (
    Purchase_ID INT NOT NULL,
    Product_ID INT NOT NULL,
    Quantity_Purchased INT NOT NULL CHECK (Quantity_Purchased > 0),
    Purchase_Price DECIMAL(10, 2) NOT NULL CHECK (Purchase_Price >= 0),
    PRIMARY KEY (Purchase_ID, Product_ID),
    FOREIGN KEY (Purchase_ID) REFERENCES Purchase(Purchase_ID) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (Product_ID) REFERENCES Product(Product_ID) ON DELETE RESTRICT ON UPDATE CASCADE
);


-- SALES TABLE

CREATE TABLE IF NOT EXISTS Sales (
    Sales_ID INT AUTO_INCREMENT PRIMARY KEY,
    Sales_Date DATE NOT NULL,
    Customer_ID INT NOT NULL,
    Users_ID INT NOT NULL,
    Version INT NOT NULL DEFAULT 1,
    Created_At TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (Customer_ID) REFERENCES Customer(Customer_ID) ON DELETE RESTRICT ON UPDATE CASCADE,
    FOREIGN KEY (Users_ID) REFERENCES Users(Users_ID) ON DELETE RESTRICT ON UPDATE CASCADE
);


-- SALES DETAILS TABLE

CREATE TABLE IF NOT EXISTS Sales_Details (
    Sales_ID INT NOT NULL,
    Product_ID INT NOT NULL,
    Quantity_Sold INT NOT NULL CHECK (Quantity_Sold > 0),
    Selling_Price DECIMAL(10, 2) NOT NULL CHECK (Selling_Price >= 0),
    PRIMARY KEY (Sales_ID, Product_ID),
    FOREIGN KEY (Sales_ID) REFERENCES Sales(Sales_ID) ON DELETE CASCADE ON UPDATE CASCADE,
    FOREIGN KEY (Product_ID) REFERENCES Product(Product_ID) ON DELETE RESTRICT ON UPDATE CASCADE
);


-- TRIGGERS

DELIMITER //

-- Validate customer contact number format (10 digits only)
CREATE TRIGGER validate_customer_contact
BEFORE INSERT ON Customer
FOR EACH ROW
BEGIN
    IF NEW.Contact_Number NOT REGEXP '^[0-9]{10}$' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Invalid contact number: must be exactly 10 digits.';
    END IF;
END //

-- Also validate on UPDATE
CREATE TRIGGER validate_customer_contact_update
BEFORE UPDATE ON Customer
FOR EACH ROW
BEGIN
    IF NEW.Contact_Number NOT REGEXP '^[0-9]{10}$' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Invalid contact number: must be exactly 10 digits.';
    END IF;
END //

-- Check stock before inserting a sale detail
CREATE TRIGGER check_stock_before_sale
BEFORE INSERT ON Sales_Details
FOR EACH ROW
BEGIN
    DECLARE current_stock INT DEFAULT 0;

    SELECT Quantity_In_Stock INTO current_stock
    FROM Product
    WHERE Product_ID = NEW.Product_ID;

    IF current_stock IS NULL OR current_stock < NEW.Quantity_Sold THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Insufficient or invalid stock for this product.';
    END IF;
END //

DELIMITER ;



-- SAMPLE DATA

-- Users (dev-only credentials matching backend/scripts/generateHashes.js: admin/admin123, staff1/staff123, staff2/staff123)
INSERT INTO Users (Username, Passwords, Roles) VALUES
('admin', '$2a$10$65qKW0oDzsoyiGwd6kCriOEaydQgUGH84YsCtW6FD.mrEJPxOy.2a', 'Admin'),
('staff1', '$2a$10$sRUL4vWBvx4RvxZc3KXWoeUsPzpwGufjVB4oOI5.XywSTjH6/lZ76', 'Staff'),
('staff2', '$2a$10$yRIiylRYNe9a0xv0df4NLOP5.c14SJjA23DnQ0WM6ziBUYW6SNL2i', 'Staff');

-- Categories
INSERT INTO Category (Category_Name) VALUES
('Electronics'),
('Clothing'),
('Food & Beverages'),
('Office Supplies'),
('Furniture');

-- Suppliers
INSERT INTO Supplier (Supplier_Name, Contact_Number) VALUES
('TechWorld Pvt Ltd', '9876543210'),
('Fashion Hub', '8765432109'),
('FreshMart Suppliers', '7654321098'),
('Office Pro', '6543210987'),
('Home Decor Co', '5432109876');

-- Customers
INSERT INTO Customer (Customer_Name, Contact_Number) VALUES
('Rahul Sharma', '9123456780'),
('Priya Patel', '8234567891'),
('Amit Kumar', '7345678902'),
('Sneha Gupta', '6456789013'),
('Rohan Singh', '5567890124');

-- Products
INSERT INTO Product (Product_Name, Unit_Price, Quantity_In_Stock, Reorder_Level, Category_ID) VALUES
('Laptop HP 15', 45000.00, 50, 10, 1),
('Samsung Galaxy A54', 28000.00, 30, 5, 1),
('Wireless Mouse', 850.00, 100, 20, 1),
('Men Cotton Shirt', 650.00, 200, 30, 2),
('Women Kurti', 950.00, 150, 25, 2),
('Basmati Rice 5kg', 450.00, 500, 100, 3),
('Sunflower Oil 1L', 180.00, 8, 50, 3),
('A4 Paper Bundle', 350.00, 80, 20, 4),
('Ball Pen Pack', 120.00, 300, 50, 4),
('Office Chair', 8500.00, 15, 5, 5);

-- Purchases
INSERT INTO Purchase (Purchase_Date, Supplier_ID, Users_ID) VALUES
('2026-01-10', 1, 1),
('2026-01-15', 2, 2),
('2026-02-05', 3, 1),
('2026-02-20', 4, 2),
('2026-03-01', 5, 1);

-- Purchase Details
INSERT INTO Purchase_Details (Purchase_ID, Product_ID, Quantity_Purchased, Purchase_Price) VALUES
(1, 1, 20, 42000.00),
(1, 2, 15, 25000.00),
(1, 3, 50, 700.00),
(2, 4, 100, 550.00),
(2, 5, 80, 800.00),
(3, 6, 200, 400.00),
(3, 7, 100, 150.00),
(4, 8, 50, 300.00),
(4, 9, 200, 100.00),
(5, 10, 10, 7500.00);

-- Sales
INSERT INTO Sales (Sales_Date, Customer_ID, Users_ID) VALUES
('2026-01-20', 1, 2),
('2026-02-10', 2, 2),
('2026-02-25', 3, 1),
('2026-03-05', 4, 2),
('2026-03-15', 5, 1);

-- Sales Details
INSERT INTO Sales_Details (Sales_ID, Product_ID, Quantity_Sold, Selling_Price) VALUES
(1, 1, 2, 45000.00),
(1, 3, 5, 850.00),
(2, 4, 10, 650.00),
(2, 5, 8, 950.00),
(3, 6, 20, 450.00),
(3, 7, 5, 180.00),
(4, 8, 10, 350.00),
(4, 9, 30, 120.00),
(5, 10, 2, 8500.00),
(5, 2, 3, 28000.00);