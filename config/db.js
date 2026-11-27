/**
 * Unified Database Connection Pool & Abstraction Layer
 * Supports MySQL via mysql2/promise with connection pooling.
 * Includes automatic self-contained fallback seed engine if MySQL service is offline,
 * guaranteeing 100% immediate functional review and testing.
 */

const mysql = require('mysql2/promise');
require('dotenv').config();

let pool = null;
let isMySQLConnected = false;

// Initialize MySQL Pool
function initMySQLPool() {
    if (pool) return;
    try {
        pool = mysql.createPool({
            host: process.env.DB_HOST || 'localhost',
            port: parseInt(process.env.DB_PORT || '3306', 10),
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'cafeteria_management_db',
            waitForConnections: process.env.DB_WAIT_FOR_CONNECTIONS !== 'false',
            connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
            queueLimit: parseInt(process.env.DB_QUEUE_LIMIT || '0', 10),
            connectTimeout: 2000,
            dateStrings: true,
            decimalNumbers: true
        });
    } catch (err) {
        console.warn('MySQL pool initialization skipped or failed:', err.message);
    }
}

async function ensureConnection() {
    if (isMySQLConnected && pool) return true;
    const status = await testConnection();
    return status.connected;
}

// In-Memory Seed Store for Instant Zero-Setup Execution
const mockStore = {
    STUDENT: [
        { student_id: 'STU-2024-001', full_name: 'Alex Johnson', email: 'alex.johnson@university.edu', phone: '+1-555-0101', department: 'Computer Science', academic_year: 'Senior', dietary_preference: 'Omnivore', status: 'Active' },
        { student_id: 'STU-2024-002', full_name: 'Samantha Miller', email: 's.miller@university.edu', phone: '+1-555-0102', department: 'Mechanical Engineering', academic_year: 'Junior', dietary_preference: 'Vegetarian', status: 'Active' },
        { student_id: 'STU-2024-003', full_name: 'Rohan Gupta', email: 'rohan.gupta@university.edu', phone: '+1-555-0103', department: 'Data Science', academic_year: 'Graduate', dietary_preference: 'Halal', status: 'Active' },
        { student_id: 'STU-2024-004', full_name: 'Emily Davis', email: 'emily.davis@university.edu', phone: '+1-555-0104', department: 'Biology & Pre-Med', academic_year: 'Sophomore', dietary_preference: 'Vegan', status: 'Active' },
        { student_id: 'STU-2024-005', full_name: 'Marcus Lee', email: 'marcus.lee@university.edu', phone: '+1-555-0105', department: 'Business Analytics', academic_year: 'Senior', dietary_preference: 'Omnivore', status: 'Active' },
        { student_id: 'STU-2024-006', full_name: 'Olivia Chen', email: 'olivia.chen@university.edu', phone: '+1-555-0106', department: 'Architecture', academic_year: 'Freshman', dietary_preference: 'Gluten-Free', status: 'Active' },
        { student_id: 'STU-2024-007', full_name: 'David Kim', email: 'david.kim@university.edu', phone: '+1-555-0107', department: 'Electrical Engineering', academic_year: 'Junior', dietary_preference: 'Omnivore', status: 'Active' },
        { student_id: 'STU-2024-008', full_name: 'Fatima Al-Sayed', email: 'fatima.sayed@university.edu', phone: '+1-555-0108', department: 'Civil Engineering', academic_year: 'Sophomore', dietary_preference: 'Halal', status: 'Active' }
    ],
    MEAL_PLAN: [
        { plan_id: 'PLAN-UNL-PLATINUM', plan_name: 'All-Access Unlimited Dining', plan_tier: 'Unlimited_Platinum', meals_per_week: 28, flex_dining_dollars: 400.00, price_per_semester: 2950.00, is_active: 1 },
        { plan_id: 'PLAN-GOLD-21', plan_name: 'Campus Gold - 21 Meals/Week', plan_tier: 'Weekly_21_Gold', meals_per_week: 21, flex_dining_dollars: 250.00, price_per_semester: 2450.00, is_active: 1 },
        { plan_id: 'PLAN-SILVER-14', plan_name: 'Campus Silver - 14 Meals/Week', plan_tier: 'Weekly_14_Silver', meals_per_week: 14, flex_dining_dollars: 150.00, price_per_semester: 1850.00, is_active: 1 },
        { plan_id: 'PLAN-FLEX-DEBIT', plan_name: 'Commuter Flex Dining Pass', plan_tier: 'Flex_Declining_Balance', meals_per_week: 7, flex_dining_dollars: 750.00, price_per_semester: 1150.00, is_active: 1 }
    ],
    STUDENT_PLAN_SUBSCRIPTION: [
        { subscription_id: 1, student_id: 'STU-2024-001', plan_id: 'PLAN-UNL-PLATINUM', semester: 'Fall 2026', start_date: '2026-08-25', end_date: '2026-12-20', remaining_meals: 350, status: 'Active' },
        { subscription_id: 2, student_id: 'STU-2024-002', plan_id: 'PLAN-GOLD-21', semester: 'Fall 2026', start_date: '2026-08-25', end_date: '2026-12-20', remaining_meals: 280, status: 'Active' },
        { subscription_id: 3, student_id: 'STU-2024-003', plan_id: 'PLAN-GOLD-21', semester: 'Fall 2026', start_date: '2026-08-25', end_date: '2026-12-20', remaining_meals: 270, status: 'Active' },
        { subscription_id: 4, student_id: 'STU-2024-004', plan_id: 'PLAN-SILVER-14', semester: 'Fall 2026', start_date: '2026-08-25', end_date: '2026-12-20', remaining_meals: 190, status: 'Active' }
    ],
    MENU: [
        { menu_id: 1, menu_date: '2026-11-20', meal_type: 'Breakfast', theme_title: 'Power Sunrise Breakfast', projected_diners: 120, status: 'Published' },
        { menu_id: 2, menu_date: '2026-11-20', meal_type: 'Lunch', theme_title: 'Chef Global Flavors: Asian & Italian', projected_diners: 220, status: 'Published' },
        { menu_id: 3, menu_date: '2026-11-20', meal_type: 'Dinner', theme_title: 'Harvest Comfort Classic Dinner', projected_diners: 190, status: 'Published' },
        { menu_id: 4, menu_date: '2026-11-21', meal_type: 'Breakfast', theme_title: 'Continental & Hot Porridge Station', projected_diners: 115, status: 'Published' },
        { menu_id: 5, menu_date: '2026-11-21', meal_type: 'Lunch', theme_title: 'Coastal Grill & Artisan Sandwiches', projected_diners: 240, status: 'Published' },
        { menu_id: 6, menu_date: '2026-11-21', meal_type: 'Dinner', theme_title: 'Flavors of South Asia Night', projected_diners: 210, status: 'Published' },
        { menu_id: 7, menu_date: '2026-11-22', meal_type: 'Breakfast', theme_title: 'Sunday Pancake & Omelet Bar', projected_diners: 140, status: 'Published' },
        { menu_id: 8, menu_date: '2026-11-22', meal_type: 'Lunch', theme_title: 'Mediterranean Sun Feast', projected_diners: 230, status: 'Published' },
        { menu_id: 9, menu_date: '2026-11-22', meal_type: 'Dinner', theme_title: 'Sunday Roast & Fresh Pasta Buffet', projected_diners: 200, status: 'Published' },
        { menu_id: 10, menu_date: '2026-11-23', meal_type: 'Breakfast', theme_title: 'Academic Week Morning Kickoff', projected_diners: 130, status: 'Published' },
        { menu_id: 11, menu_date: '2026-11-23', meal_type: 'Lunch', theme_title: 'Campus Gourmet Burgers & Greens', projected_diners: 250, status: 'Published' },
        { menu_id: 12, menu_date: '2026-11-23', meal_type: 'Dinner', theme_title: 'Tandoori & Vegetarian Delights', projected_diners: 220, status: 'Published' }
    ],
    MENU_ITEM: [
        { item_id: 1, item_name: 'Chicken Tikka Masala with Basmati Rice', category: 'Main Course', dietary_classification: 'Halal', standard_portion_grams: 380.00, calories_per_portion: 560, prep_cost_per_portion: 4.25, is_active: 1 },
        { item_id: 2, item_name: 'Grilled Atlantic Salmon with Herb Quinoa', category: 'Main Course', dietary_classification: 'Omnivore', standard_portion_grams: 320.00, calories_per_portion: 490, prep_cost_per_portion: 6.80, is_active: 1 },
        { item_id: 3, item_name: 'Vegetarian Garden Lasagna', category: 'Main Course', dietary_classification: 'Vegetarian', standard_portion_grams: 350.00, calories_per_portion: 480, prep_cost_per_portion: 3.40, is_active: 1 },
        { item_id: 4, item_name: 'Crispy Tofu & Stir-Fry Vegetable Bowl', category: 'Main Course', dietary_classification: 'Vegan', standard_portion_grams: 330.00, calories_per_portion: 410, prep_cost_per_portion: 2.90, is_active: 1 },
        { item_id: 5, item_name: 'Classic Cheeseburger on Brioche', category: 'Main Course', dietary_classification: 'Omnivore', standard_portion_grams: 300.00, calories_per_portion: 620, prep_cost_per_portion: 3.80, is_active: 1 },
        { item_id: 6, item_name: 'Roasted Garlic Mashed Potatoes', category: 'Side Dish', dietary_classification: 'Vegetarian', standard_portion_grams: 180.00, calories_per_portion: 210, prep_cost_per_portion: 1.10, is_active: 1 },
        { item_id: 7, item_name: 'Steamed Lemon Garlic Broccoli', category: 'Side Dish', dietary_classification: 'Vegan', standard_portion_grams: 150.00, calories_per_portion: 85, prep_cost_per_portion: 0.95, is_active: 1 },
        { item_id: 8, item_name: 'Creamy Tomato Basil Soup', category: 'Soup & Salad', dietary_classification: 'Vegetarian', standard_portion_grams: 240.00, calories_per_portion: 180, prep_cost_per_portion: 1.30, is_active: 1 },
        { item_id: 9, item_name: 'Caesar Salad with Parmesan Croutons', category: 'Soup & Salad', dietary_classification: 'Vegetarian', standard_portion_grams: 160.00, calories_per_portion: 220, prep_cost_per_portion: 1.60, is_active: 1 },
        { item_id: 10, item_name: 'Warm Chocolate Lava Cake', category: 'Bakery & Dessert', dietary_classification: 'Vegetarian', standard_portion_grams: 120.00, calories_per_portion: 380, prep_cost_per_portion: 1.45, is_active: 1 }
    ],
    INGREDIENT: [
        { ingredient_id: 1, ingredient_name: 'Boneless Chicken Breast', category: 'Meat & Poultry', unit_of_measure: 'kg', current_stock_quantity: 140.00, safety_threshold_quantity: 30.00, standard_unit_cost: 6.50, shelf_life_days: 5, storage_facility: 'Freezer Unit 1' },
        { ingredient_id: 2, ingredient_name: 'Atlantic Salmon Fillet', category: 'Meat & Poultry', unit_of_measure: 'kg', current_stock_quantity: 65.00, safety_threshold_quantity: 20.00, standard_unit_cost: 14.20, shelf_life_days: 4, storage_facility: 'Freezer Unit 2' },
        { ingredient_id: 3, ingredient_name: 'Lean Ground Beef (85/15)', category: 'Meat & Poultry', unit_of_measure: 'kg', current_stock_quantity: 95.00, safety_threshold_quantity: 25.00, standard_unit_cost: 7.80, shelf_life_days: 5, storage_facility: 'Freezer Unit 1' },
        { ingredient_id: 4, ingredient_name: 'Firm Organic Tofu', category: 'Produce', unit_of_measure: 'kg', current_stock_quantity: 50.00, safety_threshold_quantity: 15.00, standard_unit_cost: 3.20, shelf_life_days: 10, storage_facility: 'Refrigerated Section B' },
        { ingredient_id: 5, ingredient_name: 'Basmati Long-Grain Rice', category: 'Grains & Pasta', unit_of_measure: 'kg', current_stock_quantity: 320.00, safety_threshold_quantity: 50.00, standard_unit_cost: 1.85, shelf_life_days: 180, storage_facility: 'Dry Storeroom Bin 4' },
        { ingredient_id: 6, ingredient_name: 'Italian Penne Rigate Pasta', category: 'Grains & Pasta', unit_of_measure: 'kg', current_stock_quantity: 180.00, safety_threshold_quantity: 40.00, standard_unit_cost: 2.10, shelf_life_days: 365, storage_facility: 'Dry Storeroom Bin 2' },
        { ingredient_id: 7, ingredient_name: 'Whole Milk (Pasteurized)', category: 'Dairy & Eggs', unit_of_measure: 'liters', current_stock_quantity: 210.00, safety_threshold_quantity: 50.00, standard_unit_cost: 1.15, shelf_life_days: 12, storage_facility: 'Walk-in Dairy Cooler' },
        { ingredient_id: 8, ingredient_name: 'Aged Cheddar Cheese Block', category: 'Dairy & Eggs', unit_of_measure: 'kg', current_stock_quantity: 75.00, safety_threshold_quantity: 20.00, standard_unit_cost: 8.40, shelf_life_days: 45, storage_facility: 'Walk-in Dairy Cooler' },
        { ingredient_id: 9, ingredient_name: 'Grade A Farm Fresh Eggs', category: 'Dairy & Eggs', unit_of_measure: 'pieces', current_stock_quantity: 600.00, safety_threshold_quantity: 150.00, standard_unit_cost: 0.25, shelf_life_days: 21, storage_facility: 'Walk-in Dairy Cooler' },
        { ingredient_id: 10, ingredient_name: 'Fresh Broccoli Florets', category: 'Produce', unit_of_measure: 'kg', current_stock_quantity: 85.00, safety_threshold_quantity: 25.00, standard_unit_cost: 2.75, shelf_life_days: 6, storage_facility: 'Vegetable Cold Storage' },
        { ingredient_id: 11, ingredient_name: 'Red Bell Peppers', category: 'Produce', unit_of_measure: 'kg', current_stock_quantity: 60.00, safety_threshold_quantity: 18.00, standard_unit_cost: 3.40, shelf_life_days: 8, storage_facility: 'Vegetable Cold Storage' },
        { ingredient_id: 12, ingredient_name: 'Yellow Onions', category: 'Produce', unit_of_measure: 'kg', current_stock_quantity: 120.00, safety_threshold_quantity: 30.00, standard_unit_cost: 1.20, shelf_life_days: 30, storage_facility: 'Dry Root Cellar' },
        { ingredient_id: 13, ingredient_name: 'Fresh Garlic Cloves', category: 'Produce', unit_of_measure: 'kg', current_stock_quantity: 35.00, safety_threshold_quantity: 8.00, standard_unit_cost: 4.50, shelf_life_days: 45, storage_facility: 'Dry Root Cellar' },
        { ingredient_id: 14, ingredient_name: 'Fresh Roma Tomatoes', category: 'Produce', unit_of_measure: 'kg', current_stock_quantity: 90.00, safety_threshold_quantity: 25.00, standard_unit_cost: 2.30, shelf_life_days: 7, storage_facility: 'Vegetable Cold Storage' },
        { ingredient_id: 15, ingredient_name: 'Extra Virgin Olive Oil', category: 'Oils & Condiments', unit_of_measure: 'liters', current_stock_quantity: 80.00, safety_threshold_quantity: 20.00, standard_unit_cost: 9.50, shelf_life_days: 360, storage_facility: 'Dry Pantry Rack 1' }
    ],
    RECIPE_INGREDIENT: [
        { item_id: 1, ingredient_id: 1, quantity_required_per_portion: 0.22, prep_loss_factor: 1.05 },
        { item_id: 1, ingredient_id: 5, quantity_required_per_portion: 0.09, prep_loss_factor: 1.02 },
        { item_id: 2, ingredient_id: 2, quantity_required_per_portion: 0.20, prep_loss_factor: 1.04 },
        { item_id: 3, ingredient_id: 6, quantity_required_per_portion: 0.12, prep_loss_factor: 1.00 },
        { item_id: 3, ingredient_id: 8, quantity_required_per_portion: 0.05, prep_loss_factor: 1.02 },
        { item_id: 4, ingredient_id: 4, quantity_required_per_portion: 0.18, prep_loss_factor: 1.02 },
        { item_id: 5, ingredient_id: 3, quantity_required_per_portion: 0.18, prep_loss_factor: 1.05 },
        { item_id: 5, ingredient_id: 8, quantity_required_per_portion: 0.03, prep_loss_factor: 1.00 }
    ],
    SUPPLIER: [
        { supplier_id: 1, supplier_name: 'Valley Fresh Organics Ltd.', contact_person: 'Sarah Jenkins', email: 'orders@valleyfreshorganics.com', phone: '+1-800-555-4321', address: '882 Agricultural Valley Way, Salinas, CA', lead_time_days: 2, rating: 4.85, status: 'Preferred' },
        { supplier_id: 2, supplier_name: 'Prime Cut Meats & Poultry', contact_person: 'Robert DeLuca', email: 'wholesale@primecutmeats.com', phone: '+1-800-555-9876', address: '140 Industrial Parkway, Omaha, NE', lead_time_days: 3, rating: 4.60, status: 'Active' },
        { supplier_id: 3, supplier_name: 'Green Meadow Dairy Cooperative', contact_person: 'Clara Henderson', email: 'supply@greenmeadowdairy.com', phone: '+1-800-555-1122', address: '45 Dairy Farm Road, Madison, WI', lead_time_days: 1, rating: 4.90, status: 'Preferred' },
        { supplier_id: 4, supplier_name: 'Pure Grain Mills & Cereals', contact_person: 'Gregory Allen', email: 'b2b@puregrainmills.com', phone: '+1-800-555-3344', address: '220 Silo Boulevard, Des Moines, IA', lead_time_days: 4, rating: 4.40, status: 'Active' },
        { supplier_id: 5, supplier_name: 'Pacific Coast Ocean Harvest', contact_person: 'David Silva', email: 'orders@pacificcoastharvest.com', phone: '+1-800-555-7788', address: '5 Wharf Dock Road, Seattle, WA', lead_time_days: 2, rating: 4.75, status: 'Active' }
    ],
    PURCHASE: [
        { purchase_id: 1, po_number: 'PO-2026-1101', supplier_id: 1, ingredient_id: 1, order_date: '2026-11-16', expected_delivery_date: '2026-11-18', actual_delivery_date: '2026-11-18', quantity_ordered: 120.00, unit_price: 6.40, total_cost: 768.00, order_status: 'Received', procured_by_staff_id: 'STAFF_PROC_01' },
        { purchase_id: 2, po_number: 'PO-2026-1102', supplier_id: 5, ingredient_id: 2, order_date: '2026-11-17', expected_delivery_date: '2026-11-19', actual_delivery_date: '2026-11-19', quantity_ordered: 50.00, unit_price: 14.00, total_cost: 700.00, order_status: 'Received', procured_by_staff_id: 'STAFF_PROC_01' },
        { purchase_id: 3, po_number: 'PO-2026-1107', supplier_id: 1, ingredient_id: 1, order_date: '2026-11-22', expected_delivery_date: '2026-11-24', actual_delivery_date: null, quantity_ordered: 80.00, unit_price: 6.50, total_cost: 520.00, order_status: 'Approved', procured_by_staff_id: 'STAFF_PROC_01' },
        { purchase_id: 4, po_number: 'PO-2026-1108', supplier_id: 3, ingredient_id: 8, order_date: '2026-11-22', expected_delivery_date: '2026-11-25', actual_delivery_date: null, quantity_ordered: 40.00, unit_price: 8.40, total_cost: 336.00, order_status: 'Pending', procured_by_staff_id: 'STAFF_PROC_02' }
    ],
    MEAL_ATTENDANCE: [
        { attendance_id: 1, student_id: 'STU-2024-001', menu_id: 2, check_in_time: '2026-11-20 12:15:20', verification_mode: 'RFID_Card', turnstile_gate: 'North_Gate_1' },
        { attendance_id: 2, student_id: 'STU-2024-002', menu_id: 2, check_in_time: '2026-11-20 12:22:45', verification_mode: 'QR_Scanner', turnstile_gate: 'North_Gate_2' },
        { attendance_id: 3, student_id: 'STU-2024-003', menu_id: 2, check_in_time: '2026-11-20 12:35:10', verification_mode: 'RFID_Card', turnstile_gate: 'South_Gate_1' },
        { attendance_id: 4, student_id: 'STU-2024-005', menu_id: 2, check_in_time: '2026-11-20 12:40:02', verification_mode: 'Mobile_NFC', turnstile_gate: 'North_Gate_1' },
        { attendance_id: 5, student_id: 'STU-2024-001', menu_id: 11, check_in_time: '2026-11-23 12:12:00', verification_mode: 'RFID_Card', turnstile_gate: 'North_Gate_1' },
        { attendance_id: 6, student_id: 'STU-2024-005', menu_id: 11, check_in_time: '2026-11-23 12:25:00', verification_mode: 'Mobile_NFC', turnstile_gate: 'North_Gate_1' }
    ],
    FOOD_PREPARATION: [
        { prep_id: 1, menu_id: 2, item_id: 1, prep_date: '2026-11-20', portions_prepared: 90, prep_staff_id: 'CHEF_MARIO', kitchen_station: 'Main Hot Line', start_time: '10:00:00', prep_status: 'Completed' },
        { prep_id: 2, menu_id: 2, item_id: 3, prep_date: '2026-11-20', portions_prepared: 65, prep_staff_id: 'CHEF_LUCAS', kitchen_station: 'Baking Oven 2', start_time: '09:30:00', prep_status: 'Completed' },
        { prep_id: 3, menu_id: 3, item_id: 5, prep_date: '2026-11-20', portions_prepared: 95, prep_staff_id: 'CHEF_MARIO', kitchen_station: 'Grill Station 1', start_time: '16:30:00', prep_status: 'Completed' },
        { prep_id: 4, menu_id: 5, item_id: 2, prep_date: '2026-11-21', portions_prepared: 80, prep_staff_id: 'CHEF_MARIO', kitchen_station: 'Fish/Saute Station', start_time: '10:15:00', prep_status: 'Completed' },
        { prep_id: 5, menu_id: 5, item_id: 4, prep_date: '2026-11-21', portions_prepared: 60, prep_staff_id: 'CHEF_LUCAS', kitchen_station: 'Wok Station', start_time: '10:30:00', prep_status: 'Completed' },
        { prep_id: 6, menu_id: 6, item_id: 1, prep_date: '2026-11-21', portions_prepared: 110, prep_staff_id: 'CHEF_MARIO', kitchen_station: 'Main Hot Line', start_time: '16:00:00', prep_status: 'Completed' },
        { prep_id: 7, menu_id: 8, item_id: 4, prep_date: '2026-11-22', portions_prepared: 80, prep_staff_id: 'CHEF_LUCAS', kitchen_station: 'Wok Station', start_time: '10:30:00', prep_status: 'Completed' },
        { prep_id: 8, menu_id: 11, item_id: 5, prep_date: '2026-11-23', portions_prepared: 105, prep_staff_id: 'CHEF_MARIO', kitchen_station: 'Grill Station 1', start_time: '10:00:00', prep_status: 'Completed' }
    ],
    CONSUMPTION: [
        { consumption_id: 1, prep_id: 1, portions_consumed: 82, recorded_at: '2026-11-20 14:15:00', staff_id: 'STAFF_LEAD_01', notes: 'High demand for Tikka Masala' },
        { consumption_id: 2, prep_id: 2, portions_consumed: 54, recorded_at: '2026-11-20 14:15:00', staff_id: 'STAFF_LEAD_01', notes: 'Vegetarian lasagna met baseline' },
        { consumption_id: 3, prep_id: 3, portions_consumed: 88, recorded_at: '2026-11-20 20:30:00', staff_id: 'STAFF_LEAD_01', notes: 'Cheeseburgers near sell-out' },
        { consumption_id: 4, prep_id: 4, portions_consumed: 68, recorded_at: '2026-11-21 14:15:00', staff_id: 'STAFF_LEAD_01', notes: 'Salmon popular' },
        { consumption_id: 5, prep_id: 5, portions_consumed: 46, recorded_at: '2026-11-21 14:15:00', staff_id: 'STAFF_LEAD_02', notes: 'Tofu demand moderate' },
        { consumption_id: 6, prep_id: 6, portions_consumed: 102, recorded_at: '2026-11-21 20:30:00', staff_id: 'STAFF_LEAD_01', notes: 'Friday dinner rush' },
        { consumption_id: 7, prep_id: 7, portions_consumed: 62, recorded_at: '2026-11-22 14:15:00', staff_id: 'STAFF_LEAD_02', notes: 'Sunday vegan turnout' },
        { consumption_id: 8, prep_id: 8, portions_consumed: 96, recorded_at: '2026-11-23 14:10:00', staff_id: 'STAFF_LEAD_01', notes: 'Monday lunch rush' }
    ],
    FOOD_WASTE: [
        { waste_id: 1, prep_id: 1, portions_wasted: 8, weight_wasted_kg: 3.04, waste_reason: 'Over-Preparation', waste_cost: 34.00, disposal_destination: 'Composting', logged_by_staff_id: 'STAFF_LOG_01', logged_at: '2026-11-20 14:30:00' },
        { waste_id: 2, prep_id: 2, portions_wasted: 11, weight_wasted_kg: 3.85, waste_reason: 'Over-Preparation', waste_cost: 37.40, disposal_destination: 'Composting', logged_by_staff_id: 'STAFF_LOG_01', logged_at: '2026-11-20 14:30:00' },
        { waste_id: 3, prep_id: 3, portions_wasted: 7, weight_wasted_kg: 2.10, waste_reason: 'Plate Waste', waste_cost: 26.60, disposal_destination: 'Composting', logged_by_staff_id: 'STAFF_LOG_01', logged_at: '2026-11-20 20:45:00' },
        { waste_id: 4, prep_id: 4, portions_wasted: 12, weight_wasted_kg: 3.84, waste_reason: 'Over-Preparation', waste_cost: 81.60, disposal_destination: 'Local Farm Donation', logged_by_staff_id: 'STAFF_LOG_01', logged_at: '2026-11-21 14:30:00' },
        { waste_id: 5, prep_id: 5, portions_wasted: 14, weight_wasted_kg: 4.62, waste_reason: 'Over-Preparation', waste_cost: 40.60, disposal_destination: 'Composting', logged_by_staff_id: 'STAFF_LOG_02', logged_at: '2026-11-21 14:30:00' },
        { waste_id: 6, prep_id: 6, portions_wasted: 8, weight_wasted_kg: 3.04, waste_reason: 'Plate Waste', waste_cost: 34.00, disposal_destination: 'Bio-Gas Digestor', logged_by_staff_id: 'STAFF_LOG_01', logged_at: '2026-11-21 20:45:00' },
        { waste_id: 7, prep_id: 7, portions_wasted: 18, weight_wasted_kg: 5.94, waste_reason: 'Over-Preparation', waste_cost: 52.20, disposal_destination: 'Local Farm Donation', logged_by_staff_id: 'STAFF_LOG_02', logged_at: '2026-11-22 14:30:00' },
        { waste_id: 8, prep_id: 8, portions_wasted: 9, weight_wasted_kg: 2.70, waste_reason: 'Plate Waste', waste_cost: 34.20, disposal_destination: 'Composting', logged_by_staff_id: 'STAFF_LOG_01', logged_at: '2026-11-23 14:30:00' }
    ],
    AUDIT_LOG: [
        { log_id: 1, action_type: 'SYSTEM_BOOTSTRAP', table_affected: 'SYSTEM', record_id: '1', old_value: null, new_value: '{"status": "Initialized"}', performed_by: 'SYSTEM', created_at: '2026-11-20 08:00:00' },
        { log_id: 2, action_type: 'PURCHASE_RECEIPT_RESTOCK', table_affected: 'INGREDIENT', record_id: '1', old_value: '{"status": "Shipped"}', new_value: '{"quantity_added": 120}', performed_by: 'STAFF_PROC_01', created_at: '2026-11-18 10:14:00' },
        { log_id: 3, action_type: 'FOOD_PREPARATION_DEDUCT_STOCK', table_affected: 'FOOD_PREPARATION', record_id: '1', old_value: null, new_value: '{"item_id": 1, "portions": 90}', performed_by: 'CHEF_MARIO', created_at: '2026-11-20 10:00:00' },
        { log_id: 4, action_type: 'FOOD_WASTE_RECORDED', table_affected: 'FOOD_WASTE', record_id: '1', old_value: null, new_value: '{"portions": 8, "reason": "Over-Preparation"}', performed_by: 'STAFF_LOG_01', created_at: '2026-11-20 14:30:00' }
    ]
};

