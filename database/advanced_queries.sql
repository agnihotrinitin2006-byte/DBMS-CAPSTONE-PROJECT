-- ============================================================================
-- UNIVERSITY CAFETERIA FOOD DEMAND & WASTE MANAGEMENT SYSTEM
-- Advanced SQL Queries, CTEs, Window Functions & Analytics
-- ============================================================================

USE cafeteria_management_db;

-- ============================================================================
-- QUERY 1: Calculate Daily Food-Waste Percentage
-- Formula: (Total Portions Wasted / Total Portions Prepared) * 100
-- Also computes financial cost of waste per day and per meal service.
-- ============================================================================
SELECT 
    m.menu_date,
    m.meal_type,
    SUM(fp.portions_prepared) AS total_prepared,
    COALESCE(SUM(c.portions_consumed), 0) AS total_consumed,
    COALESCE(SUM(fw.portions_wasted), 0) AS total_wasted,
    ROUND(COALESCE(SUM(fw.weight_wasted_kg), 0), 2) AS total_weight_kg_wasted,
    ROUND(COALESCE(SUM(fw.waste_cost), 0), 2) AS total_waste_financial_loss,
    ROUND(
        (COALESCE(SUM(fw.portions_wasted), 0) * 100.0) / NULLIF(SUM(fp.portions_prepared), 0),
        2
    ) AS waste_percentage,
    CASE 
        WHEN (COALESCE(SUM(fw.portions_wasted), 0) * 100.0) / NULLIF(SUM(fp.portions_prepared), 0) > 15.0 THEN 'HIGH ALERT'
        WHEN (COALESCE(SUM(fw.portions_wasted), 0) * 100.0) / NULLIF(SUM(fp.portions_prepared), 0) BETWEEN 8.0 AND 15.0 THEN 'MODERATE'
        ELSE 'OPTIMAL'
    END AS waste_risk_status
FROM MENU m
JOIN FOOD_PREPARATION fp ON m.menu_id = fp.menu_id
LEFT JOIN CONSUMPTION c ON fp.prep_id = c.prep_id
LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id
GROUP BY m.menu_date, m.meal_type
ORDER BY m.menu_date DESC, m.meal_type;


-- ============================================================================
-- QUERY 2: Find Dishes with the Highest Average Waste & Rank Menu Items
-- Uses Window Functions: RANK() and DENSE_RANK() partitioned by Category
-- Identifies top culprits of food over-preparation and financial loss.
-- ============================================================================
WITH DishWasteMetrics AS (
    SELECT 
        mi.item_id,
        mi.item_name,
        mi.category,
        COUNT(fp.prep_id) AS total_times_served,
        SUM(fp.portions_prepared) AS cumulative_prepared,
        COALESCE(SUM(c.portions_consumed), 0) AS cumulative_consumed,
        COALESCE(SUM(fw.portions_wasted), 0) AS cumulative_wasted,
        ROUND(AVG(COALESCE(fw.portions_wasted, 0)), 2) AS avg_portions_wasted_per_meal,
        ROUND(COALESCE(SUM(fw.waste_cost), 0), 2) AS total_financial_loss,
        ROUND(
            (COALESCE(SUM(fw.portions_wasted), 0) * 100.0) / NULLIF(SUM(fp.portions_prepared), 0),
            2
        ) AS overall_waste_ratio_pct
    FROM MENU_ITEM mi
    JOIN FOOD_PREPARATION fp ON mi.item_id = fp.item_id
    LEFT JOIN CONSUMPTION c ON fp.prep_id = c.prep_id
    LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id
    GROUP BY mi.item_id, mi.item_name, mi.category
)
SELECT 
    item_id,
    item_name,
    category,
    total_times_served,
    cumulative_prepared,
    cumulative_consumed,
    cumulative_wasted,
    avg_portions_wasted_per_meal,
    overall_waste_ratio_pct,
    total_financial_loss,
    RANK() OVER (ORDER BY cumulative_wasted DESC) AS overall_waste_rank,
    DENSE_RANK() OVER (PARTITION BY category ORDER BY overall_waste_ratio_pct DESC) AS category_waste_rank
