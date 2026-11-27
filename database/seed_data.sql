-- ============================================================================
-- UNIVERSITY CAFETERIA FOOD DEMAND & WASTE MANAGEMENT SYSTEM
-- Comprehensive Realistic Multi-Week Seed Dataset
-- ============================================================================

USE cafeteria_management_db;

-- 1. SEED STUDENTS
INSERT INTO STUDENT (student_id, full_name, email, phone, department, academic_year, dietary_preference, status) VALUES
('STU-2024-001', 'Alex Johnson', 'alex.johnson@university.edu', '+1-555-0101', 'Computer Science', 'Senior', 'Omnivore', 'Active'),
('STU-2024-002', 'Samantha Miller', 's.miller@university.edu', '+1-555-0102', 'Mechanical Engineering', 'Junior', 'Vegetarian', 'Active'),
('STU-2024-003', 'Rohan Gupta', 'rohan.gupta@university.edu', '+1-555-0103', 'Data Science', 'Graduate', 'Halal', 'Active'),
('STU-2024-004', 'Emily Davis', 'emily.davis@university.edu', '+1-555-0104', 'Biology & Pre-Med', 'Sophomore', 'Vegan', 'Active'),
('STU-2024-005', 'Marcus Lee', 'marcus.lee@university.edu', '+1-555-0105', 'Business Analytics', 'Senior', 'Omnivore', 'Active'),
('STU-2024-006', 'Olivia Chen', 'olivia.chen@university.edu', '+1-555-0106', 'Architecture', 'Freshman', 'Gluten-Free', 'Active'),
('STU-2024-007', 'David Kim', 'david.kim@university.edu', '+1-555-0107', 'Electrical Engineering', 'Junior', 'Omnivore', 'Active'),
('STU-2024-008', 'Fatima Al-Sayed', 'fatima.sayed@university.edu', '+1-555-0108', 'Civil Engineering', 'Sophomore', 'Halal', 'Active'),
('STU-2024-009', 'Liam O''Connor', 'liam.oconnor@university.edu', '+1-555-0109', 'Physics', 'Freshman', 'Omnivore', 'Active'),
('STU-2024-010', 'Zoe Martinez', 'zoe.martinez@university.edu', '+1-555-0110', 'Chemistry', 'Graduate', 'Vegetarian', 'Active'),
('STU-2024-011', 'Noah Walker', 'noah.walker@university.edu', '+1-555-0111', 'Mathematics', 'Junior', 'Omnivore', 'Active'),
('STU-2024-012', 'Maya Patel', 'maya.patel@university.edu', '+1-555-0112', 'Information Systems', 'Senior', 'Vegetarian', 'Active');

-- 2. SEED MEAL PLANS
INSERT INTO MEAL_PLAN (plan_id, plan_name, plan_tier, meals_per_week, flex_dining_dollars, price_per_semester, is_active) VALUES
('PLAN-UNL-PLATINUM', 'All-Access Unlimited Dining', 'Unlimited_Platinum', 28, 400.00, 2950.00, TRUE),
('PLAN-GOLD-21', 'Campus Gold - 21 Meals/Week', 'Weekly_21_Gold', 21, 250.00, 2450.00, TRUE),
('PLAN-SILVER-14', 'Campus Silver - 14 Meals/Week', 'Weekly_14_Silver', 14, 150.00, 1850.00, TRUE),
('PLAN-FLEX-DEBIT', 'Commuter Flex Dining Pass', 'Flex_Declining_Balance', 7, 750.00, 1150.00, TRUE);

-- 3. SEED STUDENT PLAN SUBSCRIPTIONS (Fall 2026 Semester)
INSERT INTO STUDENT_PLAN_SUBSCRIPTION (student_id, plan_id, semester, start_date, end_date, remaining_meals, status) VALUES
('STU-2024-001', 'PLAN-UNL-PLATINUM', 'Fall 2026', '2026-08-25', '2026-12-20', 350, 'Active'),
('STU-2024-002', 'PLAN-GOLD-21', 'Fall 2026', '2026-08-25', '2026-12-20', 280, 'Active'),
('STU-2024-003', 'PLAN-GOLD-21', 'Fall 2026', '2026-08-25', '2026-12-20', 270, 'Active'),
('STU-2024-004', 'PLAN-SILVER-14', 'Fall 2026', '2026-08-25', '2026-12-20', 190, 'Active'),
('STU-2024-005', 'PLAN-UNL-PLATINUM', 'Fall 2026', '2026-08-25', '2026-12-20', 410, 'Active'),
('STU-2024-006', 'PLAN-FLEX-DEBIT', 'Fall 2026', '2026-08-25', '2026-12-20', 95, 'Active'),
('STU-2024-007', 'PLAN-GOLD-21', 'Fall 2026', '2026-08-25', '2026-12-20', 260, 'Active'),
('STU-2024-008', 'PLAN-SILVER-14', 'Fall 2026', '2026-08-25', '2026-12-20', 180, 'Active'),
('STU-2024-009', 'PLAN-UNL-PLATINUM', 'Fall 2026', '2026-08-25', '2026-12-20', 380, 'Active'),
('STU-2024-010', 'PLAN-GOLD-21', 'Fall 2026', '2026-08-25', '2026-12-20', 290, 'Active');