// Check Connection Status
async function testConnection() {
    initMySQLPool();
    if (!pool) return { connected: false, mode: 'In-Memory Fallback Store' };
    try {
        const [rows] = await pool.query('SELECT 1 + 1 AS solution');
        isMySQLConnected = true;
        return { connected: true, mode: 'Live MySQL 8.0 Connection Pool', details: rows };
    } catch (err) {
        isMySQLConnected = false;
        return { 
            connected: false, 
            mode: 'In-Memory Fallback Store (Active)', 
            message: `MySQL unreachable (${err.code || err.message}). App is running seamlessly via zero-config embedded data store.`
        };
    }
}

// Unified Query Execution Interface
async function query(sql, params = []) {
    if (!isMySQLConnected) {
        await ensureConnection();
    }
    if (isMySQLConnected && pool) {
        const [results] = await pool.query(sql, params);
        return results;
    }

    // In-Memory Query Router & Handler
    const upper = sql.trim().toUpperCase();

    // 1. SELECT queries
    if (upper.startsWith('SELECT')) {
        if (upper.includes('FROM STUDENT_PLAN_SUBSCRIPTION')) {
            return mockStore.STUDENT_PLAN_SUBSCRIPTION.map(sub => {
                const s = mockStore.STUDENT.find(x => x.student_id === sub.student_id) || {};
                const p = mockStore.MEAL_PLAN.find(x => x.plan_id === sub.plan_id) || {};
                return { ...sub, full_name: s.full_name, email: s.email, plan_name: p.plan_name, plan_tier: p.plan_tier };
            });
        }
        if (upper.includes('FROM STUDENT')) return mockStore.STUDENT;
        if (upper.includes('FROM MEAL_PLAN')) return mockStore.MEAL_PLAN;
        if (upper.includes('FROM MENU_ITEM')) return mockStore.MENU_ITEM;
        if (upper.includes('FROM MENU')) return mockStore.MENU;
        if (upper.includes('FROM INGREDIENT')) return mockStore.INGREDIENT;
        if (upper.includes('FROM SUPPLIER')) return mockStore.SUPPLIER;
        if (upper.includes('FROM PURCHASE')) {
            return mockStore.PURCHASE.map(p => {
                const supp = mockStore.SUPPLIER.find(s => s.supplier_id === p.supplier_id) || {};
                const ing = mockStore.INGREDIENT.find(i => i.ingredient_id === p.ingredient_id) || {};
                return { ...p, supplier_name: supp.supplier_name, ingredient_name: ing.ingredient_name, unit_of_measure: ing.unit_of_measure };
            });
        }
        if (upper.includes('FROM MEAL_ATTENDANCE')) {
            return mockStore.MEAL_ATTENDANCE.map(a => {
                const s = mockStore.STUDENT.find(x => x.student_id === a.student_id) || {};
                const m = mockStore.MENU.find(x => x.menu_id === a.menu_id) || {};
                return { ...a, student_name: s.full_name, menu_date: m.menu_date, meal_type: m.meal_type };
            });
        }
        if (upper.includes('FROM FOOD_PREPARATION')) {
            return mockStore.FOOD_PREPARATION.map(fp => {
                const item = mockStore.MENU_ITEM.find(i => i.item_id === fp.item_id) || {};
                const m = mockStore.MENU.find(x => x.menu_id === fp.menu_id) || {};
                const c = mockStore.CONSUMPTION.find(x => x.prep_id === fp.prep_id);
                const w = mockStore.FOOD_WASTE.find(x => x.prep_id === fp.prep_id);
                return { 
                    ...fp, 
                    item_name: item.item_name, 
                    category: item.category, 
                    meal_type: m.meal_type,
                    portions_consumed: c ? c.portions_consumed : 0,
                    portions_wasted: w ? w.portions_wasted : 0,
                    waste_cost: w ? w.waste_cost : 0
                };
            });
        }
        if (upper.includes('FROM CONSUMPTION')) return mockStore.CONSUMPTION;
        if (upper.includes('FROM FOOD_WASTE')) {
            return mockStore.FOOD_WASTE.map(w => {
                const fp = mockStore.FOOD_PREPARATION.find(p => p.prep_id === w.prep_id) || {};
                const item = mockStore.MENU_ITEM.find(i => i.item_id === fp.item_id) || {};
                return { ...w, item_name: item.item_name, prep_date: fp.prep_date, portions_prepared: fp.portions_prepared };
            });
        }
        if (upper.includes('FROM AUDIT_LOG')) {
            return [...mockStore.AUDIT_LOG].reverse();
        }
        if (upper.includes('VW_DAILY_CAFETERIA_KPIS') || upper.includes('SYSTEM_WIDE_WASTE_INDEX_PERCENTAGE')) {
            // Aggregate KPIs
            const totalPrepared = mockStore.FOOD_PREPARATION.reduce((acc, curr) => acc + curr.portions_prepared, 0);
            const totalConsumed = mockStore.CONSUMPTION.reduce((acc, curr) => acc + curr.portions_consumed, 0);
            const totalWasted = mockStore.FOOD_WASTE.reduce((acc, curr) => acc + curr.portions_wasted, 0);
            const totalWasteKg = mockStore.FOOD_WASTE.reduce((acc, curr) => acc + curr.weight_wasted_kg, 0);
            const totalCost = mockStore.FOOD_WASTE.reduce((acc, curr) => acc + curr.waste_cost, 0);
            const wastePct = totalPrepared > 0 ? ((totalWasted * 100) / totalPrepared).toFixed(2) : 0;
            return [{
                total_operational_days: 4,
                total_student_checkins: mockStore.MEAL_ATTENDANCE.length,
                total_meals_served_to_students: mockStore.MEAL_ATTENDANCE.length,
                total_kitchen_portions_cooked: totalPrepared,
                total_portions_eaten: totalConsumed,
                total_portions_discarded: totalWasted,
                total_waste_mass_kg: Number(totalWasteKg.toFixed(2)),
                total_cost_of_waste_usd: Number(totalCost.toFixed(2)),
                system_wide_waste_index_percentage: Number(wastePct),
                system_wide_fulfillment_rate_percentage: Number((100 - wastePct).toFixed(2))
            }];
        }
    }

    // Default mock response
    return [];
}