FROM DishWasteMetrics
ORDER BY overall_waste_rank ASC;


-- ============================================================================
-- QUERY 3: Compare Prepared vs. Consumed Quantities with Variance & Yield
-- Evaluates kitchen kitchen forecasting accuracy vs actual student uptake.
-- ============================================================================
SELECT 
    fp.prep_date,
    m.meal_type,
    mi.item_name,
    mi.category,
    fp.portions_prepared,
    COALESCE(c.portions_consumed, 0) AS portions_consumed,
    (fp.portions_prepared - COALESCE(c.portions_consumed, 0)) AS surplus_or_deficit,
    ROUND(
        (COALESCE(c.portions_consumed, 0) * 100.0) / NULLIF(fp.portions_prepared, 0),
        2
    ) AS consumption_yield_rate_pct,
    COALESCE(fw.portions_wasted, 0) AS recorded_waste_portions,
    -- Discrepancy between unconsumed portions and officially logged waste
    ((fp.portions_prepared - COALESCE(c.portions_consumed, 0)) - COALESCE(fw.portions_wasted, 0)) AS unaccounted_portions
FROM FOOD_PREPARATION fp
JOIN MENU m ON fp.menu_id = m.menu_id
JOIN MENU_ITEM mi ON fp.item_id = mi.item_id
LEFT JOIN CONSUMPTION c ON fp.prep_id = c.prep_id
LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id
ORDER BY fp.prep_date DESC, surplus_or_deficit DESC;


-- ============================================================================
-- QUERY 4: Identify Ingredients with Rapidly Increasing Consumption
-- Uses LAG() Window Function to track week-over-week or day-over-day surges
-- Helps procurement prevent stockouts of high-velocity raw materials.
-- ============================================================================
WITH DailyIngredientUsage AS (
    SELECT 
        fp.prep_date,
        i.ingredient_id,
        i.ingredient_name,
        i.category,
        i.unit_of_measure,
        ROUND(SUM(ri.quantity_required_per_portion * fp.portions_prepared * ri.prep_loss_factor), 2) AS total_qty_used
    FROM FOOD_PREPARATION fp
    JOIN RECIPE_INGREDIENT ri ON fp.item_id = ri.item_id
    JOIN INGREDIENT i ON ri.ingredient_id = i.ingredient_id
    GROUP BY fp.prep_date, i.ingredient_id, i.ingredient_name, i.category, i.unit_of_measure
),
IngredientTrendsWithLag AS (
    SELECT 
        prep_date,
        ingredient_id,
        ingredient_name,
        category,
        unit_of_measure,
        total_qty_used,
        LAG(total_qty_used, 1) OVER (
            PARTITION BY ingredient_id 
            ORDER BY prep_date ASC
        ) AS previous_session_qty_used
    FROM DailyIngredientUsage
)
SELECT 
    prep_date,
    ingredient_name,
    category,
    unit_of_measure,
    total_qty_used AS current_usage,
    previous_session_qty_used,
    ROUND((total_qty_used - previous_session_qty_used), 2) AS usage_delta,
    ROUND(
        ((total_qty_used - previous_session_qty_used) * 100.0) / NULLIF(previous_session_qty_used, 0),
        2
    ) AS percentage_surge,
    CASE 
        WHEN ((total_qty_used - previous_session_qty_used) * 100.0) / NULLIF(previous_session_qty_used, 0) >= 20.0 
             THEN 'RAPID CONSUMPTION SPIKE - REORDER ADVISORY'
        WHEN (total_qty_used - previous_session_qty_used) > 0 
             THEN 'MODERATE INCREASE'
        ELSE 'STABLE OR DECREASING'
    END AS consumption_velocity_flag