-- 4. SEED SUPPLIERS
INSERT INTO SUPPLIER (supplier_name, contact_person, email, phone, address, lead_time_days, rating, status) VALUES
('Valley Fresh Organics Ltd.', 'Sarah Jenkins', 'orders@valleyfreshorganics.com', '+1-800-555-4321', '882 Agricultural Valley Way, Salinas, CA', 2, 4.85, 'Preferred'),
('Prime Cut Meats & Poultry', 'Robert DeLuca', 'wholesale@primecutmeats.com', '+1-800-555-9876', '140 Industrial Parkway, Omaha, NE', 3, 4.60, 'Active'),
('Green Meadow Dairy Cooperative', 'Clara Henderson', 'supply@greenmeadowdairy.com', '+1-800-555-1122', '45 Dairy Farm Road, Madison, WI', 1, 4.90, 'Preferred'),
('Pure Grain Mills & Cereals', 'Gregory Allen', 'b2b@puregrainmills.com', '+1-800-555-3344', '220 Silo Boulevard, Des Moines, IA', 4, 4.40, 'Active'),
('Pacific Coast Ocean Harvest', 'Captain David Silva', 'orders@pacificcoastharvest.com', '+1-800-555-7788', '5 Wharf Dock Road, Seattle, WA', 2, 4.75, 'Active'),
('Artisan Bakery Distributors', 'Elena Rostov', 'delivery@artisanbakes.com', '+1-800-555-6677', '910 Flour Mill Lane, Chicago, IL', 1, 4.80, 'Preferred'),
('Global Spice & Condiment Importers', 'Tariq Mansoor', 'import@globalspicetrade.com', '+1-800-555-9900', '120 Harbor Terminal, Elizabeth, NJ', 5, 4.25, 'Active'),
('Sunburst Citrus & Orchards', 'Maria Rodriguez', 'info@sunburstcitrus.com', '+1-800-555-5544', '77 Grove Way, Orlando, FL', 2, 4.70, 'Active');

