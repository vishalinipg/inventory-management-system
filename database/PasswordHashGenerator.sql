-- IMS — Password Hash Generator

USE ims;

-- admin (Admin) password: admin123
UPDATE Users SET Passwords = '$2a$10$AeOk.6osM5C/JScWHj9c3u3UXKF4resXqJMx7mhDA0byxGXgweQ2O' WHERE Username = 'admin';

-- staff1 (Staff) password: staff123
UPDATE Users SET Passwords = '$2a$10$T0ecVDAcbflBRRpU7yjdhOLTs1sAJIRydb7yggFpanZj3u1Iva9fq' WHERE Username = 'staff1';

-- staff2 (Staff) password: staff123
UPDATE Users SET Passwords = '$2a$10$pX1oooA80K3lQCA37PC.qurpL3V2tADFlGZ8hR6Cj7S/g2MAOl2PG' WHERE Username = 'staff2';

-- Login credentials:
--  admin / admin123 (Admin)
--  staff1 / staff123 (Staff)
--  staff2 / staff123 (Staff)