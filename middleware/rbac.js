/**
 * Role-Based Access Control (RBAC) Middleware
 * Enforces database privileges and route authorizations for:
 * 1. STUDENT
 * 2. STAFF (Cafeteria Kitchen Staff)
 * 3. PROCUREMENT (Supply Chain & Inventory Staff)
 * 4. MANAGER / ADMIN (Full Privileges)
 */

const ROLES = {
    STUDENT: 'Student',
    STAFF: 'Staff',
    PROCUREMENT: 'Procurement',
    MANAGER: 'Manager'
};

// Role hierarchy / privilege mapping
const PERMISSIONS = {
    VIEW_MENUS: [ROLES.STUDENT, ROLES.STAFF, ROLES.PROCUREMENT, ROLES.MANAGER],
    MANAGE_MEAL_PLAN: [ROLES.STUDENT, ROLES.MANAGER],
    LOG_ATTENDANCE: [ROLES.STUDENT, ROLES.STAFF, ROLES.MANAGER],
    RECORD_FOOD_PREP: [ROLES.STAFF, ROLES.MANAGER],
    RECORD_CONSUMPTION: [ROLES.STAFF, ROLES.MANAGER],
    RECORD_FOOD_WASTE: [ROLES.STAFF, ROLES.MANAGER],
    MANAGE_INVENTORY: [ROLES.PROCUREMENT, ROLES.STAFF, ROLES.MANAGER],
    MANAGE_SUPPLIERS: [ROLES.PROCUREMENT, ROLES.MANAGER],
    MANAGE_PURCHASES: [ROLES.PROCUREMENT, ROLES.MANAGER],
    VIEW_ANALYTICS: [ROLES.MANAGER],
    VIEW_AUDIT_LOGS: [ROLES.MANAGER]
};

function checkRole(allowedRoles = []) {
    return (req, res, next) => {
        // Retrieve current active role from header, query param, or default to Manager for testing
        const clientRole = req.headers['x-user-role'] || req.query.role || req.body.active_role || ROLES.MANAGER;

        // Check if role is allowed
        const hasAccess = allowedRoles.some(r => r.toLowerCase() === clientRole.toLowerCase());

        if (!hasAccess) {
            return res.status(403).json({
                success: false,
                statusCode: 'RBAC_ACCESS_DENIED',
                message: `Access Denied: Current role [${clientRole}] lacks authorization for this endpoint. Required role: [${allowedRoles.join(', ')}].`,
                requiredRoles: allowedRoles,
                currentRole: clientRole
            });
        }

        req.user = {
            role: clientRole,
            userId: req.headers['x-user-id'] || 'USER_CURRENT'
        };

        next();
    };
}

module.exports = {
    ROLES,
    PERMISSIONS,
    checkRole
};