-- 5. SEED INGREDIENTS
INSERT INTO INGREDIENT (ingredient_name, category, unit_of_measure, current_stock_quantity, safety_threshold_quantity, standard_unit_cost, shelf_life_days, storage_facility, last_restocked_date) VALUES
('Boneless Chicken Breast', 'Meat & Poultry', 'kg', 140.00, 30.00, 6.50, 5, 'Freezer Unit 1', '2026-11-20'),
('Atlantic Salmon Fillet', 'Meat & Poultry', 'kg', 65.00, 20.00, 14.20, 4, 'Freezer Unit 2', '2026-11-21'),
('Lean Ground Beef (85/15)', 'Meat & Poultry', 'kg', 95.00, 25.00, 7.80, 5, 'Freezer Unit 1', '2026-11-19'),
('Firm Organic Tofu', 'Produce', 'kg', 50.00, 15.00, 3.20, 10, 'Refrigerated Section B', '2026-11-20'),
('Basmati Long-Grain Rice', 'Grains & Pasta', 'kg', 320.00, 50.00, 1.85, 180, 'Dry Storeroom Bin 4', '2026-11-10'),
('Italian Penne Rigate Pasta', 'Grains & Pasta', 'kg', 180.00, 40.00, 2.10, 365, 'Dry Storeroom Bin 2', '2026-11-12'),
('Whole Milk (Pasteurized)', 'Dairy & Eggs', 'liters', 210.00, 50.00, 1.15, 12, 'Walk-in Dairy Cooler', '2026-11-22'),
('Aged Cheddar Cheese Block', 'Dairy & Eggs', 'kg', 75.00, 20.00, 8.40, 45, 'Walk-in Dairy Cooler', '2026-11-18'),
('Grade A Farm Fresh Eggs', 'Dairy & Eggs', 'pieces', 600.00, 150.00, 0.25, 21, 'Walk-in Dairy Cooler', '2026-11-21'),
('Fresh Broccoli Florets', 'Produce', 'kg', 85.00, 25.00, 2.75, 6, 'Vegetable Cold Storage', '2026-11-21'),
('Red Bell Peppers', 'Produce', 'kg', 60.00, 18.00, 3.40, 8, 'Vegetable Cold Storage', '2026-11-21'),
('Yellow Onions', 'Produce', 'kg', 120.00, 30.00, 1.20, 30, 'Dry Root Cellar', '2026-11-15'),
('Fresh Garlic Cloves', 'Produce', 'kg', 35.00, 8.00, 4.50, 45, 'Dry Root Cellar', '2026-11-15'),
('Fresh Roma Tomatoes', 'Produce', 'kg', 90.00, 25.00, 2.30, 7, 'Vegetable Cold Storage', '2026-11-22'),
('Extra Virgin Olive Oil', 'Oils & Condiments', 'liters', 80.00, 20.00, 9.50, 360, 'Dry Pantry Rack 1', '2026-11-05'),
('Garam Masala Spice Blend', 'Pantry & Spices', 'kg', 18.00, 5.00, 12.00, 180, 'Spice Cabinet Alpha', '2026-10-30'),
('Heavy Cream (36% Fat)', 'Dairy & Eggs', 'liters', 55.00, 15.00, 4.80, 14, 'Walk-in Dairy Cooler', '2026-11-21'),
('Fresh Baby Spinach', 'Produce', 'kg', 45.00, 15.00, 4.10, 5, 'Vegetable Cold Storage', '2026-11-22'),
('Yukon Gold Potatoes', 'Produce', 'kg', 220.00, 40.00, 1.40, 28, 'Dry Root Cellar', '2026-11-18'),
('All-Purpose Enriched Flour', 'Baking', 'kg', 160.00, 35.00, 1.10, 180, 'Baking Silo Unit', '2026-11-08'),
('Dark Cocoa Powder', 'Baking', 'kg', 25.00, 6.00, 11.50, 365, 'Baking Dry Rack', '2026-11-01'),
('Granulated Pure Sugar', 'Baking', 'kg', 110.00, 30.00, 1.30, 365, 'Baking Silo Unit', '2026-11-08'),
('Fresh Navel Oranges', 'Produce', 'kg', 95.00, 25.00, 2.10, 14, 'Fruit Walk-in Cold', '2026-11-21'),
('Romaine Lettuce Hearts', 'Produce', 'kg', 55.00, 15.00, 2.60, 6, 'Vegetable Cold Storage', '2026-11-21'),
('Parmesan Cheese (Grated)', 'Dairy & Eggs', 'kg', 30.00, 8.00, 13.50, 60, 'Walk-in Dairy Cooler', '2026-11-17');

-- 6. SEED MENU ITEMS (Dishes)
INSERT INTO MENU_ITEM (item_name, category, dietary_classification, standard_portion_grams, calories_per_portion, prep_cost_per_portion, is_active) VALUES
('Chicken Tikka Masala with Basmati Rice', 'Main Course', 'Halal', 380.00, 560, 4.25, TRUE),
('Grilled Atlantic Salmon with Herb Quinoa', 'Main Course', 'Omnivore', 320.00, 490, 6.80, TRUE),
('Vegetarian Garden Lasagna', 'Main Course', 'Vegetarian', 350.00, 480, 3.40, TRUE),
('Crispy Tofu & Stir-Fry Vegetable Bowl', 'Main Course', 'Vegan', 330.00, 410, 2.90, TRUE),
('Classic Cheeseburger on Brioche', 'Main Course', 'Omnivore', 300.00, 620, 3.80, TRUE),
('Roasted Garlic Mashed Potatoes', 'Side Dish', 'Vegetarian', 180.00, 210, 1.10, TRUE),
('Steamed Lemon Garlic Broccoli', 'Side Dish', 'Vegan', 150.00, 85, 0.95, TRUE),
('Creamy Tomato Basil Soup', 'Soup & Salad', 'Vegetarian', 240.00, 180, 1.30, TRUE),
('Caesar Salad with Parmesan Croutons', 'Soup & Salad', 'Vegetarian', 160.00, 220, 1.60, TRUE),
('Warm Chocolate Lava Cake', 'Bakery & Dessert', 'Vegetarian', 120.00, 380, 1.45, TRUE),
('Fresh Pressed Valencia Orange Juice', 'Beverage', 'Vegan', 250.00, 110, 0.85, TRUE),
('Herb-Crusted Roast Chicken Quarter', 'Main Course', 'Omnivore', 340.00, 510, 3.60, TRUE),
('Mediterranean Chickpea & Spinach Stew', 'Main Course', 'Vegan', 320.00, 370, 2.20, TRUE);

