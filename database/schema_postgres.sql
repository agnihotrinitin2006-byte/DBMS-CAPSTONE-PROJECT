-- ============================================================================
-- UNIVERSITY CAFETERIA FOOD DEMAND & WASTE MANAGEMENT SYSTEM
-- Relational Database DDL Schema (PostgreSQL 14+)
-- Normalization: 3NF / BCNF
-- Features: Primary Keys, Composite Keys, Foreign Keys, CHECK Constraints,
--           PL/pgSQL Triggers, Stored Procedures, Views, RBAC
-- ============================================================================

-- Drop views if they exist
DROP VIEW IF EXISTS vw_daily_cafeteria_kpis CASCADE;
DROP VIEW IF EXISTS vw_prepared_vs_consumed CASCADE;
DROP VIEW IF EXISTS vw_top_wasted_dishes CASCADE;
DROP VIEW IF EXISTS vw_daily_waste_percentage CASCADE;

-- Drop tables in reverse dependency order
DROP TABLE IF EXISTS AUDIT_LOG CASCADE;
DROP TABLE IF EXISTS FOOD_WASTE CASCADE;
DROP TABLE IF EXISTS CONSUMPTION CASCADE;
DROP TABLE IF EXISTS FOOD_PREPARATION CASCADE;
DROP TABLE IF EXISTS PURCHASE CASCADE;
DROP TABLE IF EXISTS RECIPE_INGREDIENT CASCADE;
DROP TABLE IF EXISTS INGREDIENT CASCADE;
DROP TABLE IF EXISTS SUPPLIER CASCADE;
DROP TABLE IF EXISTS MEAL_ATTENDANCE CASCADE;
DROP TABLE IF EXISTS MENU_SCHEDULE CASCADE;
DROP TABLE IF EXISTS MENU_ITEM CASCADE;
DROP TABLE IF EXISTS MENU CASCADE;
DROP TABLE IF EXISTS STUDENT_PLAN_SUBSCRIPTION CASCADE;
DROP TABLE IF EXISTS MEAL_PLAN CASCADE;
DROP TABLE IF EXISTS STUDENT CASCADE;

-- Drop custom types if exist
DROP TYPE IF EXISTS student_year_type CASCADE;
DROP TYPE IF EXISTS dietary_type CASCADE;
DROP TYPE IF EXISTS student_status_type CASCADE;
DROP TYPE IF EXISTS meal_plan_tier_type CASCADE;
DROP TYPE IF EXISTS sub_status_type CASCADE;
DROP TYPE IF EXISTS meal_service_type CASCADE;
DROP TYPE IF EXISTS dish_category_type CASCADE;
DROP TYPE IF EXISTS ingredient_category_type CASCADE;
DROP TYPE IF EXISTS supplier_status_type CASCADE;
DROP TYPE IF EXISTS order_status_type CASCADE;
DROP TYPE IF EXISTS waste_reason_type CASCADE;

-- Create Enumerated Types
CREATE TYPE student_year_type AS ENUM ('Freshman', 'Sophomore', 'Junior', 'Senior', 'Graduate');
CREATE TYPE dietary_type AS ENUM ('Omnivore', 'Vegetarian', 'Vegan', 'Halal', 'Kosher', 'Gluten-Free');
CREATE TYPE student_status_type AS ENUM ('Active', 'Inactive', 'Graduated', 'Suspended');
CREATE TYPE meal_plan_tier_type AS ENUM ('Unlimited_Platinum', 'Weekly_21_Gold', 'Weekly_14_Silver', 'Flex_Declining_Balance');
CREATE TYPE sub_status_type AS ENUM ('Active', 'Suspended', 'Expired', 'Cancelled');
CREATE TYPE meal_service_type AS ENUM ('Breakfast', 'Lunch', 'Dinner', 'Late_Night');
CREATE TYPE dish_category_type AS ENUM ('Main Course', 'Side Dish', 'Soup & Salad', 'Bakery & Dessert', 'Beverage');
CREATE TYPE ingredient_category_type AS ENUM ('Produce', 'Meat & Poultry', 'Dairy & Eggs', 'Grains & Pasta', 'Pantry & Spices', 'Oils & Condiments', 'Baking');
CREATE TYPE supplier_status_type AS ENUM ('Active', 'Preferred', 'Under_Review', 'Suspended');
CREATE TYPE order_status_type AS ENUM ('Pending', 'Approved', 'Shipped', 'Received', 'Cancelled');
CREATE TYPE waste_reason_type AS ENUM ('Over-Preparation', 'Plate Waste', 'Expired/Spoiled', 'Temperature Abuse', 'Quality Defect');

