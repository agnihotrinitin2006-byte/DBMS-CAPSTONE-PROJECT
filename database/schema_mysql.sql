-- ============================================================================
-- UNIVERSITY CAFETERIA FOOD DEMAND & WASTE MANAGEMENT SYSTEM
-- Relational Database DDL Schema (MySQL 8.0+)
-- Normalization: 3NF / BCNF
-- Features: Primary Keys, Composite Keys, Foreign Keys, CHECK Constraints,
--           Triggers, Stored Procedures, Transactions with SAVEPOINTS, Views, RBAC
-- ============================================================================

CREATE DATABASE IF NOT EXISTS cafeteria_management_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE cafeteria_management_db;

-- Disable foreign key checks during schema re-creation
SET FOREIGN_KEY_CHECKS = 0;

DROP VIEW IF EXISTS vw_daily_cafeteria_kpis;
DROP VIEW IF EXISTS vw_prepared_vs_consumed;
DROP VIEW IF EXISTS vw_top_wasted_dishes;
DROP VIEW IF EXISTS vw_daily_waste_percentage;

DROP TABLE IF EXISTS AUDIT_LOG;
DROP TABLE IF EXISTS FOOD_WASTE;
DROP TABLE IF EXISTS CONSUMPTION;
DROP TABLE IF EXISTS FOOD_PREPARATION;
DROP TABLE IF EXISTS PURCHASE;
DROP TABLE IF EXISTS RECIPE_INGREDIENT;
DROP TABLE IF EXISTS INGREDIENT;
DROP TABLE IF EXISTS SUPPLIER;
DROP TABLE IF EXISTS MEAL_ATTENDANCE;
DROP TABLE IF EXISTS MENU_SCHEDULE;
DROP TABLE IF EXISTS MENU_ITEM;
DROP TABLE IF EXISTS MENU;
DROP TABLE IF EXISTS STUDENT_PLAN_SUBSCRIPTION;
DROP TABLE IF EXISTS MEAL_PLAN;
DROP TABLE IF EXISTS STUDENT;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- 1. TABLE: STUDENT
-- Stores enrolled university students eligible for cafeteria meal plans.
-- ============================================================================
CREATE TABLE STUDENT (
    student_id VARCHAR(20) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL,
    phone VARCHAR(25) NOT NULL,
    department VARCHAR(80) NOT NULL,
    academic_year ENUM('Freshman', 'Sophomore', 'Junior', 'Senior', 'Graduate') NOT NULL DEFAULT 'Freshman',
    dietary_preference ENUM('Omnivore', 'Vegetarian', 'Vegan', 'Halal', 'Kosher', 'Gluten-Free') NOT NULL DEFAULT 'Omnivore',
    status ENUM('Active', 'Inactive', 'Graduated', 'Suspended') NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_student PRIMARY KEY (student_id),
    CONSTRAINT uq_student_email UNIQUE (email),
    CONSTRAINT chk_student_email CHECK (email LIKE '%@%university.edu' OR email LIKE '%@%.edu' OR email LIKE '%@%')
) ENGINE=InnoDB;

-- ============================================================================
-- 2. TABLE: MEAL_PLAN
-- Defines cafeteria meal subscription plans.
-- ============================================================================
CREATE TABLE MEAL_PLAN (
    plan_id VARCHAR(20) NOT NULL,
    plan_name VARCHAR(100) NOT NULL,
    plan_tier ENUM('Unlimited_Platinum', 'Weekly_21_Gold', 'Weekly_14_Silver', 'Flex_Declining_Balance') NOT NULL,
    meals_per_week INT NOT NULL,
    flex_dining_dollars DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    price_per_semester DECIMAL(10, 2) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_meal_plan PRIMARY KEY (plan_id),
    CONSTRAINT chk_meals_per_week CHECK (meals_per_week >= 0),
    CONSTRAINT chk_flex_dollars CHECK (flex_dining_dollars >= 0.00),
    CONSTRAINT chk_price_semester CHECK (price_per_semester >= 0.00)
) ENGINE=InnoDB;