-- 7. SEED RECIPE INGREDIENTS (Bill of Materials)
INSERT INTO RECIPE_INGREDIENT (item_id, ingredient_id, quantity_required_per_portion, prep_loss_factor) VALUES
-- 1. Chicken Tikka Masala: Chicken (0.22kg), Basmati Rice (0.09kg), Heavy Cream (0.04L), Garam Masala (0.008kg), Onions (0.04kg), Garlic (0.01kg)
(1, 1, 0.2200, 1.05),
(1, 5, 0.0900, 1.02),
(1, 17, 0.0400, 1.00),
(1, 16, 0.0080, 1.00),
(1, 12, 0.0400, 1.10),
(1, 13, 0.0100, 1.05),

-- 2. Grilled Salmon: Salmon (0.20kg), Olive Oil (0.02L), Garlic (0.008kg), Broccoli (0.08kg)
(2, 2, 0.2000, 1.04),
(2, 15, 0.0200, 1.00),
(2, 13, 0.0080, 1.05),
(2, 10, 0.0800, 1.10),

-- 3. Vegetarian Lasagna: Penne/Pasta (0.12kg), Cheddar (0.05kg), Roma Tomatoes (0.10kg), Spinach (0.04kg), Onions (0.03kg)
(3, 6, 0.1200, 1.00),
(3, 8, 0.0500, 1.02),
(3, 14, 0.1000, 1.08),
(3, 18, 0.0400, 1.10),
(3, 12, 0.0300, 1.10),

-- 4. Tofu Stir-Fry: Tofu (0.18kg), Broccoli (0.08kg), Bell Peppers (0.06kg), Rice (0.08kg), Olive Oil (0.015L)
(4, 4, 0.1800, 1.02),
(4, 10, 0.0800, 1.10),
(4, 11, 0.0600, 1.10),
(4, 5, 0.0800, 1.02),
(4, 15, 0.0150, 1.00),

-- 5. Cheeseburger: Ground Beef (0.18kg), Cheddar (0.03kg), Onions (0.02kg), Eggs (0.2 pieces)
(5, 3, 0.1800, 1.05),
(5, 8, 0.0300, 1.00),
(5, 12, 0.0200, 1.10),
(5, 9, 0.2000, 1.00),

-- 6. Mashed Potatoes: Potatoes (0.25kg), Whole Milk (0.05L), Cheddar (0.02kg), Garlic (0.006kg)
(6, 19, 0.2500, 1.15),
(6, 7, 0.0500, 1.00),
(6, 8, 0.0200, 1.00),
(6, 13, 0.0060, 1.05),

-- 7. Steamed Broccoli: Broccoli (0.16kg), Olive Oil (0.01L), Garlic (0.005kg)
(7, 10, 0.1600, 1.12),
(7, 15, 0.0100, 1.00),
(7, 13, 0.0050, 1.05),

-- 8. Tomato Basil Soup: Roma Tomatoes (0.20kg), Heavy Cream (0.03L), Onions (0.03kg), Garlic (0.008kg)
(8, 14, 0.2000, 1.05),
(8, 17, 0.0300, 1.00),
(8, 12, 0.0300, 1.10),
(8, 13, 0.0080, 1.05),

-- 9. Caesar Salad: Romaine (0.12kg), Parmesan (0.025kg), Olive Oil (0.015L), Eggs (0.2 pieces)
(9, 24, 0.1200, 1.10),
(9, 25, 0.0250, 1.00),
(9, 15, 0.0150, 1.00),
(9, 9, 0.2000, 1.00),

-- 10. Chocolate Lava Cake: Flour (0.04kg), Cocoa Powder (0.025kg), Sugar (0.04kg), Eggs (0.5 pieces), Milk (0.03L)
(10, 20, 0.0400, 1.02),
(10, 21, 0.0250, 1.00),
(10, 22, 0.0400, 1.00),
(10, 9, 0.5000, 1.00),
(10, 7, 0.0300, 1.00);