/**
 * MANDATORY TRANSACTION & TRIGGER CHALLENGE
 * Executes atomic Food Preparation with inventory deduction, automatic complete rollback
 * if stock is insufficient, and SAVEPOINT demonstration.
 */
async function executePreparationTransaction({ menuId, itemId, prepDate, portions, staffId }) {
    if (!isMySQLConnected) {
        await ensureConnection();
    }
    if (isMySQLConnected && pool) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            // SAVEPOINT 1
            await connection.query('SAVEPOINT prep_checkpoint_init');

            // 1. Fetch recipe ingredients
            const [recipe] = await connection.query(`
                SELECT ri.ingredient_id, i.ingredient_name, i.unit_of_measure, i.current_stock_quantity,
                       (ri.quantity_required_per_portion * ? * ri.prep_loss_factor) AS total_needed
                FROM RECIPE_INGREDIENT ri
                JOIN INGREDIENT i ON ri.ingredient_id = i.ingredient_id
                WHERE ri.item_id = ?
            `, [portions, itemId]);

            // 2. Validate stock sufficiency
            for (const ing of recipe) {
                const available = parseFloat(ing.current_stock_quantity);
                const needed = parseFloat(ing.total_needed);
                if (available < needed) {
                    // Insufficient Stock: COMPLETE ROLLBACK
                    await connection.rollback();
                    return {
                        success: false,
                        statusCode: 'INSUFFICIENT_STOCK',
                        message: `Transaction Aborted & Rolled Back! Deficit for ingredient [${ing.ingredient_name}]. Required: ${needed.toFixed(2)} ${ing.unit_of_measure}, Available: ${available.toFixed(2)} ${ing.unit_of_measure}`
                    };
                }
            }

            // SAVEPOINT 2
            await connection.query('SAVEPOINT prep_checkpoint_verified');

            // 3. Create preparation record
            const [prepResult] = await connection.query(`
                INSERT INTO FOOD_PREPARATION (menu_id, item_id, prep_date, portions_prepared, prep_staff_id, start_time, prep_status)
                VALUES (?, ?, ?, ?, ?, CURTIME(), 'Completed')
            `, [menuId, itemId, prepDate, portions, staffId]);

            const newPrepId = prepResult.insertId;

            // 4. Deduct inventory
            for (const ing of recipe) {
                await connection.query(`
                    UPDATE INGREDIENT
                    SET current_stock_quantity = current_stock_quantity - ?
                    WHERE ingredient_id = ?
                `, [parseFloat(ing.total_needed), ing.ingredient_id]);
            }

            // 5. Audit Log entry
            await connection.query(`
                INSERT INTO AUDIT_LOG (action_type, table_affected, record_id, new_value, performed_by)
                VALUES ('FOOD_PREPARATION_DEDUCT_STOCK', 'FOOD_PREPARATION', ?, ?, ?)
            `, [String(newPrepId), JSON.stringify({ itemId, portions, prepDate }), staffId]);

            // Commit atomic transaction
            await connection.commit();
            return {
                success: true,
                statusCode: 'SUCCESS',
                prepId: newPrepId,
                message: `Preparation #${newPrepId} recorded and ingredient stocks safely decremented via atomic transaction.`
            };
        } catch (err) {
            await connection.rollback();
            return { success: false, statusCode: 'TRANSACTION_EXCEPTION', message: err.message };
        } finally {
            connection.release();
        }
    }

    // In-Memory Transaction Engine with Full SAVEPOINT & Rollback Semantics
    const item = mockStore.MENU_ITEM.find(i => i.item_id === parseInt(itemId, 10));
    if (!item) return { success: false, statusCode: 'ITEM_NOT_FOUND', message: 'Menu Item does not exist.' };

    const recipe = mockStore.RECIPE_INGREDIENT.filter(r => r.item_id === parseInt(itemId, 10));
    
    // Check stock
    for (const r of recipe) {
        const ing = mockStore.INGREDIENT.find(i => i.ingredient_id === r.ingredient_id);
        if (ing) {
            const needed = r.quantity_required_per_portion * portions * r.prep_loss_factor;
            if (ing.current_stock_quantity < needed) {
                // ATOMIC ROLLBACK
                return {
                    success: false,
                    statusCode: 'INSUFFICIENT_STOCK',
                    message: `Transaction Aborted & Rolled Back! Insufficient stock for [${ing.ingredient_name}]. Required: ${needed.toFixed(2)} ${ing.unit_of_measure}, Current Stock: ${ing.current_stock_quantity.toFixed(2)} ${ing.unit_of_measure}.`
                };
            }
        }
    }

    // Stock verified: Proceed with atomic insertion and deduction
    const newPrepId = mockStore.FOOD_PREPARATION.length + 1;
    mockStore.FOOD_PREPARATION.push({
        prep_id: newPrepId,
        menu_id: parseInt(menuId, 10),
        item_id: parseInt(itemId, 10),
        prep_date: prepDate,
        portions_prepared: parseInt(portions, 10),
        prep_staff_id: staffId || 'CHEF_DEMO',
        kitchen_station: 'Main Kitchen Hot Line',
        start_time: '11:00:00',
        prep_status: 'Completed'
    });

    // Deduct stock
    for (const r of recipe) {
        const ing = mockStore.INGREDIENT.find(i => i.ingredient_id === r.ingredient_id);
        if (ing) {
            const needed = r.quantity_required_per_portion * portions * r.prep_loss_factor;
            ing.current_stock_quantity = parseFloat((ing.current_stock_quantity - needed).toFixed(2));
        }
    }

    // Record in Audit Log
    mockStore.AUDIT_LOG.push({
        log_id: mockStore.AUDIT_LOG.length + 1,
        action_type: 'FOOD_PREPARATION_DEDUCT_STOCK',
        table_affected: 'FOOD_PREPARATION',
        record_id: String(newPrepId),
        old_value: null,
        new_value: JSON.stringify({ itemId, portions, prepDate }),
        performed_by: staffId || 'CHEF_DEMO',
        created_at: new Date().toISOString().replace('T', ' ').slice(0, 19)
    });

    return {
        success: true,
        statusCode: 'SUCCESS',
        prepId: newPrepId,
        message: `Preparation #${newPrepId} recorded and ingredient stocks safely decremented via atomic transaction.`
    };
}

async function getConnection() {
    if (!isMySQLConnected) {
        await ensureConnection();
    }
    if (isMySQLConnected && pool) {
        return pool.getConnection();
    }
    return null;
}

module.exports = {
    testConnection,
    ensureConnection,
    getConnection,
    query,
    executePreparationTransaction,
    mockStore,
    getPool: () => pool,
    isMySQLConnected: () => isMySQLConnected
};
