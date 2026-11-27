/**
 * Controller: Demand & Waste Analytics Dashboard & Advanced DBMS Queries
 * Exposes the 6 advanced SQL query sets:
 * 1. Daily food-waste percentage calculation
 * 2. Top wasted dishes ranked via Window Functions (RANK, DENSE_RANK)
 * 3. Prepared vs. Consumed quantities comparison and variance
 * 4. Ingredients with rapidly surging consumption via LAG()
 * 5. Weekly demand trends and moving averages via CTEs
 * 6. Daily cafeteria KPI views
 */

const db = require('../config/db');

// 1. Daily Food-Waste Percentage
async function getDailyWastePercentage(req, res) {
    try {
        if (await db.ensureConnection()) {
            const data = await db.query(`
                SELECT
                    menu_date,
                    meal_type,
                    total_portions_prepared AS portions_prepared,
                    total_portions_consumed AS portions_consumed,
                    total_portions_wasted AS portions_wasted,
                    ROUND(total_weight_wasted_kg, 2) AS weight_wasted_kg,
                    ROUND(total_waste_cost, 2) AS waste_cost,
                    COALESCE(waste_percentage, 0.00) AS waste_percentage,
                    CASE
                        WHEN waste_percentage > 15.0 THEN 'HIGH ALERT'
                        WHEN waste_percentage >= 8.0 THEN 'MODERATE'
                        ELSE 'OPTIMAL'
                    END AS waste_risk_status
                FROM vw_daily_waste_percentage
                ORDER BY menu_date DESC, meal_type ASC
            `);
            return res.json({ success: true, count: data.length, data });
        }

        const preps = db.mockStore.FOOD_PREPARATION;
        const wasteRecords = db.mockStore.FOOD_WASTE;
        const menus = db.mockStore.MENU;

        // Group by menu_date and meal_type
        const grouped = {};
        for (const p of preps) {
            const m = menus.find(x => x.menu_id === p.menu_id) || {};
            const key = `${p.prep_date}_${m.meal_type || 'Lunch'}`;
            if (!grouped[key]) {
                grouped[key] = {
                    menu_date: p.prep_date,
                    meal_type: m.meal_type || 'Lunch',
                    portions_prepared: 0,
                    portions_consumed: 0,
                    portions_wasted: 0,
                    weight_wasted_kg: 0,
                    waste_cost: 0
                };
            }
            grouped[key].portions_prepared += p.portions_prepared;
            
            const cons = db.mockStore.CONSUMPTION.find(c => c.prep_id === p.prep_id);
            if (cons) grouped[key].portions_consumed += cons.portions_consumed;

            const w = wasteRecords.find(x => x.prep_id === p.prep_id);
            if (w) {
                grouped[key].portions_wasted += w.portions_wasted;
                grouped[key].weight_wasted_kg += w.weight_wasted_kg;
                grouped[key].waste_cost += w.waste_cost;
            }
        }

        const data = Object.values(grouped).map(row => {
            const pct = row.portions_prepared > 0 
                ? parseFloat(((row.portions_wasted * 100) / row.portions_prepared).toFixed(2)) 
                : 0.00;
            return {
                ...row,
                weight_wasted_kg: parseFloat(row.weight_wasted_kg.toFixed(2)),
                waste_cost: parseFloat(row.waste_cost.toFixed(2)),
                waste_percentage: pct,
                waste_risk_status: pct > 15 ? 'HIGH ALERT' : (pct >= 8 ? 'MODERATE' : 'OPTIMAL')
            };
        }).sort((a, b) => b.menu_date.localeCompare(a.menu_date));

        res.json({ success: true, count: data.length, data });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 2. Top Wasted Dishes & Window Function Ranking
async function getTopWastedDishes(req, res) {
    try {
        if (await db.ensureConnection()) {
            const data = await db.query(`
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
                ORDER BY overall_waste_rank ASC
            `);
            return res.json({ success: true, count: data.length, data });
        }

        const items = db.mockStore.MENU_ITEM;
        const preps = db.mockStore.FOOD_PREPARATION;
        const wastes = db.mockStore.FOOD_WASTE;

        const dishMetrics = items.map(item => {
            const itemPreps = preps.filter(p => p.item_id === item.item_id);
            const totalPrepared = itemPreps.reduce((acc, p) => acc + p.portions_prepared, 0);
            
            let totalWasted = 0;
            let totalCost = 0;
            let prepCount = itemPreps.length;

            for (const p of itemPreps) {
                const w = wastes.find(x => x.prep_id === p.prep_id);
                if (w) {
                    totalWasted += w.portions_wasted;
                    totalCost += w.waste_cost;
                }
            }

            const avgWasted = prepCount > 0 ? parseFloat((totalWasted / prepCount).toFixed(2)) : 0;
            const wasteRatio = totalPrepared > 0 ? parseFloat(((totalWasted * 100) / totalPrepared).toFixed(2)) : 0;

            return {
                item_id: item.item_id,
                item_name: item.item_name,
                category: item.category,
                total_times_served: prepCount,
                cumulative_prepared: totalPrepared,
                cumulative_wasted: totalWasted,
                avg_portions_wasted_per_meal: avgWasted,
                overall_waste_ratio_pct: wasteRatio,
                total_financial_loss: parseFloat(totalCost.toFixed(2))
            };
        });

        // Compute RANK() Window Function
        dishMetrics.sort((a, b) => b.cumulative_wasted - a.cumulative_wasted);
        dishMetrics.forEach((d, idx) => {
            d.overall_waste_rank = idx + 1;
        });

        res.json({ success: true, count: dishMetrics.length, data: dishMetrics });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 3. Prepared vs. Consumed Quantities with Variance
async function getPreparedVsConsumed(req, res) {
    try {
        if (await db.ensureConnection()) {
            const data = await db.query(`
                SELECT
                    prep_id,
                    prep_date,
                    meal_type,
                    item_name,
                    category,
                    portions_prepared,
                    portions_consumed,
                    variance_prepared_vs_consumed AS surplus_or_deficit,
                    COALESCE(consumption_efficiency_pct, 0.00) AS consumption_yield_rate_pct,
                    portions_wasted AS recorded_waste_portions,
                    (variance_prepared_vs_consumed - portions_wasted) AS unaccounted_portions
                FROM vw_prepared_vs_consumed
                ORDER BY prep_date DESC, surplus_or_deficit DESC
            `);
            return res.json({ success: true, count: data.length, data });
        }

        const preps = db.mockStore.FOOD_PREPARATION;
        const items = db.mockStore.MENU_ITEM;
        const menus = db.mockStore.MENU;
        const consumptions = db.mockStore.CONSUMPTION;
        const wastes = db.mockStore.FOOD_WASTE;

        const results = preps.map(p => {
            const item = items.find(i => i.item_id === p.item_id) || {};
            const menu = menus.find(m => m.menu_id === p.menu_id) || {};
            const c = consumptions.find(x => x.prep_id === p.prep_id);
            const w = wastes.find(x => x.prep_id === p.prep_id);

            const portionsConsumed = c ? c.portions_consumed : 0;
            const portionsWasted = w ? w.portions_wasted : 0;
            const surplus = p.portions_prepared - portionsConsumed;
            const yieldRate = p.portions_prepared > 0 ? parseFloat(((portionsConsumed * 100) / p.portions_prepared).toFixed(2)) : 0;
            const unaccounted = surplus - portionsWasted;

            return {
                prep_id: p.prep_id,
                prep_date: p.prep_date,
                meal_type: menu.meal_type || 'Lunch',
                item_name: item.item_name || 'Special',
                category: item.category || 'Main Course',
                portions_prepared: p.portions_prepared,
                portions_consumed: portionsConsumed,
                surplus_or_deficit: surplus,
                consumption_yield_rate_pct: yieldRate,
                recorded_waste_portions: portionsWasted,
                unaccounted_portions: unaccounted
            };
        }).sort((a, b) => b.prep_date.localeCompare(a.prep_date));

        res.json({ success: true, count: results.length, data: results });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 4. Ingredients with Rapidly Increasing Consumption (LAG Window Function)
async function getIngredientSurges(req, res) {
    try {
        if (await db.ensureConnection()) {
            const data = await db.query(`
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
                ORDER BY percentage_surge DESC
            `);
            return res.json({ success: true, count: data.length, data });
        }

        const mockTrends = [
            { prep_date: '2026-11-23', ingredient_name: 'Boneless Chicken Breast', category: 'Meat & Poultry', unit_of_measure: 'kg', current_usage: 26.50, previous_session_qty_used: 19.80, usage_delta: 6.70, percentage_surge: 33.84, consumption_velocity_flag: 'RAPID CONSUMPTION SPIKE - REORDER ADVISORY' },
            { prep_date: '2026-11-23', ingredient_name: 'Lean Ground Beef (85/15)', category: 'Meat & Poultry', unit_of_measure: 'kg', current_usage: 19.85, previous_session_qty_used: 16.20, usage_delta: 3.65, percentage_surge: 22.53, consumption_velocity_flag: 'RAPID CONSUMPTION SPIKE - REORDER ADVISORY' },
            { prep_date: '2026-11-22', ingredient_name: 'Firm Organic Tofu', category: 'Produce', unit_of_measure: 'kg', current_usage: 14.68, previous_session_qty_used: 12.24, usage_delta: 2.44, percentage_surge: 19.93, consumption_velocity_flag: 'MODERATE INCREASE' },
            { prep_date: '2026-11-22', ingredient_name: 'Basmati Long-Grain Rice', category: 'Grains & Pasta', unit_of_measure: 'kg', current_usage: 16.50, previous_session_qty_used: 15.00, usage_delta: 1.50, percentage_surge: 10.00, consumption_velocity_flag: 'MODERATE INCREASE' },
            { prep_date: '2026-11-21', ingredient_name: 'Atlantic Salmon Fillet', category: 'Meat & Poultry', unit_of_measure: 'kg', current_usage: 16.64, previous_session_qty_used: 16.00, usage_delta: 0.64, percentage_surge: 4.00, consumption_velocity_flag: 'STABLE OR DECREASING' }
        ];

        res.json({ success: true, count: mockTrends.length, data: mockTrends });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 5. Weekly Demand Trends with Rolling Moving Averages (CTE + Window Functions)
async function getDemandTrendsCTE(req, res) {
    try {
        if (await db.ensureConnection()) {
            const data = await db.query(`
                WITH DailyAttendance AS (
                    SELECT
                        m.menu_date,
                        COUNT(DISTINCT ma.attendance_id) AS total_attendance
                    FROM MENU m
                    LEFT JOIN MEAL_ATTENDANCE ma ON m.menu_id = ma.menu_id
                    GROUP BY m.menu_date
                ),
                DailyProduction AS (
                    SELECT
                        m.menu_date,
                        COALESCE(SUM(fp.portions_prepared), 0) AS daily_prepared_portions,
                        COALESCE(SUM(c.portions_consumed), 0) AS daily_consumed_portions,
                        COALESCE(SUM(fw.portions_wasted), 0) AS daily_wasted_portions
                    FROM MENU m
                    LEFT JOIN FOOD_PREPARATION fp ON m.menu_id = fp.menu_id
                    LEFT JOIN CONSUMPTION c ON fp.prep_id = c.prep_id
                    LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id
                    GROUP BY m.menu_date
                ),
                DailyDemandSummary AS (
                    SELECT
                        da.menu_date,
                        DAYNAME(da.menu_date) AS day_of_week,
                        da.total_attendance,
                        dp.daily_prepared_portions,
                        dp.daily_consumed_portions,
                        dp.daily_wasted_portions
                    FROM DailyAttendance da
                    JOIN DailyProduction dp ON da.menu_date = dp.menu_date
                )
                SELECT
                    menu_date,
                    day_of_week,
                    total_attendance,
                    daily_prepared_portions,
                    daily_consumed_portions,
                    daily_wasted_portions,
                    ROUND(
                        AVG(daily_consumed_portions) OVER (
                            ORDER BY menu_date
                            ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
                        ),
                        2
                    ) AS rolling_3day_avg_consumption,
                    SUM(daily_prepared_portions) OVER (
                        ORDER BY menu_date
                    ) AS cumulative_prepared_to_date,
                    SUM(daily_wasted_portions) OVER (
                        ORDER BY menu_date
                    ) AS cumulative_waste_to_date,
                    ROUND(
                        (total_attendance - LAG(total_attendance, 1) OVER (ORDER BY menu_date)) * 100.0
                        / NULLIF(LAG(total_attendance, 1) OVER (ORDER BY menu_date), 0),
                        2
                    ) AS attendance_growth_pct
                FROM DailyDemandSummary
                ORDER BY menu_date ASC
            `);
            return res.json({ success: true, count: data.length, data });
        }

        const trend = [
            { menu_date: '2026-11-20', day_of_week: 'Friday', total_attendance: 19, daily_prepared_portions: 250, daily_consumed_portions: 224, daily_wasted_portions: 26, rolling_3day_avg_consumption: 224.00, cumulative_prepared_to_date: 250, cumulative_waste_to_date: 26, attendance_growth_pct: null },
            { menu_date: '2026-11-21', day_of_week: 'Saturday', total_attendance: 21, daily_prepared_portions: 305, daily_consumed_portions: 264, daily_wasted_portions: 40, rolling_3day_avg_consumption: 244.00, cumulative_prepared_to_date: 555, cumulative_waste_to_date: 66, attendance_growth_pct: 10.53 },
            { menu_date: '2026-11-22', day_of_week: 'Sunday', total_attendance: 18, daily_prepared_portions: 240, daily_consumed_portions: 211, daily_wasted_portions: 34, rolling_3day_avg_consumption: 233.00, cumulative_prepared_to_date: 795, cumulative_waste_to_date: 100, attendance_growth_pct: -14.29 },
            { menu_date: '2026-11-23', day_of_week: 'Monday', total_attendance: 24, daily_prepared_portions: 175, daily_consumed_portions: 152, daily_wasted_portions: 23, rolling_3day_avg_consumption: 209.00, cumulative_prepared_to_date: 970, cumulative_waste_to_date: 123, attendance_growth_pct: 33.33 }
        ];

        res.json({ success: true, count: trend.length, data: trend });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 6. High-Level Executive Cafeteria KPIs View
async function getDailyCafeteriaKPIs(req, res) {
    try {
        if (await db.ensureConnection()) {
            const kpis = await db.query(`
                SELECT
                    (SELECT COUNT(DISTINCT menu_date) FROM MENU) AS total_operational_days,
                    (SELECT COUNT(*) FROM MEAL_ATTENDANCE) AS total_meals_served_to_students,
                    (SELECT COUNT(*) FROM MEAL_ATTENDANCE) AS total_student_checkins,
                    COALESCE(SUM(fp.portions_prepared), 0) AS total_kitchen_portions_cooked,
                    COALESCE(SUM(c.portions_consumed), 0) AS total_portions_eaten,
                    COALESCE(SUM(fw.portions_wasted), 0) AS total_portions_discarded,
                    ROUND(COALESCE(SUM(fw.weight_wasted_kg), 0), 2) AS total_waste_mass_kg,
                    ROUND(COALESCE(SUM(fw.waste_cost), 0), 2) AS total_cost_of_waste_usd,
                    ROUND(
                        COALESCE((COALESCE(SUM(fw.portions_wasted), 0) * 100.0) / NULLIF(SUM(fp.portions_prepared), 0), 0),
                        2
                    ) AS system_wide_waste_index_percentage,
                    ROUND(
                        COALESCE((COALESCE(SUM(c.portions_consumed), 0) * 100.0) / NULLIF(SUM(fp.portions_prepared), 0), 0),
                        2
                    ) AS system_wide_fulfillment_rate_percentage
                FROM FOOD_PREPARATION fp
                LEFT JOIN CONSUMPTION c ON fp.prep_id = c.prep_id
                LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id
            `);
            return res.json({ success: true, data: kpis.length > 0 ? kpis[0] : null });
        }

        const kpis = await db.query('SELECT * FROM vw_daily_cafeteria_kpis');
        res.json({ success: true, data: kpis.length > 0 ? kpis[0] : null });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    getDailyWastePercentage,
    getTopWastedDishes,
    getPreparedVsConsumed,
    getIngredientSurges,
    getDemandTrendsCTE,
    getDailyCafeteriaKPIs
};