-- 8. SEED MENUS (Daily Meal Events across multiple dates)
INSERT INTO MENU (menu_id, menu_date, meal_type, theme_title, projected_diners, status) VALUES
(1, '2026-11-20', 'Breakfast', 'Power Sunrise Breakfast', 120, 'Published'),
(2, '2026-11-20', 'Lunch', 'Chef Global Flavors: Asian & Italian', 220, 'Published'),
(3, '2026-11-20', 'Dinner', 'Harvest Comfort Classic Dinner', 190, 'Published'),
(4, '2026-11-21', 'Breakfast', 'Continental & Hot Porridge Station', 115, 'Published'),
(5, '2026-11-21', 'Lunch', 'Coastal Grill & Artisan Sandwiches', 240, 'Published'),
(6, '2026-11-21', 'Dinner', 'Flavors of South Asia Night', 210, 'Published'),
(7, '2026-11-22', 'Breakfast', 'Sunday Pancake & Omelet Bar', 140, 'Published'),
(8, '2026-11-22', 'Lunch', 'Mediterranean Sun Feast', 230, 'Published'),
(9, '2026-11-22', 'Dinner', 'Sunday Roast & Fresh Pasta Buffet', 200, 'Published'),
(10, '2026-11-23', 'Breakfast', 'Academic Week Morning Kickoff', 130, 'Published'),
(11, '2026-11-23', 'Lunch', 'Campus Gourmet Burgers & Greens', 250, 'Published'),
(12, '2026-11-23', 'Dinner', 'Tandoori & Vegetarian Delights', 220, 'Published');

-- 9. SEED MENU SCHEDULES (Mapping items to menus)
INSERT INTO MENU_SCHEDULE (menu_id, item_id, planned_portions) VALUES
-- Menu 2 (Nov 20 Lunch)
(2, 1, 90),
(2, 3, 70),
(2, 7, 60),
(2, 10, 50),
-- Menu 3 (Nov 20 Dinner)
(3, 5, 100),
(3, 6, 80),
(3, 8, 60),
-- Menu 5 (Nov 21 Lunch)
(5, 2, 80),
(5, 4, 65),
(5, 9, 60),
-- Menu 6 (Nov 21 Dinner)
(6, 1, 110),
(6, 3, 75),
(6, 10, 60),
-- Menu 8 (Nov 22 Lunch)
(8, 4, 85),
(8, 2, 70),
(8, 9, 65),
-- Menu 9 (Nov 22 Dinner)
(9, 5, 95),
(9, 6, 80),
(9, 8, 70),
-- Menu 11 (Nov 23 Lunch)
(11, 5, 110),
(11, 4, 75),
(11, 9, 70),
-- Menu 12 (Nov 23 Dinner)
(12, 1, 115),
(12, 3, 80),
(12, 10, 65);

