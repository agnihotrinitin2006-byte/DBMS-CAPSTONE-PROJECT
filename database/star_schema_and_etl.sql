-- ============================================================================
-- UNIVERSITY CAFETERIA FOOD DEMAND & WASTE MANAGEMENT SYSTEM
-- Analytics Star Schema (Dimensional Modeling)
-- Purpose: Optimized for OLAP, Data Warehousing, and Executive Reporting
-- ============================================================================

USE cafeteria_management_db;

-- Drop Star Schema tables if exist
DROP TABLE IF EXISTS FACT_MEAL_WASTE;
DROP TABLE IF EXISTS DIM_WASTE_REASON;
DROP TABLE IF EXISTS DIM_MEAL_TYPE;
DROP TABLE IF EXISTS DIM_DISH;
DROP TABLE IF EXISTS DIM_DATE;

-- ============================================================================
-- 1. DIMENSION TABLE: DIM_DATE
-- Supports slicing analytics by day, week, semester, weekday/weekend.
-- ============================================================================
CREATE TABLE DIM_DATE (
    date_key INT NOT NULL, -- Format: YYYYMMDD (e.g., 20261120)
    full_date DATE NOT NULL,
    day_name VARCHAR(15) NOT NULL,
    day_of_week INT NOT NULL, -- 1 = Sunday, 7 = Saturday
    day_of_month INT NOT NULL,
    month_name VARCHAR(15) NOT NULL,
    month_number INT NOT NULL,
    calendar_quarter VARCHAR(5) NOT NULL,
    calendar_year INT NOT NULL,
    is_weekend BOOLEAN NOT NULL DEFAULT FALSE,
    academic_semester VARCHAR(25) NOT NULL DEFAULT 'Fall 2026',
    CONSTRAINT pk_dim_date PRIMARY KEY (date_key),
    CONSTRAINT uq_dim_full_date UNIQUE (full_date)
) ENGINE=InnoDB;

-- ============================================================================
-- 2. DIMENSION TABLE: DIM_DISH
-- Captures culinary item attributes for categorizing waste by food type.
-- ============================================================================
CREATE TABLE DIM_DISH (
    dish_key INT AUTO_INCREMENT NOT NULL,
    source_item_id INT NOT NULL,
    dish_name VARCHAR(120) NOT NULL,
    category VARCHAR(50) NOT NULL,
    dietary_classification VARCHAR(30) NOT NULL,
    standard_portion_grams DECIMAL(8, 2) NOT NULL,
    calories_per_portion INT NOT NULL,
    prep_cost_per_portion DECIMAL(8, 2) NOT NULL,
    CONSTRAINT pk_dim_dish PRIMARY KEY (dish_key),
    CONSTRAINT uq_dim_dish_source UNIQUE (source_item_id)
) ENGINE=InnoDB;

-- ============================================================================
-- 3. DIMENSION TABLE: DIM_MEAL_TYPE
-- Differentiates operational shifts (Breakfast, Lunch, Dinner, Late Night).
-- ============================================================================
CREATE TABLE DIM_MEAL_TYPE (
    meal_type_key INT AUTO_INCREMENT NOT NULL,
    meal_type_name VARCHAR(30) NOT NULL,
    service_window VARCHAR(50) NOT NULL,
    is_peak_meal BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT pk_dim_meal_type PRIMARY KEY (meal_type_key),
    CONSTRAINT uq_dim_meal_type_name UNIQUE (meal_type_name)
) ENGINE=InnoDB;

-- ============================================================================
-- 4. DIMENSION TABLE: DIM_WASTE_REASON
-- Categorizes root causes of discarded food for root-cause mitigation.
-- ============================================================================
CREATE TABLE DIM_WASTE_REASON (
    reason_key INT AUTO_INCREMENT NOT NULL,
    reason_name VARCHAR(50) NOT NULL,
    preventability_class ENUM('Directly Preventable', 'Partially Preventable', 'Unavoidable') NOT NULL,
    CONSTRAINT pk_dim_waste_reason PRIMARY KEY (reason_key),
    CONSTRAINT uq_dim_reason_name UNIQUE (reason_name)
) ENGINE=InnoDB;

-- ============================================================================
-- 5. FACT TABLE: FACT_MEAL_WASTE
-- Grain: One record per prepared menu item per meal event.
-- Includes additive and non-additive measures for OLAP slicing.
-- ============================================================================
CREATE TABLE FACT_MEAL_WASTE (
    fact_id BIGINT AUTO_INCREMENT NOT NULL,
    date_key INT NOT NULL,
    dish_key INT NOT NULL,
    meal_type_key INT NOT NULL,
    reason_key INT NOT NULL,
    source_prep_id INT NOT NULL,
    -- Additive Measures
    portions_prepared INT NOT NULL,
    portions_consumed INT NOT NULL,
    portions_wasted INT NOT NULL,
    weight_wasted_kg DECIMAL(10, 2) NOT NULL,
    waste_cost_usd DECIMAL(12, 2) NOT NULL,
    prep_cost_usd DECIMAL(12, 2) NOT NULL,
    -- Derived Non-Additive Ratios
    waste_percentage DECIMAL(5, 2) NOT NULL,
    consumption_percentage DECIMAL(5, 2) NOT NULL,
    etl_inserted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT pk_fact_meal_waste PRIMARY KEY (fact_id),
    CONSTRAINT fk_fact_date FOREIGN KEY (date_key) REFERENCES DIM_DATE (date_key),
    CONSTRAINT fk_fact_dish FOREIGN KEY (dish_key) REFERENCES DIM_DISH (dish_key),
    CONSTRAINT fk_fact_meal_type FOREIGN KEY (meal_type_key) REFERENCES DIM_MEAL_TYPE (meal_type_key),
    CONSTRAINT fk_fact_waste_reason FOREIGN KEY (reason_key) REFERENCES DIM_WASTE_REASON (reason_key)
) ENGINE=InnoDB;

CREATE INDEX idx_fact_date_dish ON FACT_MEAL_WASTE (date_key, dish_key);
CREATE INDEX idx_fact_meal_reason ON FACT_MEAL_WASTE (meal_type_key, reason_key);

-- Seed Static Dimension Data
INSERT INTO DIM_MEAL_TYPE (meal_type_name, service_window, is_peak_meal) VALUES
('Breakfast', '07:00 AM - 10:00 AM', FALSE),
('Lunch', '11:30 AM - 02:30 PM', TRUE),
('Dinner', '05:00 PM - 08:30 PM', TRUE),
('Late_Night', '09:30 PM - 12:00 AM', FALSE);

INSERT INTO DIM_WASTE_REASON (reason_name, preventability_class) VALUES
('Over-Preparation', 'Directly Preventable'),
('Plate Waste', 'Partially Preventable'),
('Expired/Spoiled', 'Directly Preventable'),
('Temperature Abuse', 'Directly Preventable'),
('Quality Defect', 'Partially Preventable'),
('Unrecorded/Residual', 'Unavoidable');
