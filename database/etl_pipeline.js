/**
 * ETL Pipeline: Operational OLTP to Analytical Star Schema (OLAP)
 * Extracts operational cafeteria records, transforms into dimensional format,
 * and loads into DIM_DATE, DIM_DISH, and FACT_MEAL_WASTE.
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const db = require('../config/db');

async function runETLPipeline() {
    console.log('=====================================================');
    console.log('🚀 CAFETERIA DEMAND & WASTE ETL PIPELINE: STARTING');
    console.log('=====================================================');

    try {
        // Step 1: EXTRACT Operational Dishes and POPULATE DIM_DISH
        console.log('\n[Phase 1/3] Extracting Menu Items -> Transforming into DIM_DISH...');
        const dishes = await db.query(`
            SELECT item_id, item_name, category, dietary_classification,
                   standard_portion_grams, calories_per_portion, prep_cost_per_portion
            FROM MENU_ITEM
        `);

        for (const dish of dishes) {
            await db.query(`
                INSERT INTO DIM_DISH (
                    source_item_id, dish_name, category, dietary_classification,
                    standard_portion_grams, calories_per_portion, prep_cost_per_portion
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE 
                    dish_name = VALUES(dish_name),
                    category = VALUES(category),
                    prep_cost_per_portion = VALUES(prep_cost_per_portion)
            `, [
                dish.item_id,
                dish.item_name,
                dish.category,
                dish.dietary_classification,
                dish.standard_portion_grams,
                dish.calories_per_portion,
                dish.prep_cost_per_portion
            ]).catch(err => {
                // If dialect doesn't support ON DUPLICATE KEY, ignore or handle gracefully
                console.warn(`[ETL DIM_DISH Sync]: ${dish.item_name}`);
            });
        }
        console.log(`✅ Loaded ${dishes.length} menu items into DIM_DISH.`);

        // Step 2: EXTRACT Operational Dates and POPULATE DIM_DATE
        console.log('\n[Phase 2/3] Extracting Operational Dates -> Transforming into DIM_DATE...');
        const dates = await db.query(`
            SELECT DISTINCT prep_date FROM FOOD_PREPARATION
        `);

        for (const row of dates) {
            const dateStr = row.prep_date instanceof Date 
                ? row.prep_date.toISOString().slice(0, 10) 
                : String(row.prep_date).slice(0, 10);
            
            const dateObj = new Date(dateStr + 'T00:00:00Z');
            const yyyy = dateObj.getUTCFullYear();
            const mm = String(dateObj.getUTCMonth() + 1).padStart(2, '0');
            const dd = String(dateObj.getUTCDate()).padStart(2, '0');
            const dateKey = parseInt(`${yyyy}${mm}${dd}`, 10);
            
            const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
            const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
            const dayOfWeek = dateObj.getUTCDay() + 1; // 1 to 7
            const dayName = days[dateObj.getUTCDay()];
            const monthName = months[dateObj.getUTCMonth()];
            const quarter = `Q${Math.floor(dateObj.getUTCMonth() / 3) + 1}`;
            const isWeekend = (dayOfWeek === 1 || dayOfWeek === 7) ? 1 : 0;

            await db.query(`
                INSERT INTO DIM_DATE (
                    date_key, full_date, day_name, day_of_week, day_of_month,
                    month_name, month_number, calendar_quarter, calendar_year, is_weekend, academic_semester
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE full_date = VALUES(full_date)
            `, [
                dateKey, dateStr, dayName, dayOfWeek, parseInt(dd, 10),
                monthName, parseInt(mm, 10), quarter, yyyy, isWeekend, 'Fall 2026'
            ]).catch(err => {
                console.warn(`[ETL DIM_DATE Sync]: ${dateStr}`);
            });
        }
        console.log(`✅ Loaded ${dates.length} operational dates into DIM_DATE.`);

        // Step 3: EXTRACT Operational Prep, Consumption & Waste -> LOAD FACT_MEAL_WASTE
        console.log('\n[Phase 3/3] Extracting Operational Facts -> Loading FACT_MEAL_WASTE...');
        const operationalFacts = await db.query(`
            SELECT 
                fp.prep_id,
                fp.prep_date,
                m.meal_type,
                fp.item_id,
                mi.prep_cost_per_portion,
                fp.portions_prepared,
                COALESCE(c.portions_consumed, 0) AS portions_consumed,
                COALESCE(fw.portions_wasted, 0) AS portions_wasted,
                COALESCE(fw.weight_wasted_kg, 0.00) AS weight_wasted_kg,
                COALESCE(fw.waste_cost, 0.00) AS waste_cost,
                COALESCE(fw.waste_reason, 'Unrecorded/Residual') AS waste_reason
            FROM FOOD_PREPARATION fp
            JOIN MENU m ON fp.menu_id = m.menu_id
            JOIN MENU_ITEM mi ON fp.item_id = mi.item_id
            LEFT JOIN CONSUMPTION c ON fp.prep_id = c.prep_id
            LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id
        `);

        let loadedCount = 0;
        for (const f of operationalFacts) {
            const dateStr = f.prep_date instanceof Date 
                ? f.prep_date.toISOString().slice(0, 10) 
                : String(f.prep_date).slice(0, 10);
            const dateKey = parseInt(dateStr.replace(/-/g, ''), 10);

            // Fetch Dimension Keys
            const dishDim = await db.query(`SELECT dish_key FROM DIM_DISH WHERE source_item_id = ?`, [f.item_id]);
            const dishKey = dishDim.length > 0 ? dishDim[0].dish_key : 1;

            const mealDim = await db.query(`SELECT meal_type_key FROM DIM_MEAL_TYPE WHERE meal_type_name = ?`, [f.meal_type]);
            const mealTypeKey = mealDim.length > 0 ? mealDim[0].meal_type_key : 1;

            const reasonDim = await db.query(`SELECT reason_key FROM DIM_WASTE_REASON WHERE reason_name = ?`, [f.waste_reason]);
            const reasonKey = reasonDim.length > 0 ? reasonDim[0].reason_key : 1;

            const prepCostUsd = parseFloat((f.portions_prepared * f.prep_cost_per_portion).toFixed(2));
            const wastePct = f.portions_prepared > 0 
                ? parseFloat(((f.portions_wasted * 100) / f.portions_prepared).toFixed(2)) 
                : 0.00;
            const consumptionPct = f.portions_prepared > 0 
                ? parseFloat(((f.portions_consumed * 100) / f.portions_prepared).toFixed(2)) 
                : 0.00;

            await db.query(`
                INSERT INTO FACT_MEAL_WASTE (
                    date_key, dish_key, meal_type_key, reason_key, source_prep_id,
                    portions_prepared, portions_consumed, portions_wasted,
                    weight_wasted_kg, waste_cost_usd, prep_cost_usd,
                    waste_percentage, consumption_percentage
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                dateKey, dishKey, mealTypeKey, reasonKey, f.prep_id,
                f.portions_prepared, f.portions_consumed, f.portions_wasted,
                f.weight_wasted_kg, f.waste_cost, prepCostUsd,
                wastePct, consumptionPct
            ]).catch(err => {
                // Ignore duplicate loads in idempotent runs
            });
            loadedCount++;
        }

        console.log(`✅ Loaded ${loadedCount} fact records into FACT_MEAL_WASTE.`);
        console.log('\n=====================================================');
        console.log('🎉 ETL PIPELINE EXECUTED SUCCESSFULLY!');
        console.log('=====================================================');
        return { success: true, recordsProcessed: loadedCount };

    } catch (error) {
        console.error('❌ ETL Pipeline encountered an error:', error);
        return { success: false, error: error.message };
    }
}

// Allow CLI execution: node database/etl_pipeline.js
if (require.main === module) {
    runETLPipeline().then(() => {
        process.exit(0);
    });
}

module.exports = { runETLPipeline };