-- 10. SEED MEAL ATTENDANCE (Student Check-ins)
INSERT INTO MEAL_ATTENDANCE (student_id, menu_id, check_in_time, verification_mode, turnstile_gate) VALUES
('STU-2024-001', 2, '2026-11-20 12:15:20', 'RFID_Card', 'North_Gate_1'),
('STU-2024-002', 2, '2026-11-20 12:22:45', 'QR_Scanner', 'North_Gate_2'),
('STU-2024-003', 2, '2026-11-20 12:35:10', 'RFID_Card', 'South_Gate_1'),
('STU-2024-005', 2, '2026-11-20 12:40:02', 'Mobile_NFC', 'North_Gate_1'),
('STU-2024-007', 2, '2026-11-20 12:55:18', 'RFID_Card', 'North_Gate_2'),
('STU-2024-001', 3, '2026-11-20 18:10:00', 'RFID_Card', 'North_Gate_1'),
('STU-2024-003', 3, '2026-11-20 18:25:30', 'RFID_Card', 'South_Gate_1'),
('STU-2024-005', 3, '2026-11-20 18:45:12', 'Mobile_NFC', 'North_Gate_1'),
('STU-2024-009', 3, '2026-11-20 19:00:22', 'RFID_Card', 'South_Gate_2'),
('STU-2024-002', 5, '2026-11-21 12:10:15', 'QR_Scanner', 'North_Gate_2'),
('STU-2024-004', 5, '2026-11-21 12:20:00', 'RFID_Card', 'North_Gate_1'),
('STU-2024-006', 5, '2026-11-21 12:38:40', 'Mobile_NFC', 'South_Gate_1'),
('STU-2024-008', 5, '2026-11-21 12:45:12', 'RFID_Card', 'North_Gate_1'),
('STU-2024-010', 5, '2026-11-21 13:05:00', 'QR_Scanner', 'South_Gate_2'),
('STU-2024-001', 6, '2026-11-21 18:15:20', 'RFID_Card', 'North_Gate_1'),
('STU-2024-003', 6, '2026-11-21 18:30:10', 'RFID_Card', 'South_Gate_1'),
('STU-2024-007', 6, '2026-11-21 18:50:40', 'RFID_Card', 'North_Gate_2'),
('STU-2024-009', 6, '2026-11-21 19:10:05', 'RFID_Card', 'South_Gate_1'),
('STU-2024-002', 8, '2026-11-22 12:30:00', 'QR_Scanner', 'North_Gate_2'),
('STU-2024-004', 8, '2026-11-22 12:42:15', 'RFID_Card', 'North_Gate_1'),
('STU-2024-010', 8, '2026-11-22 13:00:10', 'QR_Scanner', 'South_Gate_2'),
('STU-2024-012', 8, '2026-11-22 13:15:30', 'RFID_Card', 'North_Gate_1'),
('STU-2024-001', 11, '2026-11-23 12:12:00', 'RFID_Card', 'North_Gate_1'),
('STU-2024-005', 11, '2026-11-23 12:25:00', 'Mobile_NFC', 'North_Gate_1'),
('STU-2024-007', 11, '2026-11-23 12:40:00', 'RFID_Card', 'South_Gate_1');

-- 11. SEED PURCHASES
INSERT INTO PURCHASE (po_number, supplier_id, ingredient_id, order_date, expected_delivery_date, actual_delivery_date, quantity_ordered, unit_price, order_status, procured_by_staff_id) VALUES
('PO-2026-1101', 1, 1, '2026-11-16', '2026-11-18', '2026-11-18', 120.00, 6.40, 'Received', 'STAFF_PROC_01'),
('PO-2026-1102', 5, 2, '2026-11-17', '2026-11-19', '2026-11-19', 50.00, 14.00, 'Received', 'STAFF_PROC_01'),
('PO-2026-1103', 2, 3, '2026-11-16', '2026-11-19', '2026-11-19', 80.00, 7.75, 'Received', 'STAFF_PROC_02'),
('PO-2026-1104', 3, 7, '2026-11-18', '2026-11-20', '2026-11-20', 150.00, 1.15, 'Received', 'STAFF_PROC_01'),
('PO-2026-1105', 4, 5, '2026-11-08', '2026-11-12', '2026-11-12', 200.00, 1.80, 'Received', 'STAFF_PROC_02'),
('PO-2026-1106', 1, 10, '2026-11-19', '2026-11-21', '2026-11-21', 60.00, 2.70, 'Received', 'STAFF_PROC_01'),
('PO-2026-1107', 1, 1, '2026-11-22', '2026-11-24', NULL, 80.00, 6.50, 'Approved', 'STAFF_PROC_01'),
('PO-2026-1108', 3, 8, '2026-11-22', '2026-11-25', NULL, 40.00, 8.40, 'Pending', 'STAFF_PROC_02'),
('PO-2026-1109', 5, 2, '2026-11-23', '2026-11-25', NULL, 45.00, 14.20, 'Shipped', 'STAFF_PROC_01');

