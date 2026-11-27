/**
 * Unified Frontend API Service Layer
 * Connects all UI forms, tables, and analytics charts directly to backend REST routes.
 * Automatically injects the active RBAC role header (`x-user-role`) with every request.
 */

const API_BASE = ''; // Same-origin relative path

// Active User State for RBAC Simulation
const UserSession = {
    role: localStorage.getItem('cafeteria_active_role') || 'Manager',
    userId: localStorage.getItem('cafeteria_user_id') || 'ADMIN_LEAD',
    setRole(newRole) {
        this.role = newRole;
        localStorage.setItem('cafeteria_active_role', newRole);
    }
};

async function apiRequest(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const defaultHeaders = {
        'Content-Type': 'application/json',
        'x-user-role': UserSession.role,
        'x-user-id': UserSession.userId
    };

    options.headers = { ...defaultHeaders, ...(options.headers || {}) };

    try {
        const response = await fetch(url, options);
        const data = await response.json();
        if (!response.ok) {
            throw {
                status: response.status,
                statusCode: data.statusCode || 'REQUEST_FAILED',
                message: data.message || `HTTP ${response.status} Error`,
                details: data.details || null
            };
        }
        return data;
    } catch (err) {
        console.error(`API Error [${endpoint}]:`, err);
        throw err;
    }
}

// Exported API Services
const ApiService = {
    // 0. System Diagnostics
    getSystemStatus: () => apiRequest('/api/system/status'),

    // 1. Module 1: Students & Meal Plans & Attendance
    getStudents: () => apiRequest('/api/students'),
    getMealPlans: () => apiRequest('/api/meal-plans'),
    getSubscriptions: () => apiRequest('/api/meal-plans/subscriptions'),
    subscribeMealPlan: (payload) => apiRequest('/api/meal-plans/subscribe', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),
    getAttendanceLogs: () => apiRequest('/api/attendance'),
    logAttendance: (payload) => apiRequest('/api/attendance/check-in', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),

    // 2. Module 2: Menus & Dishes & MongoDB Metadata
    getMenus: () => apiRequest('/api/menus'),
    createMenu: (payload) => apiRequest('/api/menus', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),
    getMenuItems: () => apiRequest('/api/menus/items'),
    createMenuItem: (payload) => apiRequest('/api/menus/items', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),
    getDishMetadata: (itemId) => apiRequest(`/api/menus/items/${itemId}/metadata`),
    addDishReview: (itemId, payload) => apiRequest(`/api/menus/items/${itemId}/reviews`, {
        method: 'POST',
        body: JSON.stringify(payload)
    }),

    // 3. Module 3: Inventory & Suppliers & Purchases
    getIngredients: () => apiRequest('/api/inventory/ingredients'),
    createIngredient: (payload) => apiRequest('/api/inventory/ingredients', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),
    getSuppliers: () => apiRequest('/api/inventory/suppliers'),
    createSupplier: (payload) => apiRequest('/api/inventory/suppliers', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),
    getPurchases: () => apiRequest('/api/inventory/purchases'),
    createPurchaseOrder: (payload) => apiRequest('/api/inventory/purchases', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),
    receivePurchaseOrder: (poId) => apiRequest(`/api/inventory/purchases/${poId}/receive`, {
        method: 'PUT'
    }),

    // 4. Module 4: Food Preparation, Consumption & Waste Operations
    getPreparations: () => apiRequest('/api/operations/preparations'),
    // Mandatory Transaction & Trigger Challenge endpoint
    recordFoodPreparation: (payload) => apiRequest('/api/operations/preparations', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),
    recordConsumption: (payload) => apiRequest('/api/operations/consumption', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),
    recordFoodWaste: (payload) => apiRequest('/api/operations/waste', {
        method: 'POST',
        body: JSON.stringify(payload)
    }),
    getAuditLogs: () => apiRequest('/api/operations/audit-logs'),

    // 5. Module 5: Demand & Waste Analytics Dashboard
    getKpis: () => apiRequest('/api/analytics/kpis'),
    getDailyWaste: () => apiRequest('/api/analytics/daily-waste'),
    getTopWastedDishes: () => apiRequest('/api/analytics/top-wasted-dishes'),
    getPreparedVsConsumed: () => apiRequest('/api/analytics/prepared-vs-consumed'),
    getIngredientSurges: () => apiRequest('/api/analytics/ingredient-surges'),
    getDemandTrends: () => apiRequest('/api/analytics/demand-trends')
};

window.ApiService = ApiService;
window.UserSession = UserSession;
