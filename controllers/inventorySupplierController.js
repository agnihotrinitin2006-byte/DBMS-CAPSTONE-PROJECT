/**
 * Controller: Ingredient Inventory, Suppliers & Purchase Orders
 * Handles stock thresholds, vendor evaluation, and replenishment orders.
 * Simulates trigger: trg_after_purchase_received to automatically increment stock upon delivery.
 */

const db = require('../config/db');

// 1. Get all raw material ingredients with stock warnings
async function getIngredients(req, res) {
    try {
        const ingredients = await db.query('SELECT * FROM INGREDIENT ORDER BY category ASC, ingredient_name ASC');
        
        // Enrich with calculated alert status
        const enriched = ingredients.map(ing => {
            const current = parseFloat(ing.current_stock_quantity);
            const threshold = parseFloat(ing.safety_threshold_quantity);
            let status = 'Sufficient';
            if (current <= 0) status = 'Out of Stock';
            else if (current <= threshold) status = 'Reorder Alert (Low Stock)';
            
            return {
                ...ing,
                stock_status: status,
                is_low_stock: current <= threshold
            };
        });

        res.json({ success: true, count: enriched.length, data: enriched });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 2. Add a new ingredient
async function createIngredient(req, res) {
    const { ingredient_name, category, unit_of_measure, current_stock_quantity, safety_threshold_quantity, standard_unit_cost, storage_facility } = req.body;
    if (!ingredient_name || !category || !unit_of_measure) {
        return res.status(400).json({ success: false, message: 'ingredient_name, category, and unit_of_measure are required.' });
    }

    const stockQty = parseFloat(current_stock_quantity || 0);
    const thresholdQty = parseFloat(safety_threshold_quantity || 15);
    const unitCost = parseFloat(standard_unit_cost || 5.00);
    const facility = storage_facility || 'Cold Storage Alpha';

    try {
        if (await db.ensureConnection()) {
            let result;
            try {
                result = await db.query(
                    `INSERT INTO INGREDIENT
                        (ingredient_name, category, unit_of_measure, current_stock_quantity, safety_threshold_quantity, standard_unit_cost, shelf_life_days, storage_facility, last_restocked_date)
                     VALUES (?, ?, ?, ?, ?, ?, 14, ?, CURDATE())`,
                    [ingredient_name, category, unit_of_measure, stockQty, thresholdQty, unitCost, facility]
                );
            } catch (err) {
                if (err.code === 'ER_DUP_ENTRY') {
                    return res.status(409).json({
                        success: false,
                        statusCode: 'DUPLICATE_INGREDIENT',
                        message: `Ingredient [${ingredient_name}] already exists in inventory catalog.`
                    });
                }
                throw err;
            }

            const [newIng] = await db.query('SELECT * FROM INGREDIENT WHERE ingredient_id = ?', [result.insertId]);
            return res.status(201).json({
                success: true,
                message: `Ingredient [${ingredient_name}] added to inventory catalog.`,
                data: newIng
            });
        }

        const newIng = {
            ingredient_id: db.mockStore.INGREDIENT.length + 1,
            ingredient_name,
            category,
            unit_of_measure,
            current_stock_quantity: stockQty,
            safety_threshold_quantity: thresholdQty,
            standard_unit_cost: unitCost,
            shelf_life_days: 14,
            storage_facility: facility,
            last_restocked_date: new Date().toISOString().slice(0, 10)
        };
        db.mockStore.INGREDIENT.push(newIng);

        res.status(201).json({
            success: true,
            message: `Ingredient [${ingredient_name}] added to inventory catalog.`,
            data: newIng
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 3. Get all food suppliers
async function getSuppliers(req, res) {
    try {
        const suppliers = await db.query('SELECT * FROM SUPPLIER ORDER BY rating DESC');
        res.json({ success: true, count: suppliers.length, data: suppliers });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 4. Add a new supplier
async function createSupplier(req, res) {
    const { supplier_name, contact_person, email, phone, address, lead_time_days, rating } = req.body;
    if (!supplier_name || !email || !phone) {
        return res.status(400).json({ success: false, message: 'supplier_name, email, and phone are required.' });
    }

    const contact = contact_person || 'Representative';
    const addr = address || 'Regional Distribution Center';
    const leadTime = parseInt(lead_time_days || 2, 10);
    const supRating = parseFloat(rating || 4.5);

    try {
        if (await db.ensureConnection()) {
            let result;
            try {
                result = await db.query(
                    `INSERT INTO SUPPLIER
                        (supplier_name, contact_person, email, phone, address, lead_time_days, rating, status)
                     VALUES (?, ?, ?, ?, ?, ?, ?, 'Active')`,
                    [supplier_name, contact, email, phone, addr, leadTime, supRating]
                );
            } catch (err) {
                if (err.code === 'ER_DUP_ENTRY') {
                    return res.status(409).json({
                        success: false,
                        statusCode: 'DUPLICATE_SUPPLIER',
                        message: `Supplier [${supplier_name}] or email [${email}] already exists.`
                    });
                }
                throw err;
            }

            const [newSupplier] = await db.query('SELECT * FROM SUPPLIER WHERE supplier_id = ?', [result.insertId]);
            return res.status(201).json({
                success: true,
                message: `Supplier [${supplier_name}] registered successfully.`,
                data: newSupplier
            });
        }

        const newSupplier = {
            supplier_id: db.mockStore.SUPPLIER.length + 1,
            supplier_name,
            contact_person: contact,
            email,
            phone,
            address: addr,
            lead_time_days: leadTime,
            rating: supRating,
            status: 'Active'
        };
        db.mockStore.SUPPLIER.push(newSupplier);

        res.status(201).json({
            success: true,
            message: `Supplier [${supplier_name}] registered successfully.`,
            data: newSupplier
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 5. Get all purchase orders
async function getPurchases(req, res) {
    try {
        const purchases = await db.query(`
            SELECT p.*, s.supplier_name, i.ingredient_name, i.unit_of_measure
            FROM PURCHASE p
            JOIN SUPPLIER s ON p.supplier_id = s.supplier_id
            JOIN INGREDIENT i ON p.ingredient_id = i.ingredient_id
            ORDER BY p.order_date DESC
        `);
        res.json({ success: true, count: purchases.length, data: purchases });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 6. Create Purchase Order (PO)
async function createPurchaseOrder(req, res) {
    const { supplier_id, ingredient_id, quantity_ordered, unit_price, expected_delivery_date } = req.body;
    if (!supplier_id || !ingredient_id || !quantity_ordered || !unit_price) {
        return res.status(400).json({ success: false, message: 'supplier_id, ingredient_id, quantity_ordered, and unit_price are required.' });
    }

    const supplierId = parseInt(supplier_id, 10);
    const ingredientId = parseInt(ingredient_id, 10);
    const qty = parseFloat(quantity_ordered);
    const price = parseFloat(unit_price);
    const expectedDate = expected_delivery_date || new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const staffId = req.user ? req.user.userId : 'STAFF_PROC_01';

    try {
        if (await db.ensureConnection()) {
            const [maxRow] = await db.query('SELECT COALESCE(MAX(purchase_id), 0) + 1 AS next_id FROM PURCHASE');
            const poNumber = `PO-2026-${1100 + maxRow.next_id}`;

            const result = await db.query(
                `INSERT INTO PURCHASE
                    (po_number, supplier_id, ingredient_id, order_date, expected_delivery_date, quantity_ordered, unit_price, order_status, procured_by_staff_id)
                 VALUES (?, ?, ?, CURDATE(), ?, ?, ?, 'Approved', ?)`,
                [poNumber, supplierId, ingredientId, expectedDate, qty, price, staffId]
            );

            const [newPO] = await db.query('SELECT * FROM PURCHASE WHERE purchase_id = ?', [result.insertId]);
            return res.status(201).json({
                success: true,
                message: `Purchase Order ${poNumber} created for $${parseFloat(newPO.total_cost).toFixed(2)}.`,
                data: newPO
            });
        }

        const poCount = db.mockStore.PURCHASE.length + 1;
        const poNumber = `PO-2026-${String(poCount).padStart(4, '0')}`;

        const newPO = {
            purchase_id: poCount,
            po_number: poNumber,
            supplier_id: supplierId,
            ingredient_id: ingredientId,
            order_date: new Date().toISOString().slice(0, 10),
            expected_delivery_date: expectedDate,
            actual_delivery_date: null,
            quantity_ordered: qty,
            unit_price: price,
            total_cost: parseFloat((qty * price).toFixed(2)),
            order_status: 'Approved',
            procured_by_staff_id: staffId
        };
        db.mockStore.PURCHASE.push(newPO);

        res.status(201).json({
            success: true,
            message: `Purchase Order ${poNumber} created for $${newPO.total_cost}.`,
            data: newPO
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 7. Receive Purchase Order (Executes MySQL Trigger: trg_after_purchase_received)
async function receivePurchaseOrder(req, res) {
    const { id } = req.params;
    const purchaseId = parseInt(id, 10);

    try {
        if (await db.ensureConnection()) {
            const rows = await db.query('SELECT * FROM PURCHASE WHERE purchase_id = ?', [purchaseId]);
            if (rows.length === 0) {
                return res.status(404).json({ success: false, message: 'Purchase Order not found.' });
            }

            const po = rows[0];
            if (po.order_status === 'Received') {
                return res.status(400).json({ success: false, message: 'Purchase Order has already been received.' });
            }

            // Updating order_status to 'Received' fires MySQL trigger trg_after_purchase_received,
            // which automatically increments INGREDIENT.current_stock_quantity and writes to AUDIT_LOG.
            await db.query(
                `UPDATE PURCHASE
                 SET order_status = 'Received', actual_delivery_date = CURDATE()
                 WHERE purchase_id = ?`,
                [purchaseId]
            );

            const [updatedPO] = await db.query('SELECT * FROM PURCHASE WHERE purchase_id = ?', [purchaseId]);
            const [ingredient] = await db.query('SELECT * FROM INGREDIENT WHERE ingredient_id = ?', [po.ingredient_id]);

            return res.json({
                success: true,
                message: `PO ${po.po_number} marked as Received! Trigger executed: +${po.quantity_ordered} ${ingredient ? ingredient.unit_of_measure : 'units'} added to [${ingredient ? ingredient.ingredient_name : 'ingredient'}] stock.`,
                updatedStock: ingredient ? ingredient.current_stock_quantity : 'N/A',
                data: updatedPO
            });
        }

        const po = db.mockStore.PURCHASE.find(p => p.purchase_id === purchaseId);
        if (!po) {
            return res.status(404).json({ success: false, message: 'Purchase Order not found.' });
        }

        if (po.order_status === 'Received') {
            return res.status(400).json({ success: false, message: 'Purchase Order has already been received.' });
        }

        const oldStatus = po.order_status;
        po.order_status = 'Received';
        po.actual_delivery_date = new Date().toISOString().slice(0, 10);

        const ingredient = db.mockStore.INGREDIENT.find(i => i.ingredient_id === po.ingredient_id);
        if (ingredient) {
            ingredient.current_stock_quantity += po.quantity_ordered;
            ingredient.last_restocked_date = po.actual_delivery_date;
        }

        db.mockStore.AUDIT_LOG.push({
            log_id: db.mockStore.AUDIT_LOG.length + 1,
            action_type: 'PURCHASE_RECEIPT_RESTOCK',
            table_affected: 'INGREDIENT',
            record_id: String(po.ingredient_id),
            old_value: JSON.stringify({ po_number: po.po_number, status_before: oldStatus }),
            new_value: JSON.stringify({ quantity_added: po.quantity_ordered, status_now: 'Received' }),
            performed_by: req.user ? req.user.role : 'PROCUREMENT',
            created_at: new Date().toISOString().replace('T', ' ').slice(0, 19)
        });

        res.json({
            success: true,
            message: `PO ${po.po_number} marked as Received! Trigger executed: +${po.quantity_ordered} ${ingredient ? ingredient.unit_of_measure : 'units'} added to [${ingredient ? ingredient.ingredient_name : 'ingredient'}] stock.`,
            updatedStock: ingredient ? ingredient.current_stock_quantity : 'N/A',
            data: po
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    getIngredients,
    createIngredient,
    getSuppliers,
    createSupplier,
    getPurchases,
    createPurchaseOrder,
    receivePurchaseOrder
};