-- 12. SEED FOOD PREPARATION RECORDS
INSERT INTO FOOD_PREPARATION (prep_id, menu_id, item_id, prep_date, portions_prepared, prep_staff_id, kitchen_station, start_time, completion_time, prep_status) VALUES
-- Nov 20 Lunch (Menu 2)
(1, 2, 1, '2026-11-20', 90, 'CHEF_MARIO', 'Main Hot Line', '10:00:00', '11:45:00', 'Completed'),
(2, 2, 3, '2026-11-20', 65, 'CHEF_LUCAS', 'Baking Oven 2', '09:30:00', '11:30:00', 'Completed'),
(3, 2, 7, '2026-11-20', 60, 'COOK_SARAH', 'Vegetable Station', '11:00:00', '11:40:00', 'Completed'),
-- Nov 20 Dinner (Menu 3)
(4, 3, 5, '2026-11-20', 95, 'CHEF_MARIO', 'Grill Station 1', '16:30:00', '17:45:00', 'Completed'),
(5, 3, 6, '2026-11-20', 80, 'COOK_SARAH', 'Side Station', '16:00:00', '17:30:00', 'Completed'),
-- Nov 21 Lunch (Menu 5)
(6, 5, 2, '2026-11-21', 80, 'CHEF_MARIO', 'Fish/Saute Station', '10:15:00', '11:45:00', 'Completed'),
(7, 5, 4, '2026-11-21', 60, 'CHEF_LUCAS', 'Wok Station', '10:30:00', '11:35:00', 'Completed'),
(8, 5, 9, '2026-11-21', 55, 'COOK_ANNA', 'Pantry & Salads', '10:45:00', '11:30:00', 'Completed'),
-- Nov 21 Dinner (Menu 6)
(9, 6, 1, '2026-11-21', 110, 'CHEF_MARIO', 'Main Hot Line', '16:00:00', '17:40:00', 'Completed'),
(10, 6, 3, '2026-11-21', 70, 'CHEF_LUCAS', 'Baking Oven 2', '15:45:00', '17:30:00', 'Completed'),
-- Nov 22 Lunch (Menu 8)
(11, 8, 4, '2026-11-22', 80, 'CHEF_LUCAS', 'Wok Station', '10:30:00', '11:40:00', 'Completed'),
(12, 8, 2, '2026-11-22', 70, 'CHEF_MARIO', 'Fish/Saute Station', '10:15:00', '11:45:00', 'Completed'),
-- Nov 22 Dinner (Menu 9)
(13, 9, 5, '2026-11-22', 90, 'CHEF_MARIO', 'Grill Station 1', '16:30:00', '17:40:00', 'Completed'),
(14, 9, 6, '2026-11-22', 75, 'COOK_SARAH', 'Side Station', '16:00:00', '17:25:00', 'Completed'),
-- Nov 23 Lunch (Menu 11)
(15, 11, 5, '2026-11-23', 105, 'CHEF_MARIO', 'Grill Station 1', '10:00:00', '11:40:00', 'Completed'),
(16, 11, 4, '2026-11-23', 70, 'CHEF_LUCAS', 'Wok Station', '10:30:00', '11:35:00', 'Completed');

-- 13. SEED CONSUMPTION RECORDS
INSERT INTO CONSUMPTION (prep_id, portions_consumed, recorded_at, staff_id, notes) VALUES
(1, 82, '2026-11-20 14:15:00', 'STAFF_LEAD_01', 'High demand for Tikka Masala; well-received'),
(2, 54, '2026-11-20 14:15:00', 'STAFF_LEAD_01', 'Vegetarian lasagna consumption met baseline expectations'),
(3, 48, '2026-11-20 14:15:00', 'STAFF_LEAD_02', 'Broccoli side finished cleanly'),
(4, 88, '2026-11-20 20:30:00', 'STAFF_LEAD_01', 'Cheeseburgers near sell-out'),
(5, 71, '2026-11-20 20:30:00', 'STAFF_LEAD_02', 'Mashed potatoes steady portions'),
(6, 68, '2026-11-21 14:15:00', 'STAFF_LEAD_01', 'Salmon popular among faculty & upperclassmen'),
(7, 46, '2026-11-21 14:15:00', 'STAFF_LEAD_02', 'Tofu bowl demand slightly lower than planned'),
(8, 49, '2026-11-21 14:15:00', 'STAFF_LEAD_02', 'Salad greens portioned effectively'),
(9, 102, '2026-11-21 20:30:00', 'STAFF_LEAD_01', 'Friday dinner rush, almost fully consumed'),
(10, 58, '2026-11-21 20:30:00', 'STAFF_LEAD_02', 'Lasagna portions left over'),
(11, 62, '2026-11-22 14:15:00', 'STAFF_LEAD_02', 'Sunday vegan turnout moderate'),
(12, 63, '2026-11-22 14:15:00', 'STAFF_LEAD_01', 'Salmon Sunday lunch standard demand'),
(13, 83, '2026-11-22 20:30:00', 'STAFF_LEAD_01', 'Burger night popular as usual'),
(14, 66, '2026-11-22 20:30:00', 'STAFF_LEAD_02', 'Mashed potatoes side surplus'),
(15, 96, '2026-11-23 14:10:00', 'STAFF_LEAD_01', 'Monday noon rush was heavy'),
(16, 56, '2026-11-23 14:10:00', 'STAFF_LEAD_02', 'Tofu stir fry leftovers recorded');

