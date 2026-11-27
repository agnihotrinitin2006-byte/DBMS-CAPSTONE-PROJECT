/**
 * Controller: Menu & Dish Management + MongoDB Semi-Structured Metadata
 * Bridges relational menu schedules with MongoDB document-based recipe metadata.
 */

const db = require('../config/db');
const mongo = require('../config/mongodb');

// 1. Get all scheduled menus
async function getMenus(req, res) {
    try {
        const menus = await db.query('SELECT * FROM MENU ORDER BY menu_date DESC, menu_id DESC');
        res.json({ success: true, count: menus.length, data: menus });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 2. Get all menu items / dishes
async function getMenuItems(req, res) {
    try {
        const items = await db.query('SELECT * FROM MENU_ITEM WHERE is_active = TRUE ORDER BY item_name ASC');
        res.json({ success: true, count: items.length, data: items });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 3. Create a new menu service event
async function createMenu(req, res) {
    const { menu_date, meal_type, theme_title, projected_diners } = req.body;
    if (!menu_date || !meal_type) {
        return res.status(400).json({ success: false, message: 'menu_date and meal_type are required.' });
    }

    const title = theme_title || 'Chef Special Service';
    const diners = parseInt(projected_diners || 200, 10);

    try {
        if (await db.ensureConnection()) {
            let result;
            try {
                result = await db.query(
                    `INSERT INTO MENU (menu_date, meal_type, theme_title, projected_diners, status)
                     VALUES (?, ?, ?, ?, 'Published')`,
                    [menu_date, meal_type, title, diners]
                );
            } catch (err) {
                if (err.code === 'ER_DUP_ENTRY') {
                    return res.status(409).json({
                        success: false,
                        statusCode: 'DUPLICATE_MENU',
                        message: `A ${meal_type} menu already exists for ${menu_date}.`
                    });
                }
                throw err;
            }

            const [newMenu] = await db.query('SELECT * FROM MENU WHERE menu_id = ?', [result.insertId]);
            return res.status(201).json({
                success: true,
                message: `Menu #${newMenu.menu_id} created for ${menu_date} (${meal_type}).`,
                data: newMenu
            });
        }

        const newMenu = {
            menu_id: db.mockStore.MENU.length + 1,
            menu_date,
            meal_type,
            theme_title: title,
            projected_diners: diners,
            status: 'Published'
        };
        db.mockStore.MENU.push(newMenu);

        res.status(201).json({
            success: true,
            message: `Menu #${newMenu.menu_id} created for ${menu_date} (${meal_type}).`,
            data: newMenu
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 4. Create a new menu dish
async function createMenuItem(req, res) {
    const { item_name, category, dietary_classification, standard_portion_grams, calories_per_portion, prep_cost_per_portion } = req.body;
    if (!item_name || !category || !standard_portion_grams) {
        return res.status(400).json({ success: false, message: 'item_name, category, and standard_portion_grams are required.' });
    }

    const dietary = dietary_classification || 'Omnivore';
    const portionGrams = parseFloat(standard_portion_grams);
    const calories = parseInt(calories_per_portion || 300, 10);
    const prepCost = parseFloat(prep_cost_per_portion || 2.50);

    try {
        if (await db.ensureConnection()) {
            let result;
            try {
                result = await db.query(
                    `INSERT INTO MENU_ITEM
                        (item_name, category, dietary_classification, standard_portion_grams, calories_per_portion, prep_cost_per_portion, is_active)
                     VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
                    [item_name, category, dietary, portionGrams, calories, prepCost]
                );
            } catch (err) {
                if (err.code === 'ER_DUP_ENTRY') {
                    return res.status(409).json({
                        success: false,
                        statusCode: 'DUPLICATE_MENU_ITEM',
                        message: `Dish [${item_name}] already exists in culinary database.`
                    });
                }
                throw err;
            }

            const [newItem] = await db.query('SELECT * FROM MENU_ITEM WHERE item_id = ?', [result.insertId]);
            return res.status(201).json({
                success: true,
                message: `Dish [${item_name}] added to culinary database.`,
                data: newItem
            });
        }

        const newItem = {
            item_id: db.mockStore.MENU_ITEM.length + 1,
            item_name,
            category,
            dietary_classification: dietary,
            standard_portion_grams: portionGrams,
            calories_per_portion: calories,
            prep_cost_per_portion: prepCost,
            is_active: 1
        };
        db.mockStore.MENU_ITEM.push(newItem);

        res.status(201).json({
            success: true,
            message: `Dish [${item_name}] added to culinary database.`,
            data: newItem
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 5. Get Dish Semi-Structured Metadata from MongoDB Atlas
async function getDishMetadata(req, res) {
    const { itemId } = req.params;
    try {
        const metadata = await mongo.getMetadataByItemId(itemId);
        res.json({
            success: true,
            source: mongo.isMongoConnected() ? 'MongoDB Atlas' : 'Embedded NoSQL Document Store',
            data: metadata
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 6. Post Student Review to MongoDB Semi-Structured Document
async function addDishReview(req, res) {
    const { itemId } = req.params;
    const { student_id, student_name, rating, comment } = req.body;

    if (!rating || !comment) {
        return res.status(400).json({ success: false, message: 'Rating (1-5) and comment are required.' });
    }

    try {
        const review = {
            student_id: student_id || 'STU-ANON',
            student_name: student_name || 'Anonymous Student',
            rating: parseInt(rating, 10),
            comment,
            date: new Date()
        };

        const updated = await mongo.addStudentReview(itemId, review);
        res.status(201).json({
            success: true,
            message: 'Feedback review appended to MongoDB dish document successfully.',
            data: updated
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    getMenus,
    getMenuItems,
    createMenu,
    createMenuItem,
    getDishMetadata,
    addDishReview
};
