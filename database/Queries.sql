USE ims;

-- 1. TABLES LIST
SHOW TABLES;

-- 2. PRODUCT TABLE DATA
SELECT * FROM Product;

-- 3. SALES TABLE DATA
SELECT * FROM Sales;
SELECT * FROM Sales_Details;

-- 4. PURCHASE TABLE DATA
SELECT * FROM Purchase;
SELECT * FROM Purchase_Details;

-- 5. AGGREGATE QUERY OUTPUT
SELECT p.Product_Name, SUM(sd.Quantity_Sold) AS Total_Sold
FROM Product p
JOIN Sales_Details sd ON p.Product_ID = sd.Product_ID
GROUP BY p.Product_Name;

-- 6. TRIGGER TEST - INVALID CONTACT
-- This should FAIL (validation trigger)
INSERT INTO Customer (Customer_Name, Contact_Number)
VALUES ('Test User', '12345');

-- 7. TRIGGER TEST - INVALID STOCK
-- This should FAIL (stock trigger)
INSERT INTO Sales_Details (Sales_ID, Product_ID, Quantity_Sold, Selling_Price)
VALUES (1, 1, 9999, 50000);

-- 8. TRIGGER TEST - VALID INSERT
-- This should SUCCESSFULLY insert
INSERT INTO Sales_Details (Sales_ID, Product_ID, Quantity_Sold, Selling_Price)
VALUES (1, 2, 1, 28000);
SELECT * FROM Sales_Details;

-- 9. TABLE STRUCTURE
DESC Product;