-- 14. SEED FOOD WASTE RECORDS
INSERT INTO FOOD_WASTE (prep_id, portions_wasted, weight_wasted_kg, waste_reason, waste_cost, disposal_destination, logged_by_staff_id, logged_at) VALUES
(1, 8, 3.04, 'Over-Preparation', 34.00, 'Composting', 'STAFF_LOG_01', '2026-11-20 14:30:00'),
(2, 11, 3.85, 'Over-Preparation', 37.40, 'Composting', 'STAFF_LOG_01', '2026-11-20 14:30:00'),
(3, 12, 1.80, 'Plate Waste', 11.40, 'Bio-Gas Digestor', 'STAFF_LOG_02', '2026-11-20 14:30:00'),
(4, 7, 2.10, 'Plate Waste', 26.60, 'Composting', 'STAFF_LOG_01', '2026-11-20 20:45:00'),
(5, 9, 1.62, 'Over-Preparation', 9.90, 'Bio-Gas Digestor', 'STAFF_LOG_02', '2026-11-20 20:45:00'),
(6, 12, 3.84, 'Over-Preparation', 81.60, 'Local Farm Donation', 'STAFF_LOG_01', '2026-11-21 14:30:00'),
(7, 14, 4.62, 'Over-Preparation', 40.60, 'Composting', 'STAFF_LOG_02', '2026-11-21 14:30:00'),
(8, 6, 0.96, 'Plate Waste', 9.60, 'Composting', 'STAFF_LOG_02', '2026-11-21 14:30:00'),
(9, 8, 3.04, 'Plate Waste', 34.00, 'Bio-Gas Digestor', 'STAFF_LOG_01', '2026-11-21 20:45:00'),
(10, 12, 4.20, 'Over-Preparation', 40.80, 'Composting', 'STAFF_LOG_02', '2026-11-21 20:45:00'),
(11, 18, 5.94, 'Over-Preparation', 52.20, 'Local Farm Donation', 'STAFF_LOG_02', '2026-11-22 14:30:00'),
(12, 7, 2.24, 'Temperature Abuse', 47.60, 'Landfill', 'STAFF_LOG_01', '2026-11-22 14:30:00'),
(13, 7, 2.10, 'Plate Waste', 26.60, 'Composting', 'STAFF_LOG_01', '2026-11-22 20:45:00'),
(14, 9, 1.62, 'Over-Preparation', 9.90, 'Bio-Gas Digestor', 'STAFF_LOG_02', '2026-11-22 20:45:00'),
(15, 9, 2.70, 'Plate Waste', 34.20, 'Composting', 'STAFF_LOG_01', '2026-11-23 14:30:00'),
(16, 14, 4.62, 'Over-Preparation', 40.60, 'Composting', 'STAFF_LOG_02', '2026-11-23 14:30:00');

-- 15. SEED INITIAL AUDIT LOGS
INSERT INTO AUDIT_LOG (action_type, table_affected, record_id, old_value, new_value, performed_by, created_at) VALUES
('SYSTEM_INITIALIZATION', 'SYSTEM', 'BOOTSTRAP', NULL, '{"status": "Database Initialized Successfully"}', 'SYSTEM_ADMIN', '2026-11-20 08:00:00'),
('PURCHASE_RECEIPT_RESTOCK', 'INGREDIENT', '1', '{"po_number": "PO-2026-1101", "status_before": "Shipped"}', '{"quantity_added": 120.00, "status_now": "Received"}', 'STAFF_PROC_01', '2026-11-18 10:14:22'),
('FOOD_PREPARATION_DEDUCT_STOCK', 'FOOD_PREPARATION', '1', NULL, '{"item_id": 1, "portions": 90, "date": "2026-11-20"}', 'CHEF_MARIO', '2026-11-20 10:00:00'),
('FOOD_WASTE_RECORDED', 'FOOD_WASTE', '1', NULL, '{"prep_id": 1, "portions_wasted": 8, "reason": "Over-Preparation", "cost": 34.00}', 'STAFF_LOG_01', '2026-11-20 14:30:00'),
('FOOD_WASTE_RECORDED', 'FOOD_WASTE', '6', NULL, '{"prep_id": 6, "portions_wasted": 12, "reason": "Over-Preparation", "cost": 81.60}', 'STAFF_LOG_01', '2026-11-21 14:30:00');
