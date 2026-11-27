/**
 * UNIVERSITY CAFETERIA FOOD DEMAND & WASTE MANAGEMENT SYSTEM
 * Primary Express.js Server Application
 * Exposes RESTful APIs across all 5 functional modules with RBAC,
 * MySQL connection pooling, and MongoDB Atlas integration.
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const db = require('./config/db');
const mongo = require('./config/mongodb');
const { checkRole, ROLES, PERMISSIONS } = require('./middleware/rbac');

// Controllers
const studentController = require('./controllers/studentMealPlanController');
const menuController = require('./controllers/menuController');
const inventoryController = require('./controllers/inventorySupplierController');
const operationsController = require('./controllers/operationsController');
const analyticsController = require('./controllers/analyticsController');

const app = express();
const PORT = process.env.PORT || 5000;

// CORS Configuration - Permissive for capstone development & presentation
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-user-role', 'x-user-id']
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve Static Frontend UI
app.use(express.static(path.join(__dirname, 'public')));

// ============================================================================
// SYSTEM & DIAGNOSTIC ROUTES
// ============================================================================
app.get('/api/system/status', async (req, res) => {
    const sqlStatus = await db.testConnection();
    const mongoStatus = await mongo.connectMongoDB();
    res.json({
        system: 'University Cafeteria Food Demand & Waste Management System',
        status: 'ONLINE',
        timestamp: new Date().toISOString(),
        relationalDatabase: sqlStatus,
        documentDatabase: mongoStatus,
        activeRolesSupported: Object.values(ROLES)
    });
});

// ============================================================================
// MODULE 1: MEAL PLAN MANAGEMENT & ATTENDANCE LOGGING
// ============================================================================
app.get('/api/students', studentController.getStudents);
app.get('/api/meal-plans', studentController.getMealPlans);
app.get('/api/meal-plans/subscriptions', studentController.getSubscriptions);
app.post('/api/meal-plans/subscribe', checkRole([ROLES.STUDENT, ROLES.MANAGER]), studentController.subscribeMealPlan);
app.get('/api/attendance', studentController.getAttendanceLogs);
app.post('/api/attendance/check-in', checkRole([ROLES.STUDENT, ROLES.STAFF, ROLES.MANAGER]), studentController.logMealAttendance);

// ============================================================================
// MODULE 2: MENU & DISH MANAGEMENT + MONGODB METADATA
// ============================================================================
app.get('/api/menus', menuController.getMenus);
app.post('/api/menus', checkRole([ROLES.STAFF, ROLES.MANAGER]), menuController.createMenu);
app.get('/api/menus/items', menuController.getMenuItems);
app.post('/api/menus/items', checkRole([ROLES.STAFF, ROLES.MANAGER]), menuController.createMenuItem);
// MongoDB semi-structured metadata routes
app.get('/api/menus/items/:itemId/metadata', menuController.getDishMetadata);
app.post('/api/menus/items/:itemId/reviews', menuController.addDishReview);

// ============================================================================
// MODULE 3: INVENTORY, SUPPLIER & PROCUREMENT MANAGEMENT
// ============================================================================
app.get('/api/inventory/ingredients', inventoryController.getIngredients);
app.post('/api/inventory/ingredients', checkRole([ROLES.PROCUREMENT, ROLES.MANAGER]), inventoryController.createIngredient);
app.get('/api/inventory/suppliers', inventoryController.getSuppliers);
app.post('/api/inventory/suppliers', checkRole([ROLES.PROCUREMENT, ROLES.MANAGER]), inventoryController.createSupplier);
app.get('/api/inventory/purchases', inventoryController.getPurchases);
app.post('/api/inventory/purchases', checkRole([ROLES.PROCUREMENT, ROLES.MANAGER]), inventoryController.createPurchaseOrder);
app.put('/api/inventory/purchases/:id/receive', checkRole([ROLES.PROCUREMENT, ROLES.MANAGER]), inventoryController.receivePurchaseOrder);

// ============================================================================
// MODULE 4: FOOD PREPARATION, CONSUMPTION & WASTE OPERATIONS
// ============================================================================
app.get('/api/operations/preparations', operationsController.getPreparations);
// Mandatory Transaction & Trigger Challenge endpoint
app.post('/api/operations/preparations', checkRole([ROLES.STAFF, ROLES.MANAGER]), operationsController.recordFoodPreparation);
app.post('/api/operations/consumption', checkRole([ROLES.STAFF, ROLES.MANAGER]), operationsController.recordConsumption);
app.post('/api/operations/waste', checkRole([ROLES.STAFF, ROLES.MANAGER]), operationsController.recordFoodWaste);
app.get('/api/operations/audit-logs', checkRole([ROLES.MANAGER, ROLES.PROCUREMENT]), operationsController.getAuditLogs);

// ============================================================================
// MODULE 5: DEMAND & WASTE ANALYTICS DASHBOARD
// ============================================================================
app.get('/api/analytics/kpis', analyticsController.getDailyCafeteriaKPIs);
app.get('/api/analytics/daily-waste', analyticsController.getDailyWastePercentage);
app.get('/api/analytics/top-wasted-dishes', analyticsController.getTopWastedDishes);
app.get('/api/analytics/prepared-vs-consumed', analyticsController.getPreparedVsConsumed);
app.get('/api/analytics/ingredient-surges', analyticsController.getIngredientSurges);
app.get('/api/analytics/demand-trends', analyticsController.getDemandTrendsCTE);

// Fallback for Single Page Application routing
app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
        return res.sendFile(path.join(__dirname, 'public', 'index.html'));
    }
    next();
});

// Central Error Handling Middleware
app.use((err, req, res, next) => {
    console.error('Unhandled Server Exception:', err);
    res.status(500).json({
        success: false,
        statusCode: 'INTERNAL_SERVER_ERROR',
        message: err.message || 'An unexpected server error occurred.'
    });
});

// Start Server & Test Initial Connections
app.listen(PORT, async () => {
    console.log('================================================================');
    console.log(`🌐 UNIVERSITY CAFETERIA MANAGEMENT SYSTEM ONLINE`);
    console.log(`🚀 Server listening on: http://localhost:${PORT}`);
    console.log(`📡 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log('================================================================');
    await db.testConnection();
    await mongo.connectMongoDB();
});

module.exports = app;