-- ============================================================================
-- 3. TABLE: STUDENT_PLAN_SUBSCRIPTION
-- Associative table linking students with their chosen meal plan per semester.
-- ============================================================================
CREATE TABLE STUDENT_PLAN_SUBSCRIPTION (
    subscription_id INT AUTO_INCREMENT NOT NULL,
    student_id VARCHAR(20) NOT NULL,
    plan_id VARCHAR(20) NOT NULL,
    semester VARCHAR(25) NOT NULL, -- e.g., 'Fall 2026'
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    remaining_meals INT NOT NULL,
    status ENUM('Active', 'Suspended', 'Expired', 'Cancelled') NOT NULL DEFAULT 'Active',
    enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_student_subscription PRIMARY KEY (subscription_id),
    CONSTRAINT fk_subscription_student FOREIGN KEY (student_id)
        REFERENCES STUDENT (student_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_subscription_plan FOREIGN KEY (plan_id)
        REFERENCES MEAL_PLAN (plan_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT uq_student_semester_subscription UNIQUE (student_id, semester),
    CONSTRAINT chk_subscription_dates CHECK (end_date >= start_date),
    CONSTRAINT chk_remaining_meals CHECK (remaining_meals >= 0)
) ENGINE=InnoDB;

-- ============================================================================
-- 4. TABLE: MENU
-- Represents a designated meal service event (Breakfast, Lunch, Dinner).
-- ============================================================================
CREATE TABLE MENU (
    menu_id INT AUTO_INCREMENT NOT NULL,
    menu_date DATE NOT NULL,
    meal_type ENUM('Breakfast', 'Lunch', 'Dinner', 'Late_Night') NOT NULL,
    theme_title VARCHAR(120) NOT NULL DEFAULT 'Chef Special Daily Menu',
    projected_diners INT NOT NULL DEFAULT 150,
    status ENUM('Draft', 'Published', 'Archived') NOT NULL DEFAULT 'Published',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_menu PRIMARY KEY (menu_id),
    CONSTRAINT uq_menu_date_meal UNIQUE (menu_date, meal_type),
    CONSTRAINT chk_projected_diners CHECK (projected_diners >= 0)
) ENGINE=InnoDB;

-- ============================================================================
-- 5. TABLE: MENU_ITEM
-- Individual culinary recipes and prepared dishes.
-- ============================================================================
CREATE TABLE MENU_ITEM (
    item_id INT AUTO_INCREMENT NOT NULL,
    item_name VARCHAR(120) NOT NULL,
    category ENUM('Main Course', 'Side Dish', 'Soup & Salad', 'Bakery & Dessert', 'Beverage') NOT NULL,
    dietary_classification ENUM('Omnivore', 'Vegetarian', 'Vegan', 'Halal', 'Gluten-Free') NOT NULL DEFAULT 'Omnivore',
    standard_portion_grams DECIMAL(8, 2) NOT NULL,
    calories_per_portion INT NOT NULL DEFAULT 250,
    prep_cost_per_portion DECIMAL(8, 2) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_menu_item PRIMARY KEY (item_id),
    CONSTRAINT uq_menu_item_name UNIQUE (item_name),
    CONSTRAINT chk_portion_grams CHECK (standard_portion_grams > 0),
    CONSTRAINT chk_calories CHECK (calories_per_portion >= 0),
    CONSTRAINT chk_prep_cost CHECK (prep_cost_per_portion >= 0.00)
) ENGINE=InnoDB;

-- ============================================================================
-- 6. TABLE: MENU_SCHEDULE (Composite Primary Key)
-- Maps which menu dishes are offered on which Menu date/meal service.
-- Composite Key: (menu_id, item_id)
-- ============================================================================
CREATE TABLE MENU_SCHEDULE (
    menu_id INT NOT NULL,
    item_id INT NOT NULL,
    planned_portions INT NOT NULL DEFAULT 100,
    scheduled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_menu_schedule PRIMARY KEY (menu_id, item_id),
    CONSTRAINT fk_schedule_menu FOREIGN KEY (menu_id)
        REFERENCES MENU (menu_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_schedule_item FOREIGN KEY (item_id)
        REFERENCES MENU_ITEM (item_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_planned_portions CHECK (planned_portions >= 0)
) ENGINE=InnoDB;

-- ============================================================================
-- 7. TABLE: MEAL_ATTENDANCE (Composite Candidate Key Constraint)
-- Records student check-ins at cafeteria entry turnstiles.
-- ============================================================================
CREATE TABLE MEAL_ATTENDANCE (
    attendance_id INT AUTO_INCREMENT NOT NULL,
    student_id VARCHAR(20) NOT NULL,
    menu_id INT NOT NULL,
    check_in_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    verification_mode ENUM('RFID_Card', 'QR_Scanner', 'Mobile_NFC', 'Manual_Override') NOT NULL DEFAULT 'RFID_Card',
    turnstile_gate VARCHAR(20) NOT NULL DEFAULT 'North_Gate_1',
    CONSTRAINT pk_meal_attendance PRIMARY KEY (attendance_id),
    CONSTRAINT fk_attendance_student FOREIGN KEY (student_id)
        REFERENCES STUDENT (student_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_attendance_menu FOREIGN KEY (menu_id)
        REFERENCES MENU (menu_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT uq_student_menu_attendance UNIQUE (student_id, menu_id)
) ENGINE=InnoDB;

-- ============================================================================
-- 8. TABLE: INGREDIENT
-- Raw inventory commodities utilized to manufacture menu items.
-- ============================================================================
CREATE TABLE INGREDIENT (
    ingredient_id INT AUTO_INCREMENT NOT NULL,
    ingredient_name VARCHAR(120) NOT NULL,
    category ENUM('Produce', 'Meat & Poultry', 'Dairy & Eggs', 'Grains & Pasta', 'Pantry & Spices', 'Oils & Condiments', 'Baking') NOT NULL,
    unit_of_measure VARCHAR(25) NOT NULL, -- e.g., 'kg', 'liters', 'pieces'
    current_stock_quantity DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    safety_threshold_quantity DECIMAL(10, 2) NOT NULL DEFAULT 15.00,
    standard_unit_cost DECIMAL(10, 2) NOT NULL,
    shelf_life_days INT NOT NULL DEFAULT 7,
    storage_facility VARCHAR(50) NOT NULL DEFAULT 'Cold Storage A',
    last_restocked_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_ingredient PRIMARY KEY (ingredient_id),
    CONSTRAINT uq_ingredient_name UNIQUE (ingredient_name),
    CONSTRAINT chk_stock_qty CHECK (current_stock_quantity >= 0.00),
    CONSTRAINT chk_threshold_qty CHECK (safety_threshold_quantity >= 0.00),
    CONSTRAINT chk_unit_cost CHECK (standard_unit_cost >= 0.00),
    CONSTRAINT chk_shelf_life CHECK (shelf_life_days > 0)
) ENGINE=InnoDB;

-- ============================================================================
-- 9. TABLE: RECIPE_INGREDIENT (Bill of Materials)
-- Relates each menu dish to its required ingredient quantities per single portion.
-- Composite Primary Key: (item_id, ingredient_id)
-- ============================================================================
CREATE TABLE RECIPE_INGREDIENT (
    item_id INT NOT NULL,
    ingredient_id INT NOT NULL,
    quantity_required_per_portion DECIMAL(8, 4) NOT NULL,
    prep_loss_factor DECIMAL(4, 2) NOT NULL DEFAULT 1.05, -- 5% prep wastage allowance
    CONSTRAINT pk_recipe_ingredient PRIMARY KEY (item_id, ingredient_id),
    CONSTRAINT fk_recipe_item FOREIGN KEY (item_id)
        REFERENCES MENU_ITEM (item_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_recipe_ingredient FOREIGN KEY (ingredient_id)
        REFERENCES INGREDIENT (ingredient_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_qty_per_portion CHECK (quantity_required_per_portion > 0),
    CONSTRAINT chk_prep_loss CHECK (prep_loss_factor >= 1.00)
) ENGINE=InnoDB;

-- ============================================================================
-- 10. TABLE: SUPPLIER
-- Vendor credentials, procurement terms, and quality evaluation.
-- ============================================================================
CREATE TABLE SUPPLIER (
    supplier_id INT AUTO_INCREMENT NOT NULL,
    supplier_name VARCHAR(150) NOT NULL,
    contact_person VARCHAR(100) NOT NULL,
    email VARCHAR(120) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    address TEXT NOT NULL,
    lead_time_days INT NOT NULL DEFAULT 2,
    rating DECIMAL(3, 2) NOT NULL DEFAULT 4.50,
    status ENUM('Active', 'Preferred', 'Under_Review', 'Suspended') NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_supplier PRIMARY KEY (supplier_id),
    CONSTRAINT uq_supplier_name UNIQUE (supplier_name),
    CONSTRAINT uq_supplier_email UNIQUE (email),
    CONSTRAINT chk_supplier_rating CHECK (rating >= 1.00 AND rating <= 5.00),
    CONSTRAINT chk_lead_time CHECK (lead_time_days >= 0)
) ENGINE=InnoDB;

-- ============================================================================
-- 11. TABLE: PURCHASE
-- Procurement purchase orders issued to replenish ingredient stock.
-- ============================================================================
CREATE TABLE PURCHASE (
    purchase_id INT AUTO_INCREMENT NOT NULL,
    po_number VARCHAR(35) NOT NULL,
    supplier_id INT NOT NULL,
    ingredient_id INT NOT NULL,
    order_date DATE NOT NULL,
    expected_delivery_date DATE NOT NULL,
    actual_delivery_date DATE,
    quantity_ordered DECIMAL(10, 2) NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    total_cost DECIMAL(12, 2) GENERATED ALWAYS AS (quantity_ordered * unit_price) STORED,
    order_status ENUM('Pending', 'Approved', 'Shipped', 'Received', 'Cancelled') NOT NULL DEFAULT 'Pending',
    procured_by_staff_id VARCHAR(30) NOT NULL DEFAULT 'STAFF_PROC_01',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_purchase PRIMARY KEY (purchase_id),
    CONSTRAINT uq_po_number UNIQUE (po_number),
    CONSTRAINT fk_purchase_supplier FOREIGN KEY (supplier_id)
        REFERENCES SUPPLIER (supplier_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_purchase_ingredient FOREIGN KEY (ingredient_id)
        REFERENCES INGREDIENT (ingredient_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_purchase_qty CHECK (quantity_ordered > 0),
    CONSTRAINT chk_purchase_unit_price CHECK (unit_price >= 0.00),
    CONSTRAINT chk_purchase_dates CHECK (expected_delivery_date >= order_date)
) ENGINE=InnoDB;

-- ============================================================================
-- 12. TABLE: FOOD_PREPARATION
-- Production run batch record created by head chef / kitchen staff.
-- ============================================================================
CREATE TABLE FOOD_PREPARATION (
    prep_id INT AUTO_INCREMENT NOT NULL,
    menu_id INT NOT NULL,
    item_id INT NOT NULL,
    prep_date DATE NOT NULL,
    portions_prepared INT NOT NULL,
    prep_staff_id VARCHAR(30) NOT NULL,
    kitchen_station VARCHAR(50) NOT NULL DEFAULT 'Hot Line Station 1',
    start_time TIME NOT NULL,
    completion_time TIME,
    prep_status ENUM('Planned', 'In_Preparation', 'Completed', 'Disposed') NOT NULL DEFAULT 'Completed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_food_preparation PRIMARY KEY (prep_id),
    CONSTRAINT fk_prep_menu FOREIGN KEY (menu_id)
        REFERENCES MENU (menu_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_prep_item FOREIGN KEY (item_id)
        REFERENCES MENU_ITEM (item_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_portions_prepared CHECK (portions_prepared > 0)
) ENGINE=InnoDB;

-- ============================================================================
-- 13. TABLE: CONSUMPTION
-- Records the actual portion counts taken/served to students.
-- ============================================================================
CREATE TABLE CONSUMPTION (
    consumption_id INT AUTO_INCREMENT NOT NULL,
    prep_id INT NOT NULL,
    portions_consumed INT NOT NULL,
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    staff_id VARCHAR(30) NOT NULL,
    notes VARCHAR(255),
    CONSTRAINT pk_consumption PRIMARY KEY (consumption_id),
    CONSTRAINT uq_consumption_prep UNIQUE (prep_id),
    CONSTRAINT fk_consumption_prep FOREIGN KEY (prep_id)
        REFERENCES FOOD_PREPARATION (prep_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT chk_portions_consumed CHECK (portions_consumed >= 0)
) ENGINE=InnoDB;

-- ============================================================================
-- 14. TABLE: FOOD_WASTE
-- Rigorous waste tracking recording over-prep, spoilage, or plate waste.
-- ============================================================================
CREATE TABLE FOOD_WASTE (
    waste_id INT AUTO_INCREMENT NOT NULL,
    prep_id INT NOT NULL,
    portions_wasted INT NOT NULL,
    weight_wasted_kg DECIMAL(8, 2) NOT NULL,
    waste_reason ENUM('Over-Preparation', 'Plate Waste', 'Expired/Spoiled', 'Temperature Abuse', 'Quality Defect') NOT NULL,
    waste_cost DECIMAL(10, 2) NOT NULL,
    disposal_destination ENUM('Composting', 'Bio-Gas Digestor', 'Local Farm Donation', 'Landfill') NOT NULL DEFAULT 'Composting',
    logged_by_staff_id VARCHAR(30) NOT NULL,
    logged_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_food_waste PRIMARY KEY (waste_id),
    CONSTRAINT uq_waste_prep UNIQUE (prep_id),
    CONSTRAINT fk_waste_prep FOREIGN KEY (prep_id)
        REFERENCES FOOD_PREPARATION (prep_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT chk_portions_wasted CHECK (portions_wasted >= 0),
    CONSTRAINT chk_weight_wasted CHECK (weight_wasted_kg >= 0.00),
    CONSTRAINT chk_waste_cost CHECK (waste_cost >= 0.00)
) ENGINE=InnoDB;

-- ============================================================================
-- 15. TABLE: AUDIT_LOG
-- System-wide immutable security, trigger, and transaction audit trail.
-- ============================================================================
CREATE TABLE AUDIT_LOG (
    log_id INT AUTO_INCREMENT NOT NULL,
    action_type VARCHAR(60) NOT NULL,
    table_affected VARCHAR(50) NOT NULL,
    record_id VARCHAR(60) NOT NULL,
    old_value JSON,
    new_value JSON,
    performed_by VARCHAR(50) NOT NULL DEFAULT 'SYSTEM_TRIGGER',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_audit_log PRIMARY KEY (log_id)
) ENGINE=InnoDB;

-- ============================================================================
-- INDEXES FOR PERFORMANCE OPTIMIZATION
-- ============================================================================
CREATE INDEX idx_student_status ON STUDENT (status);
CREATE INDEX idx_subscription_student ON STUDENT_PLAN_SUBSCRIPTION (student_id, status);
CREATE INDEX idx_menu_date_meal ON MENU (menu_date, meal_type);
CREATE INDEX idx_attendance_menu ON MEAL_ATTENDANCE (menu_id, check_in_time);
CREATE INDEX idx_ingredient_category ON INGREDIENT (category, current_stock_quantity);
CREATE INDEX idx_purchase_status_date ON PURCHASE (order_status, order_date);
CREATE INDEX idx_food_prep_date_item ON FOOD_PREPARATION (prep_date, item_id);
CREATE INDEX idx_waste_reason_date ON FOOD_WASTE (waste_reason, logged_at);

-- ============================================================================
-- TRIGGERS
-- Automatic stock adjustments and audit trail generation
-- ============================================================================
DELIMITER $$

-- Trigger 1: Automatically increment ingredient stock when a Purchase Order is marked 'Received'
CREATE TRIGGER trg_after_purchase_received
AFTER UPDATE ON PURCHASE
FOR EACH ROW
BEGIN
    IF OLD.order_status <> 'Received' AND NEW.order_status = 'Received' THEN
        -- Increase stock level
        UPDATE INGREDIENT
        SET current_stock_quantity = current_stock_quantity + NEW.quantity_ordered,
            last_restocked_date = CURDATE()
        WHERE ingredient_id = NEW.ingredient_id;

        -- Record in audit log
        INSERT INTO AUDIT_LOG (action_type, table_affected, record_id, old_value, new_value, performed_by)
        VALUES (
            'PURCHASE_RECEIPT_RESTOCK',
            'INGREDIENT',
            CAST(NEW.ingredient_id AS CHAR),
            JSON_OBJECT('po_number', NEW.po_number, 'status_before', OLD.order_status),
            JSON_OBJECT('quantity_added', NEW.quantity_ordered, 'status_now', NEW.order_status),
            NEW.procured_by_staff_id
        );
    END IF;
END$$

-- Trigger 2: Automatically audit food waste creations
CREATE TRIGGER trg_after_food_waste_logged
AFTER INSERT ON FOOD_WASTE
FOR EACH ROW
BEGIN
    INSERT INTO AUDIT_LOG (action_type, table_affected, record_id, old_value, new_value, performed_by)
    VALUES (
        'FOOD_WASTE_RECORDED',
        'FOOD_WASTE',
        CAST(NEW.waste_id AS CHAR),
        NULL,
        JSON_OBJECT(
            'prep_id', NEW.prep_id,
            'portions_wasted', NEW.portions_wasted,
            'weight_kg', NEW.weight_wasted_kg,
            'reason', NEW.waste_reason,
            'cost', NEW.waste_cost
        ),
        NEW.logged_by_staff_id
    );
END$$

DELIMITER ;

-- ============================================================================
-- STORED PROCEDURE & TRANSACTION WITH SAVEPOINT & AUTOMATIC ROLLBACK
-- Satisfies the Mandatory Transaction & Trigger Challenge:
-- 1. Checks inventory stock for every recipe ingredient.
-- 2. Rolls back COMPLETELY if any ingredient stock is insufficient.
-- 3. Demonstrates SAVEPOINT in multi-step execution.
-- ============================================================================
DELIMITER $$

DROP PROCEDURE IF EXISTS sp_PrepareFoodWithInventoryDeduction$$

CREATE PROCEDURE sp_PrepareFoodWithInventoryDeduction(
    IN p_menu_id INT,
    IN p_item_id INT,
    IN p_prep_date DATE,
    IN p_portions INT,
    IN p_staff_id VARCHAR(30),
    OUT p_out_prep_id INT,
    OUT p_status_code VARCHAR(30),
    OUT p_status_message VARCHAR(255)
)
proc_label: BEGIN
    DECLARE v_missing_ingredient VARCHAR(120);
    DECLARE v_stock_available DECIMAL(10, 2);
    DECLARE v_stock_required DECIMAL(10, 2);
    DECLARE v_done INT DEFAULT FALSE;
    DECLARE v_new_prep_id INT;

    -- Cursor to evaluate required ingredients against current warehouse stock
    DECLARE cur_ingredients CURSOR FOR
        SELECT i.ingredient_name,
               i.current_stock_quantity,
               (ri.quantity_required_per_portion * p_portions * ri.prep_loss_factor) AS total_needed
        FROM RECIPE_INGREDIENT ri
        JOIN INGREDIENT i ON ri.ingredient_id = i.ingredient_id
        WHERE ri.item_id = p_item_id;

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_done = TRUE;

    -- Error handler for unexpected SQL exceptions
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_out_prep_id = 0;
        SET p_status_code = 'TRANSACTION_FAILED';
        SET p_status_message = 'Internal SQL exception encountered. Complete rollback executed.';
    END;

    -- Pre-condition validation
    IF p_portions <= 0 THEN
        SET p_out_prep_id = 0;
        SET p_status_code = 'INVALID_PORTIONS';
        SET p_status_message = 'Portions prepared must be greater than zero.';
        LEAVE proc_label;
    END IF;

    -- START ATOMIC TRANSACTION
    START TRANSACTION;

    -- Define initial SAVEPOINT
    SAVEPOINT prep_checkpoint_init;

    -- Step 1: Pre-flight stock availability verification
    OPEN cur_ingredients;
    check_loop: LOOP
        FETCH cur_ingredients INTO v_missing_ingredient, v_stock_available, v_stock_required;
        IF v_done THEN
            LEAVE check_loop;
        END IF;

        IF v_stock_available < v_stock_required THEN
            -- Insufficient stock found: Close cursor, execute full rollback, return error
            CLOSE cur_ingredients;
            ROLLBACK;
            SET p_out_prep_id = 0;
            SET p_status_code = 'INSUFFICIENT_STOCK';
            SET p_status_message = CONCAT('Cannot prepare dish: Stock deficit for [', v_missing_ingredient, 
                                          ']. Required: ', ROUND(v_stock_required, 2), 
                                          ', Available: ', ROUND(v_stock_available, 2));
            LEAVE proc_label;
        END IF;
    END LOOP check_loop;
    CLOSE cur_ingredients;

    -- Step 2: Create Food Preparation record
    INSERT INTO FOOD_PREPARATION (
        menu_id, item_id, prep_date, portions_prepared, prep_staff_id, start_time, completion_time, prep_status
    ) VALUES (
        p_menu_id, p_item_id, p_prep_date, p_portions, p_staff_id, CURTIME(), ADDTIME(CURTIME(), '01:30:00'), 'Completed'
    );

    SET v_new_prep_id = LAST_INSERT_ID();

    -- Step 3: Define SAVEPOINT before updating inventory
    SAVEPOINT prep_checkpoint_inventory;

    -- Step 4: Deduct exact recipe ingredients from inventory
    UPDATE INGREDIENT i
    JOIN RECIPE_INGREDIENT ri ON i.ingredient_id = ri.ingredient_id
    SET i.current_stock_quantity = i.current_stock_quantity - (ri.quantity_required_per_portion * p_portions * ri.prep_loss_factor)
    WHERE ri.item_id = p_item_id;

    -- Step 5: Audit Log entry
    INSERT INTO AUDIT_LOG (action_type, table_affected, record_id, old_value, new_value, performed_by)
    VALUES (
        'FOOD_PREPARATION_DEDUCT_STOCK',
        'FOOD_PREPARATION',
        CAST(v_new_prep_id AS CHAR),
        NULL,
        JSON_OBJECT('item_id', p_item_id, 'portions', p_portions, 'date', p_prep_date),
        p_staff_id
    );

    -- All operations succeeded: COMMIT transaction
    COMMIT;

    SET p_out_prep_id = v_new_prep_id;
    SET p_status_code = 'SUCCESS';
    SET p_status_message = CONCAT('Food preparation #', v_new_prep_id, ' successfully recorded and inventory decremented.');

END proc_label$$

DELIMITER ;

-- ============================================================================
-- ANALYTICAL VIEWS
-- Real-time KPI summaries for Cafeteria Management
-- ============================================================================

-- 1. Daily Waste Percentage View
CREATE OR REPLACE VIEW vw_daily_waste_percentage AS
SELECT 
    m.menu_date,
    m.meal_type,
    SUM(fp.portions_prepared) AS total_portions_prepared,
    COALESCE(SUM(c.portions_consumed), 0) AS total_portions_consumed,
    COALESCE(SUM(fw.portions_wasted), 0) AS total_portions_wasted,
    COALESCE(SUM(fw.weight_wasted_kg), 0.00) AS total_weight_wasted_kg,
    COALESCE(SUM(fw.waste_cost), 0.00) AS total_waste_cost,
    ROUND(
        (COALESCE(SUM(fw.portions_wasted), 0) * 100.0) / NULLIF(SUM(fp.portions_prepared), 0),
        2
    ) AS waste_percentage
FROM MENU m
JOIN FOOD_PREPARATION fp ON m.menu_id = fp.menu_id
LEFT JOIN CONSUMPTION c ON fp.prep_id = c.prep_id
LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id
GROUP BY m.menu_date, m.meal_type;

-- 2. Top Wasted Dishes View (Highest average waste)
CREATE OR REPLACE VIEW vw_top_wasted_dishes AS
SELECT 
    mi.item_id,
    mi.item_name,
    mi.category,
    COUNT(fp.prep_id) AS prep_sessions_count,
    SUM(fp.portions_prepared) AS total_prepared,
    COALESCE(SUM(fw.portions_wasted), 0) AS total_wasted,
    ROUND(AVG(COALESCE(fw.portions_wasted, 0)), 2) AS avg_portions_wasted_per_session,
    ROUND(
        (COALESCE(SUM(fw.portions_wasted), 0) * 100.0) / NULLIF(SUM(fp.portions_prepared), 0),
        2
    ) AS waste_ratio_pct,
    ROUND(SUM(COALESCE(fw.waste_cost, 0.00)), 2) AS total_waste_financial_loss
FROM MENU_ITEM mi
JOIN FOOD_PREPARATION fp ON mi.item_id = fp.item_id
LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id
GROUP BY mi.item_id, mi.item_name, mi.category;

-- 3. Prepared vs Consumed Comparison View
CREATE OR REPLACE VIEW vw_prepared_vs_consumed AS
SELECT 
    fp.prep_id,
    fp.prep_date,
    m.meal_type,
    mi.item_name,
    mi.category,
    fp.portions_prepared,
    COALESCE(c.portions_consumed, 0) AS portions_consumed,
    COALESCE(fw.portions_wasted, 0) AS portions_wasted,
    (fp.portions_prepared - COALESCE(c.portions_consumed, 0)) AS variance_prepared_vs_consumed,
    ROUND(
        (COALESCE(c.portions_consumed, 0) * 100.0) / NULLIF(fp.portions_prepared, 0),
        2
    ) AS consumption_efficiency_pct
FROM FOOD_PREPARATION fp
JOIN MENU m ON fp.menu_id = m.menu_id
JOIN MENU_ITEM mi ON fp.item_id = mi.item_id
LEFT JOIN CONSUMPTION c ON fp.prep_id = c.prep_id
LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id;

-- 4. High-Level Daily Cafeteria KPIs View
CREATE OR REPLACE VIEW vw_daily_cafeteria_kpis AS
SELECT 
    m.menu_date,
    COUNT(DISTINCT ma.attendance_id) AS total_student_checkins,
    COUNT(DISTINCT fp.prep_id) AS active_menu_items_cooked,
    SUM(fp.portions_prepared) AS total_portions_prepared,
    COALESCE(SUM(c.portions_consumed), 0) AS total_portions_consumed,
    COALESCE(SUM(fw.portions_wasted), 0) AS total_portions_wasted,
    COALESCE(SUM(fw.weight_wasted_kg), 0.00) AS total_waste_kg,
    COALESCE(SUM(fw.waste_cost), 0.00) AS total_waste_cost_usd,
    ROUND(
        (COALESCE(SUM(fw.portions_wasted), 0) * 100.0) / NULLIF(SUM(fp.portions_prepared), 0),
        2
    ) AS daily_waste_index_percentage
FROM MENU m
LEFT JOIN MEAL_ATTENDANCE ma ON m.menu_id = ma.menu_id
LEFT JOIN FOOD_PREPARATION fp ON m.menu_id = fp.menu_id
LEFT JOIN CONSUMPTION c ON fp.prep_id = c.prep_id
LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id
GROUP BY m.menu_date;

-- ============================================================================
-- ROLE-BASED ACCESS CONTROL (RBAC) DATABASE PRIVILEGES
-- Explicit database-level privilege grants for each user role
-- ============================================================================

-- Create Roles
CREATE ROLE IF NOT EXISTS 'cafeteria_student_role';
CREATE ROLE IF NOT EXISTS 'cafeteria_staff_role';
CREATE ROLE IF NOT EXISTS 'cafeteria_procurement_role';
CREATE ROLE IF NOT EXISTS 'cafeteria_manager_role';

-- 1. Student Privileges: Read menus & items, manage own plan, log own attendance
GRANT SELECT ON cafeteria_management_db.MENU TO 'cafeteria_student_role';
GRANT SELECT ON cafeteria_management_db.MENU_ITEM TO 'cafeteria_student_role';
GRANT SELECT ON cafeteria_management_db.MENU_SCHEDULE TO 'cafeteria_student_role';
GRANT SELECT ON cafeteria_management_db.MEAL_PLAN TO 'cafeteria_student_role';
GRANT SELECT ON cafeteria_management_db.STUDENT_PLAN_SUBSCRIPTION TO 'cafeteria_student_role';
GRANT INSERT ON cafeteria_management_db.MEAL_ATTENDANCE TO 'cafeteria_student_role';

-- 2. Cafeteria Kitchen Staff Privileges: View recipes/ingredients, log prep, consumption, waste
GRANT SELECT ON cafeteria_management_db.MENU TO 'cafeteria_staff_role';
GRANT SELECT ON cafeteria_management_db.MENU_ITEM TO 'cafeteria_staff_role';
GRANT SELECT ON cafeteria_management_db.MENU_SCHEDULE TO 'cafeteria_staff_role';
GRANT SELECT ON cafeteria_management_db.INGREDIENT TO 'cafeteria_staff_role';
GRANT SELECT ON cafeteria_management_db.RECIPE_INGREDIENT TO 'cafeteria_staff_role';
GRANT SELECT, INSERT, UPDATE ON cafeteria_management_db.FOOD_PREPARATION TO 'cafeteria_staff_role';
GRANT SELECT, INSERT, UPDATE ON cafeteria_management_db.CONSUMPTION TO 'cafeteria_staff_role';
GRANT SELECT, INSERT, UPDATE ON cafeteria_management_db.FOOD_WASTE TO 'cafeteria_staff_role';
GRANT EXECUTE ON PROCEDURE cafeteria_management_db.sp_PrepareFoodWithInventoryDeduction TO 'cafeteria_staff_role';

-- 3. Procurement Staff Privileges: Manage suppliers, ingredients, purchase orders
GRANT SELECT, INSERT, UPDATE ON cafeteria_management_db.SUPPLIER TO 'cafeteria_procurement_role';
GRANT SELECT, INSERT, UPDATE ON cafeteria_management_db.INGREDIENT TO 'cafeteria_procurement_role';
GRANT SELECT, INSERT, UPDATE ON cafeteria_management_db.PURCHASE TO 'cafeteria_procurement_role';
GRANT SELECT ON cafeteria_management_db.RECIPE_INGREDIENT TO 'cafeteria_procurement_role';
GRANT SELECT ON cafeteria_management_db.AUDIT_LOG TO 'cafeteria_procurement_role';

-- 4. Manager & Admin Privileges: Full access across all tables, views, procedures, and audit logs
GRANT ALL PRIVILEGES ON cafeteria_management_db.* TO 'cafeteria_manager_role';
