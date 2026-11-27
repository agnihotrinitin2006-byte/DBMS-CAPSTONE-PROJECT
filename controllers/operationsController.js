/**
 * Controller: Food Preparation, Consumption & Waste Operations
 * Contains the implementation of the Mandatory Transaction & Trigger Challenge:
 * - Atomic food prep with automatic complete rollback on insufficient ingredient stock
 * - SAVEPOINT demonstration
 * - Trigger-based automatic stock decrement and audit trail recording
 */

const db = require('../config/db');

// 1. Get all food preparation batches with consumption & waste details
async function getPreparations(req, res) {
    try {
        const preps = await db.query(`
            SELECT fp.*, mi.item_name, mi.category, m.meal_type,
                   COALESCE(c.portions_consumed, 0) AS portions_consumed,
                   COALESCE(fw.portions_wasted, 0) AS portions_wasted,
                   COALESCE(fw.waste_cost, 0.00) AS waste_cost
            FROM FOOD_PREPARATION fp
            JOIN MENU m ON fp.menu_id = m.menu_id
            JOIN MENU_ITEM mi ON fp.item_id = mi.item_id
            LEFT JOIN CONSUMPTION c ON fp.prep_id = c.prep_id
            LEFT JOIN FOOD_WASTE fw ON fp.prep_id = fw.prep_id
            ORDER BY fp.prep_date DESC, fp.prep_id DESC
        `);
        res.json({ success: true, count: preps.length, data: preps });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 2. MANDATORY TRANSACTION & TRIGGER CHALLENGE
// Atomic Food Preparation with Inventory Stock Verification, Rollback, and SAVEPOINT
async function recordFoodPreparation(req, res) {
    const { menu_id, item_id, prep_date, portions_prepared, prep_staff_id } = req.body;

    if (!menu_id || !item_id || !portions_prepared) {
        return res.status(400).json({
            success: false,
            message: 'menu_id, item_id, and portions_prepared are required.'
        });
    }

    const portions = parseInt(portions_prepared, 10);
    if (portions <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Portions prepared must be greater than zero.'
        });
    }

    try {
        // Execute atomic transaction with pre-stock verification & rollback
        const result = await db.executePreparationTransaction({
            menuId: menu_id,
            itemId: item_id,
            prepDate: prep_date || new Date().toISOString().slice(0, 10),
            portions,
            staffId: prep_staff_id || (req.user ? req.user.userId : 'CHEF_DEMO')
        });

        if (!result.success) {
            // Insufficient stock or transaction aborted
            return res.status(400).json({
                success: false,
                statusCode: result.statusCode,
                message: result.message,
                rollbackExecuted: true,
                details: 'Transaction completely rolled back. No inventory was deducted and no partial records created.'
            });
        }

        return res.status(201).json({
            success: true,
            statusCode: 'TRANSACTION_COMMITTED',
            message: result.message,
            prepId: result.prepId,
            details: 'Atomic transaction committed: Food preparation logged, recipe ingredients deducted, audit trail written.'
        });

    } catch (err) {
        res.status(500).json({
            success: false,
            statusCode: 'SERVER_ERROR',
            message: err.message
        });
    }
}