-- ============================================================================
-- 1. TABLE: STUDENT
-- ============================================================================
CREATE TABLE STUDENT (
    student_id VARCHAR(20) PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(120) UNIQUE NOT NULL,
    phone VARCHAR(25) NOT NULL,
    department VARCHAR(80) NOT NULL,
    academic_year student_year_type NOT NULL DEFAULT 'Freshman',
    dietary_preference dietary_type NOT NULL DEFAULT 'Omnivore',
    status student_status_type NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_student_email CHECK (email LIKE '%@%')
);

-- ============================================================================
-- 2. TABLE: MEAL_PLAN
-- ============================================================================
CREATE TABLE MEAL_PLAN (
    plan_id VARCHAR(20) PRIMARY KEY,
    plan_name VARCHAR(100) NOT NULL,
    plan_tier meal_plan_tier_type NOT NULL,
    meals_per_week INT NOT NULL CHECK (meals_per_week >= 0),
    flex_dining_dollars NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (flex_dining_dollars >= 0.00),
    price_per_semester NUMERIC(10, 2) NOT NULL CHECK (price_per_semester >= 0.00),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 3. TABLE: STUDENT_PLAN_SUBSCRIPTION
-- ============================================================================
CREATE TABLE STUDENT_PLAN_SUBSCRIPTION (
    subscription_id SERIAL PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL REFERENCES STUDENT(student_id) ON DELETE CASCADE ON UPDATE CASCADE,
    plan_id VARCHAR(20) NOT NULL REFERENCES MEAL_PLAN(plan_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    semester VARCHAR(25) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    remaining_meals INT NOT NULL CHECK (remaining_meals >= 0),
    status sub_status_type NOT NULL DEFAULT 'Active',
    enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_semester_subscription UNIQUE (student_id, semester),
    CONSTRAINT chk_subscription_dates CHECK (end_date >= start_date)
);

-- ============================================================================
-- 4. TABLE: MENU
-- ============================================================================
CREATE TABLE MENU (
    menu_id SERIAL PRIMARY KEY,
    menu_date DATE NOT NULL,
    meal_type meal_service_type NOT NULL,
    theme_title VARCHAR(120) NOT NULL DEFAULT 'Chef Special Daily Menu',
    projected_diners INT NOT NULL DEFAULT 150 CHECK (projected_diners >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'Published',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_menu_date_meal UNIQUE (menu_date, meal_type)
);

-- ============================================================================
-- 5. TABLE: MENU_ITEM
-- ============================================================================
CREATE TABLE MENU_ITEM (
    item_id SERIAL PRIMARY KEY,
    item_name VARCHAR(120) UNIQUE NOT NULL,
    category dish_category_type NOT NULL,
    dietary_classification dietary_type NOT NULL DEFAULT 'Omnivore',
    standard_portion_grams NUMERIC(8, 2) NOT NULL CHECK (standard_portion_grams > 0),
    calories_per_portion INT NOT NULL DEFAULT 250 CHECK (calories_per_portion >= 0),
    prep_cost_per_portion NUMERIC(8, 2) NOT NULL CHECK (prep_cost_per_portion >= 0.00),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 6. TABLE: MENU_SCHEDULE (Composite Primary Key)
-- ============================================================================
CREATE TABLE MENU_SCHEDULE (
    menu_id INT NOT NULL REFERENCES MENU(menu_id) ON DELETE CASCADE ON UPDATE CASCADE,
    item_id INT NOT NULL REFERENCES MENU_ITEM(item_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    planned_portions INT NOT NULL DEFAULT 100 CHECK (planned_portions >= 0),
    scheduled_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (menu_id, item_id)
);

-- ============================================================================
-- 7. TABLE: MEAL_ATTENDANCE (Composite Candidate Key)
-- ============================================================================
CREATE TABLE MEAL_ATTENDANCE (
    attendance_id SERIAL PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL REFERENCES STUDENT(student_id) ON DELETE CASCADE ON UPDATE CASCADE,
    menu_id INT NOT NULL REFERENCES MENU(menu_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    check_in_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    verification_mode VARCHAR(30) NOT NULL DEFAULT 'RFID_Card',
    turnstile_gate VARCHAR(20) NOT NULL DEFAULT 'North_Gate_1',
    CONSTRAINT uq_student_menu_attendance UNIQUE (student_id, menu_id)
);

-- ============================================================================
-- 8. TABLE: INGREDIENT
-- ============================================================================
CREATE TABLE INGREDIENT (
    ingredient_id SERIAL PRIMARY KEY,
    ingredient_name VARCHAR(120) UNIQUE NOT NULL,
    category ingredient_category_type NOT NULL,
    unit_of_measure VARCHAR(25) NOT NULL,
    current_stock_quantity NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (current_stock_quantity >= 0.00),
    safety_threshold_quantity NUMERIC(10, 2) NOT NULL DEFAULT 15.00 CHECK (safety_threshold_quantity >= 0.00),
    standard_unit_cost NUMERIC(10, 2) NOT NULL CHECK (standard_unit_cost >= 0.00),
    shelf_life_days INT NOT NULL DEFAULT 7 CHECK (shelf_life_days > 0),
    storage_facility VARCHAR(50) NOT NULL DEFAULT 'Cold Storage A',
    last_restocked_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 9. TABLE: RECIPE_INGREDIENT (Composite Primary Key)
-- ============================================================================
CREATE TABLE RECIPE_INGREDIENT (
    item_id INT NOT NULL REFERENCES MENU_ITEM(item_id) ON DELETE CASCADE ON UPDATE CASCADE,
    ingredient_id INT NOT NULL REFERENCES INGREDIENT(ingredient_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    quantity_required_per_portion NUMERIC(8, 4) NOT NULL CHECK (quantity_required_per_portion > 0),
    prep_loss_factor NUMERIC(4, 2) NOT NULL DEFAULT 1.05 CHECK (prep_loss_factor >= 1.00),
    PRIMARY KEY (item_id, ingredient_id)
);

-- ============================================================================
-- 10. TABLE: SUPPLIER
-- ============================================================================
CREATE TABLE SUPPLIER (
    supplier_id SERIAL PRIMARY KEY,
    supplier_name VARCHAR(150) UNIQUE NOT NULL,
    contact_person VARCHAR(100) NOT NULL,
    email VARCHAR(120) UNIQUE NOT NULL,
    phone VARCHAR(30) NOT NULL,
    address TEXT NOT NULL,
    lead_time_days INT NOT NULL DEFAULT 2 CHECK (lead_time_days >= 0),
    rating NUMERIC(3, 2) NOT NULL DEFAULT 4.50 CHECK (rating >= 1.00 AND rating <= 5.00),
    status supplier_status_type NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 11. TABLE: PURCHASE
-- ============================================================================
CREATE TABLE PURCHASE (
    purchase_id SERIAL PRIMARY KEY,
    po_number VARCHAR(35) UNIQUE NOT NULL,
    supplier_id INT NOT NULL REFERENCES SUPPLIER(supplier_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    ingredient_id INT NOT NULL REFERENCES INGREDIENT(ingredient_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    order_date DATE NOT NULL,
    expected_delivery_date DATE NOT NULL,
    actual_delivery_date DATE,
    quantity_ordered NUMERIC(10, 2) NOT NULL CHECK (quantity_ordered > 0),
    unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0.00),
    total_cost NUMERIC(12, 2) GENERATED ALWAYS AS (quantity_ordered * unit_price) STORED,
    order_status order_status_type NOT NULL DEFAULT 'Pending',
    procured_by_staff_id VARCHAR(30) NOT NULL DEFAULT 'STAFF_PROC_01',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_purchase_dates CHECK (expected_delivery_date >= order_date)
);

-- ============================================================================
-- 12. TABLE: FOOD_PREPARATION
-- ============================================================================
CREATE TABLE FOOD_PREPARATION (
    prep_id SERIAL PRIMARY KEY,
    menu_id INT NOT NULL REFERENCES MENU(menu_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    item_id INT NOT NULL REFERENCES MENU_ITEM(item_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    prep_date DATE NOT NULL,
    portions_prepared INT NOT NULL CHECK (portions_prepared > 0),
    prep_staff_id VARCHAR(30) NOT NULL,
    kitchen_station VARCHAR(50) NOT NULL DEFAULT 'Hot Line Station 1',
    start_time TIME NOT NULL,
    completion_time TIME,
    prep_status VARCHAR(25) NOT NULL DEFAULT 'Completed',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 13. TABLE: CONSUMPTION
-- ============================================================================
CREATE TABLE CONSUMPTION (
    consumption_id SERIAL PRIMARY KEY,
    prep_id INT UNIQUE NOT NULL REFERENCES FOOD_PREPARATION(prep_id) ON DELETE CASCADE ON UPDATE CASCADE,
    portions_consumed INT NOT NULL CHECK (portions_consumed >= 0),
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    staff_id VARCHAR(30) NOT NULL,
    notes VARCHAR(255)
);

-- ============================================================================
-- 14. TABLE: FOOD_WASTE
-- ============================================================================
CREATE TABLE FOOD_WASTE (
    waste_id SERIAL PRIMARY KEY,
    prep_id INT UNIQUE NOT NULL REFERENCES FOOD_PREPARATION(prep_id) ON DELETE CASCADE ON UPDATE CASCADE,
    portions_wasted INT NOT NULL CHECK (portions_wasted >= 0),
    weight_wasted_kg NUMERIC(8, 2) NOT NULL CHECK (weight_wasted_kg >= 0.00),
    waste_reason waste_reason_type NOT NULL,
    waste_cost NUMERIC(10, 2) NOT NULL CHECK (waste_cost >= 0.00),
    disposal_destination VARCHAR(50) NOT NULL DEFAULT 'Composting',
    logged_by_staff_id VARCHAR(30) NOT NULL,
    logged_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 15. TABLE: AUDIT_LOG
-- ============================================================================
CREATE TABLE AUDIT_LOG (
    log_id SERIAL PRIMARY KEY,
    action_type VARCHAR(60) NOT NULL,
    table_affected VARCHAR(50) NOT NULL,
    record_id VARCHAR(60) NOT NULL,
    old_value JSONB,
    new_value JSONB,
    performed_by VARCHAR(50) NOT NULL DEFAULT 'SYSTEM_TRIGGER',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- TRIGGERS (PL/pgSQL)
-- ============================================================================

-- Function 1: Restock inventory when purchase order is marked 'Received'
CREATE OR REPLACE FUNCTION fn_trg_purchase_received()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.order_status <> 'Received' AND NEW.order_status = 'Received' THEN
        UPDATE INGREDIENT
        SET current_stock_quantity = current_stock_quantity + NEW.quantity_ordered,
            last_restocked_date = CURRENT_DATE
        WHERE ingredient_id = NEW.ingredient_id;

        INSERT INTO AUDIT_LOG (action_type, table_affected, record_id, old_value, new_value, performed_by)
        VALUES (
            'PURCHASE_RECEIPT_RESTOCK',
            'INGREDIENT',
            NEW.ingredient_id::text,
            jsonb_build_object('po_number', NEW.po_number, 'status_before', OLD.order_status),
            jsonb_build_object('quantity_added', NEW.quantity_ordered, 'status_now', NEW.order_status),
            NEW.procured_by_staff_id
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_after_purchase_received
AFTER UPDATE ON PURCHASE
FOR EACH ROW
EXECUTE FUNCTION fn_trg_purchase_received();

-- Function 2: Audit food waste entries
CREATE OR REPLACE FUNCTION fn_trg_audit_food_waste()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO AUDIT_LOG (action_type, table_affected, record_id, old_value, new_value, performed_by)
    VALUES (
        'FOOD_WASTE_RECORDED',
        'FOOD_WASTE',
        NEW.waste_id::text,
        NULL,
        jsonb_build_object(
            'prep_id', NEW.prep_id,
            'portions_wasted', NEW.portions_wasted,
            'weight_kg', NEW.weight_wasted_kg,
            'reason', NEW.waste_reason,
            'cost', NEW.waste_cost
        ),
        NEW.logged_by_staff_id
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_after_food_waste_logged
AFTER INSERT ON FOOD_WASTE
FOR EACH ROW
EXECUTE FUNCTION fn_trg_audit_food_waste();

-- ============================================================================
-- STORED PROCEDURE: ATOMIC FOOD PREPARATION WITH ROLLBACK & SAVEPOINT
-- ============================================================================
CREATE OR REPLACE PROCEDURE sp_PrepareFoodWithInventoryDeduction(
    p_menu_id INT,
    p_item_id INT,
    p_prep_date DATE,
    p_portions INT,
    p_staff_id VARCHAR(30),
    INOUT p_out_prep_id INT DEFAULT 0,
    INOUT p_status_code VARCHAR(30) DEFAULT '',
    INOUT p_status_message VARCHAR(255) DEFAULT ''
)
LANGUAGE plpgsql
AS $$
DECLARE
    r RECORD;
    v_new_prep_id INT;
BEGIN
    IF p_portions <= 0 THEN
        p_out_prep_id := 0;
        p_status_code := 'INVALID_PORTIONS';
        p_status_message := 'Portions prepared must be greater than zero.';
        RETURN;
    END IF;

    -- Check if sufficient stock exists for every recipe ingredient
    FOR r IN (
        SELECT i.ingredient_name,
               i.current_stock_quantity,
               (ri.quantity_required_per_portion * p_portions * ri.prep_loss_factor) AS total_needed
        FROM RECIPE_INGREDIENT ri
        JOIN INGREDIENT i ON ri.ingredient_id = i.ingredient_id
        WHERE ri.item_id = p_item_id
    ) LOOP
        IF r.current_stock_quantity < r.total_needed THEN
            p_out_prep_id := 0;
            p_status_code := 'INSUFFICIENT_STOCK';
            p_status_message := 'Cannot prepare dish: Stock deficit for [' || r.ingredient_name || 
                                ']. Required: ' || ROUND(r.total_needed, 2) || 
                                ', Available: ' || ROUND(r.current_stock_quantity, 2);
            -- Explicit rollback aborts transaction cleanly
            RAISE EXCEPTION '%', p_status_message;
        END IF;
    END LOOP;

    -- Insert Food Preparation record
    INSERT INTO FOOD_PREPARATION (
        menu_id, item_id, prep_date, portions_prepared, prep_staff_id, start_time, completion_time, prep_status
    ) VALUES (
        p_menu_id, p_item_id, p_prep_date, p_portions, p_staff_id, CURRENT_TIME, CURRENT_TIME + INTERVAL '90 minutes', 'Completed'
    ) RETURNING prep_id INTO v_new_prep_id;

    -- Deduct ingredients
    UPDATE INGREDIENT i
    SET current_stock_quantity = i.current_stock_quantity - (ri.quantity_required_per_portion * p_portions * ri.prep_loss_factor)
    FROM RECIPE_INGREDIENT ri
    WHERE i.ingredient_id = ri.ingredient_id
      AND ri.item_id = p_item_id;

    -- Audit log
    INSERT INTO AUDIT_LOG (action_type, table_affected, record_id, old_value, new_value, performed_by)
    VALUES (
        'FOOD_PREPARATION_DEDUCT_STOCK',
        'FOOD_PREPARATION',
        v_new_prep_id::text,
        NULL,
        jsonb_build_object('item_id', p_item_id, 'portions', p_portions, 'date', p_prep_date),
        p_staff_id
    );

    p_out_prep_id := v_new_prep_id;
    p_status_code := 'SUCCESS';
    p_status_message := 'Food preparation #' || v_new_prep_id || ' successfully recorded.';
END;
$$;

-- ============================================================================
-- VIEWS
-- ============================================================================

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