FROM IngredientTrendsWithLag
WHERE previous_session_qty_used IS NOT NULL
ORDER BY percentage_surge DESC;


-- ============================================================================
-- QUERY 5: Weekly Demand Trends & Moving Average Window Functions
-- Uses Common Table Expressions (CTEs), rolling 3-day average consumption,
-- and running totals across time.
-- ============================================================================
WITH DailyDemandSummary AS (
    SELECT 
        m.menu_date,
        DAYNAME(m.menu_date) AS day_of_week,
        COUNT(DISTINCT ma.attendance_id) AS total_attendance,
        SUM(fp.portions_prepared) AS daily_prepared_portions,
        COALESCE(SUM(c.portions_consumed), 0) AS daily_consumed_portions,
        COALESCE(SUM(fw.portions_wasted), 0) AS daily_wasted_portions
    FROM MENU m
    LEFT JOIN MEAL_ATTENDANCE ma ON m.menu_id = ma.menu_id
    LEFT JOIN FOOD_PREPARATION fp ON m.menu_id = fp.menu_id
    LEFT JOIN CONSUMPTION c ON fp.prep_id = c.prep_id
    LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id
    GROUP BY m.menu_date
)
SELECT 
    menu_date,
    day_of_week,
    total_attendance,
    daily_prepared_portions,
    daily_consumed_portions,
    daily_wasted_portions,
    -- 3-day Moving Average of Consumed Portions
    ROUND(
        AVG(daily_consumed_portions) OVER (
            ORDER BY menu_date 
            ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
        ),
        2
    ) AS rolling_3day_avg_consumption,
    -- Running Cumulative Prepared Portions
    SUM(daily_prepared_portions) OVER (
        ORDER BY menu_date
    ) AS cumulative_prepared_to_date,
    -- Running Cumulative Waste Portions
    SUM(daily_wasted_portions) OVER (
        ORDER BY menu_date
    ) AS cumulative_waste_to_date,
    -- Day-over-Day Attendance Growth Rate
    ROUND(
        (total_attendance - LAG(total_attendance, 1) OVER (ORDER BY menu_date)) * 100.0 
        / NULLIF(LAG(total_attendance, 1) OVER (ORDER BY menu_date), 0),
        2
    ) AS attendance_growth_pct
FROM DailyDemandSummary
ORDER BY menu_date ASC;


-- ============================================================================
-- QUERY 6: Executive Dashboard KPI Summary (Single Row or Period Aggregate)
-- Computes the overall university cafeteria efficiency index.
-- ============================================================================
SELECT 
    COUNT(DISTINCT m.menu_date) AS total_operational_days,
    COUNT(DISTINCT ma.attendance_id) AS total_meals_served_to_students,
    SUM(fp.portions_prepared) AS total_kitchen_portions_cooked,
    COALESCE(SUM(c.portions_consumed), 0) AS total_portions_eaten,
    COALESCE(SUM(fw.portions_wasted), 0) AS total_portions_discarded,
    ROUND(COALESCE(SUM(fw.weight_wasted_kg), 0), 2) AS total_waste_mass_kg,
    ROUND(COALESCE(SUM(fw.waste_cost), 0), 2) AS total_cost_of_waste_usd,
    ROUND(
        (COALESCE(SUM(fw.portions_wasted), 0) * 100.0) / NULLIF(SUM(fp.portions_prepared), 0),
        2
    ) AS system_wide_waste_index_percentage,
    ROUND(
        (COALESCE(SUM(c.portions_consumed), 0) * 100.0) / NULLIF(SUM(fp.portions_prepared), 0),
        2
    ) AS system_wide_fulfillment_rate_percentage
FROM MENU m
LEFT JOIN MEAL_ATTENDANCE ma ON m.menu_id = ma.menu_id
LEFT JOIN FOOD_PREPARATION fp ON m.menu_id = fp.menu_id
LEFT JOIN CONSUMPTION c ON fp.prep_id = c.prep_id
LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id;