// 3. Record Actual Meal Consumption
async function recordConsumption(req, res) {
    const { prep_id, portions_consumed, notes } = req.body;
    if (!prep_id || portions_consumed === undefined) {
        return res.status(400).json({ success: false, message: 'prep_id and portions_consumed are required.' });
    }

    const prepId = parseInt(prep_id, 10);
    const consumed = parseInt(portions_consumed, 10);
    if (consumed < 0) {
        return res.status(400).json({ success: false, message: 'Portions consumed cannot be negative.' });
    }

    const staffId = req.user ? req.user.userId : 'STAFF_LEAD';
    const noteText = notes || 'Standard meal consumption log';

    try {
        if (await db.ensureConnection()) {
            const preps = await db.query('SELECT prep_id FROM FOOD_PREPARATION WHERE prep_id = ?', [prepId]);
            if (preps.length === 0) {
                return res.status(404).json({ success: false, message: 'Food Preparation record not found.' });
            }

            await db.query(
                `INSERT INTO CONSUMPTION (prep_id, portions_consumed, staff_id, notes)
                 VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                     portions_consumed = VALUES(portions_consumed),
                     staff_id = VALUES(staff_id),
                     notes = COALESCE(?, notes),
                     recorded_at = CURRENT_TIMESTAMP`,
                [prepId, consumed, staffId, noteText, notes || null]
            );

            const [consumptionRecord] = await db.query('SELECT * FROM CONSUMPTION WHERE prep_id = ?', [prepId]);
            return res.status(201).json({
                success: true,
                message: `Recorded ${consumed} portions consumed for Prep #${prepId}.`,
                data: consumptionRecord
            });
        }

        const prep = db.mockStore.FOOD_PREPARATION.find(p => p.prep_id === prepId);
        if (!prep) {
            return res.status(404).json({ success: false, message: 'Food Preparation record not found.' });
        }

        let consumptionRecord = db.mockStore.CONSUMPTION.find(c => c.prep_id === prep.prep_id);
        if (consumptionRecord) {
            consumptionRecord.portions_consumed = consumed;
            consumptionRecord.notes = notes || consumptionRecord.notes;
        } else {
            consumptionRecord = {
                consumption_id: db.mockStore.CONSUMPTION.length + 1,
                prep_id: prep.prep_id,
                portions_consumed: consumed,
                recorded_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
                staff_id: staffId,
                notes: noteText
            };
            db.mockStore.CONSUMPTION.push(consumptionRecord);
        }

        res.status(201).json({
            success: true,
            message: `Recorded ${consumed} portions consumed for Prep #${prep.prep_id}.`,
            data: consumptionRecord
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 4. Record Food Waste (Trigger: trg_after_food_waste_logged Audits to AUDIT_LOG)
async function recordFoodWaste(req, res) {
    const { prep_id, portions_wasted, weight_wasted_kg, waste_reason, waste_cost, disposal_destination } = req.body;
    if (!prep_id || portions_wasted === undefined || !waste_reason) {
        return res.status(400).json({ success: false, message: 'prep_id, portions_wasted, and waste_reason are required.' });
    }

    const prepId = parseInt(prep_id, 10);
    const wasted = parseInt(portions_wasted, 10);
    const weightKg = parseFloat(weight_wasted_kg || (wasted * 0.35));
    const cost = parseFloat(waste_cost || (wasted * 3.50));
    const disposal = disposal_destination || 'Composting';
    const staffId = req.user ? req.user.userId : 'STAFF_LOG_01';

    try {
        if (await db.ensureConnection()) {
            const preps = await db.query('SELECT prep_id FROM FOOD_PREPARATION WHERE prep_id = ?', [prepId]);
            if (preps.length === 0) {
                return res.status(404).json({ success: false, message: 'Food Preparation record not found.' });
            }

            const existing = await db.query('SELECT * FROM FOOD_WASTE WHERE prep_id = ?', [prepId]);
            if (existing.length > 0) {
                await db.query(
                    `UPDATE FOOD_WASTE
                     SET portions_wasted = ?, weight_wasted_kg = ?, waste_reason = ?, waste_cost = ?,
                         disposal_destination = ?, logged_by_staff_id = ?, logged_at = CURRENT_TIMESTAMP
                     WHERE prep_id = ?`,
                    [wasted, weightKg, waste_reason, cost, disposal, staffId, prepId]
                );

                await db.query(
                    `INSERT INTO AUDIT_LOG (action_type, table_affected, record_id, old_value, new_value, performed_by)
                     VALUES ('FOOD_WASTE_UPDATED', 'FOOD_WASTE', ?, ?, ?, ?)`,
                    [
                        String(existing[0].waste_id),
                        JSON.stringify({ portions_wasted: existing[0].portions_wasted, waste_reason: existing[0].waste_reason }),
                        JSON.stringify({ prep_id: prepId, portions_wasted: wasted, waste_reason, cost }),
                        staffId
                    ]
                );
            } else {
                // INSERT fires MySQL trigger trg_after_food_waste_logged to auto-write AUDIT_LOG
                await db.query(
                    `INSERT INTO FOOD_WASTE
                        (prep_id, portions_wasted, weight_wasted_kg, waste_reason, waste_cost, disposal_destination, logged_by_staff_id)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [prepId, wasted, weightKg, waste_reason, cost, disposal, staffId]
                );
            }

            const [wasteRecord] = await db.query('SELECT * FROM FOOD_WASTE WHERE prep_id = ?', [prepId]);
            return res.status(201).json({
                success: true,
                message: `Food waste of ${wasted} portions (${weightKg} kg, $${cost.toFixed(2)}) recorded for Prep #${prepId}. Audit trigger executed.`,
                data: wasteRecord
            });
        }

        const prep = db.mockStore.FOOD_PREPARATION.find(p => p.prep_id === prepId);
        if (!prep) {
            return res.status(404).json({ success: false, message: 'Food Preparation record not found.' });
        }

        let wasteRecord = db.mockStore.FOOD_WASTE.find(w => w.prep_id === prep.prep_id);
        if (wasteRecord) {
            wasteRecord.portions_wasted = wasted;
            wasteRecord.weight_wasted_kg = weightKg;
            wasteRecord.waste_reason = waste_reason;
            wasteRecord.waste_cost = cost;
            wasteRecord.disposal_destination = disposal;
        } else {
            wasteRecord = {
                waste_id: db.mockStore.FOOD_WASTE.length + 1,
                prep_id: prep.prep_id,
                portions_wasted: wasted,
                weight_wasted_kg: weightKg,
                waste_reason,
                waste_cost: cost,
                disposal_destination: disposal,
                logged_by_staff_id: staffId,
                logged_at: new Date().toISOString().replace('T', ' ').slice(0, 19)
            };
            db.mockStore.FOOD_WASTE.push(wasteRecord);
        }

        db.mockStore.AUDIT_LOG.push({
            log_id: db.mockStore.AUDIT_LOG.length + 1,
            action_type: 'FOOD_WASTE_RECORDED',
            table_affected: 'FOOD_WASTE',
            record_id: String(wasteRecord.waste_id),
            old_value: null,
            new_value: JSON.stringify({ prep_id: prep.prep_id, portions_wasted: wasted, waste_reason, cost }),
            performed_by: req.user ? req.user.role : 'STAFF',
            created_at: new Date().toISOString().replace('T', ' ').slice(0, 19)
        });

        res.status(201).json({
            success: true,
            message: `Food waste of ${wasted} portions (${weightKg} kg, $${cost.toFixed(2)}) recorded for Prep #${prep.prep_id}. Audit trigger executed.`,
            data: wasteRecord
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 5. Get all Audit Logs
async function getAuditLogs(req, res) {
    try {
        const logs = await db.query('SELECT * FROM AUDIT_LOG ORDER BY created_at DESC');
        res.json({ success: true, count: logs.length, data: logs });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    getPreparations,
    recordFoodPreparation,
    recordConsumption,
    recordFoodWaste,
    getAuditLogs
};
