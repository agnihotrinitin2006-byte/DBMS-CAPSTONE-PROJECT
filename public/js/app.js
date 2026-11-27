/**
 * Main Application Controller & UI Logic
 * Handles tab navigation, RBAC role-switching, forms, modal dialogs,
 * and live database rendering across all 5 modules.
 */

document.addEventListener('DOMContentLoaded', async () => {
    initNavigation();
    initRoleSwitcher();
    await checkSystemStatus();
    loadActiveTab('analytics');
    setupFormListeners();
});

// 1. Navigation & Tabs
function initNavigation() {
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.dataset.tab;
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
            const targetPane = document.getElementById(`pane-${target}`);
            if (targetPane) targetPane.classList.add('active');

            loadActiveTab(target);
        });
    });
}

// 2. Role Switcher & RBAC UI Adaptation
function initRoleSwitcher() {
    const roleSelect = document.getElementById('roleSelect');
    if (!roleSelect) return;

    roleSelect.value = UserSession.role;
    roleSelect.addEventListener('change', (e) => {
        UserSession.setRole(e.target.value);
        showNotification(`RBAC Role Switched to: ${e.target.value}`, 'info');
        applyRBACPermissions();
        // Reload current tab data with new role header
        const activeTab = document.querySelector('.tab-btn.active').dataset.tab;
        loadActiveTab(activeTab);
    });

    applyRBACPermissions();
}

function applyRBACPermissions() {
    const role = UserSession.role;
    const rbacBadge = document.getElementById('activeRoleBadge');
    if (rbacBadge) rbacBadge.textContent = role;

    // Show/hide or disable buttons based on role
    const staffOnly = document.querySelectorAll('.rbac-staff-only');
    const procOnly = document.querySelectorAll('.rbac-proc-only');
    const managerOnly = document.querySelectorAll('.rbac-manager-only');

    staffOnly.forEach(el => {
        el.style.display = (role === 'Staff' || role === 'Manager') ? '' : 'none';
    });

    procOnly.forEach(el => {
        el.style.display = (role === 'Procurement' || role === 'Manager') ? '' : 'none';
    });

    managerOnly.forEach(el => {
        el.style.display = (role === 'Manager') ? '' : 'none';
    });
}

// 3. System Connection Status Indicator
async function checkSystemStatus() {
    const pill = document.getElementById('dbStatusPill');
    const statusText = document.getElementById('dbStatusText');
    try {
        const res = await ApiService.getSystemStatus();
        if (res.relationalDatabase && res.relationalDatabase.connected) {
            pill.className = 'db-pill';
            statusText.textContent = 'MySQL 8.0 (Live)';
        } else {
            pill.className = 'db-pill fallback';
            statusText.textContent = 'Embedded DB (Active)';
        }
    } catch (e) {
        if (pill) {
            pill.className = 'db-pill fallback';
            statusText.textContent = 'Embedded DB (Active)';
        }
    }
}

// 4. Tab Dispatcher
async function loadActiveTab(tabName) {
    try {
        switch (tabName) {
            case 'analytics':
                await loadAnalyticsDashboard();
                break;
            case 'students':
                await loadStudentsAndAttendance();
                break;
            case 'menus':
                await loadMenusAndDishes();
                break;
            case 'inventory':
                await loadInventoryAndPurchases();
                break;
            case 'operations':
                await loadOperationsAndWaste();
                break;
            case 'audit':
                await loadAuditLogs();
                break;
        }
    } catch (err) {
        console.error(`Error loading tab [${tabName}]:`, err);
        showNotification(err.message || 'Failed to fetch tab records.', 'danger');
    }
}

// ============================================================================
// TAB 1: DEMAND & WASTE ANALYTICS DASHBOARD
// ============================================================================
async function loadAnalyticsDashboard() {
    // 1. Load Executive KPIs
    const kpiRes = await ApiService.getKpis();
    if (kpiRes.success && kpiRes.data) {
        const k = kpiRes.data;
        document.getElementById('kpiWasteIndex').textContent = `${k.system_wide_waste_index_percentage}%`;
        document.getElementById('kpiPrepared').textContent = k.total_kitchen_portions_cooked.toLocaleString();
        document.getElementById('kpiConsumed').textContent = k.total_portions_eaten.toLocaleString();
        document.getElementById('kpiWasted').textContent = k.total_portions_discarded.toLocaleString();
        document.getElementById('kpiWasteCost').textContent = `$${parseFloat(k.total_cost_of_waste_usd).toLocaleString()}`;
        document.getElementById('kpiAttendance').textContent = k.total_meals_served_to_students;
    }

    // 2. Load Daily Waste Trend & Chart
    const wasteRes = await ApiService.getDailyWaste();
    if (wasteRes.success) {
        ChartManager.initWasteTrend(wasteRes.data);
        renderDailyWasteTable(wasteRes.data);
    }

    // 3. Load Prepared vs Consumed Chart
    const prepVsConsRes = await ApiService.getPreparedVsConsumed();
    if (prepVsConsRes.success) {
        ChartManager.initPrepVsConsumed(prepVsConsRes.data);
    }

    // 4. Load Top Wasted Dishes
    const topWastedRes = await ApiService.getTopWastedDishes();
    if (topWastedRes.success) {
        ChartManager.initTopWasted(topWastedRes.data);
    }

    // 5. Load Rapid Ingredient Consumption Surges (LAG Window function)
    const surgesRes = await ApiService.getIngredientSurges();
    if (surgesRes.success) {
        ChartManager.initIngredientSurges(surgesRes.data);
        renderIngredientSurgesTable(surgesRes.data);
    }

    // 6. Load Weekly Demand Trends (CTE & Moving Avg)
    const demandRes = await ApiService.getDemandTrends();
    if (demandRes.success) {
        ChartManager.initWeeklyDemand(demandRes.data);
    }
}

function renderDailyWasteTable(data) {
    const tbody = document.getElementById('dailyWasteTableBody');
    if (!tbody) return;
    tbody.innerHTML = data.map(d => `
        <tr>
            <td><strong>${d.menu_date}</strong></td>
            <td><span class="badge badge-primary">${d.meal_type}</span></td>
            <td>${d.portions_prepared}</td>
            <td>${d.portions_consumed}</td>
            <td><strong class="text-danger">${d.portions_wasted}</strong></td>
            <td>${d.weight_wasted_kg} kg</td>
            <td>$${d.waste_cost.toFixed(2)}</td>
            <td><strong>${d.waste_percentage}%</strong></td>
            <td>
                <span class="badge ${d.waste_risk_status === 'HIGH ALERT' ? 'badge-danger' : (d.waste_risk_status === 'MODERATE' ? 'badge-warning' : 'badge-success')}">
                    ${d.waste_risk_status}
                </span>
            </td>
        </tr>
    `).join('');
}

function renderIngredientSurgesTable(data) {
    const tbody = document.getElementById('ingredientSurgeTableBody');
    if (!tbody) return;
    tbody.innerHTML = data.map(d => `
        <tr>
            <td><strong>${d.ingredient_name}</strong></td>
            <td><span class="badge badge-secondary">${d.category}</span></td>
            <td>${d.current_usage} ${d.unit_of_measure}</td>
            <td>${d.previous_session_qty_used} ${d.unit_of_measure}</td>
            <td><strong>+${d.usage_delta} ${d.unit_of_measure}</strong></td>
            <td><strong class="${d.percentage_surge >= 20 ? 'text-danger' : 'text-primary'}">+${d.percentage_surge}%</strong></td>
            <td>
                <span class="badge ${d.percentage_surge >= 20 ? 'badge-danger' : 'badge-success'}">
                    ${d.consumption_velocity_flag}
                </span>
            </td>
        </tr>
    `).join('');
}

// ============================================================================
// TAB 2: STUDENTS, MEAL PLANS & TURNSTILE ATTENDANCE
// ============================================================================
async function loadStudentsAndAttendance() {
    // 1. Populate Dropdowns for turnstile & subscription forms
    const [studentsRes, plansRes, subsRes, attRes, menusRes] = await Promise.all([
        ApiService.getStudents(),
        ApiService.getMealPlans(),
        ApiService.getSubscriptions(),
        ApiService.getAttendanceLogs(),
        ApiService.getMenus()
    ]);

    // Student select dropdowns
    const studentSelects = [document.getElementById('attStudentSelect'), document.getElementById('subStudentSelect')];
    studentSelects.forEach(sel => {
        if (!sel) return;
        sel.innerHTML = '<option value="">-- Choose Student --</option>' +
            studentsRes.data.map(s => `<option value="${s.student_id}">${s.full_name} (${s.student_id}) - ${s.department}</option>`).join('');
    });

    // Plan select dropdown
    const planSelect = document.getElementById('subPlanSelect');
    if (planSelect) {
        planSelect.innerHTML = '<option value="">-- Choose Meal Plan --</option>' +
            plansRes.data.map(p => `<option value="${p.plan_id}">${p.plan_name} (${p.meals_per_week} meals/wk - $${p.price_per_semester})</option>`).join('');
    }

    // Menu select dropdown
    const menuSelect = document.getElementById('attMenuSelect');
    if (menuSelect) {
        menuSelect.innerHTML = '<option value="">-- Choose Meal Service Menu --</option>' +
            menusRes.data.map(m => `<option value="${m.menu_id}">Menu #${m.menu_id}: ${m.menu_date} (${m.meal_type}) - ${m.theme_title}</option>`).join('');
    }

    // Render Subscriptions Table
    const subsTbody = document.getElementById('subscriptionsTableBody');
    if (subsTbody) {
        subsTbody.innerHTML = subsRes.data.map(s => `
            <tr>
                <td><strong>${s.student_id}</strong></td>
                <td>${s.full_name}</td>
                <td><span class="badge badge-primary">${s.plan_name}</span></td>
                <td>${s.semester}</td>
                <td><strong>${s.remaining_meals}</strong> meals</td>
                <td><span class="badge badge-success">${s.status}</span></td>
            </tr>
        `).join('');
    }

    // Render Attendance Table
    const attTbody = document.getElementById('attendanceTableBody');
    if (attTbody) {
        attTbody.innerHTML = attRes.data.map(a => `
            <tr>
                <td><strong>#${a.attendance_id}</strong></td>
                <td>${a.student_name} (${a.student_id})</td>
                <td>${a.menu_date} (${a.meal_type})</td>
                <td>${a.check_in_time}</td>
                <td><span class="badge badge-secondary">${a.verification_mode}</span></td>
                <td>${a.turnstile_gate}</td>
            </tr>
        `).join('');
    }
}

// ============================================================================
// TAB 3: MENUS & DISHES + MONGODB METADATA
// ============================================================================
async function loadMenusAndDishes() {
    const [menusRes, itemsRes] = await Promise.all([
        ApiService.getMenus(),
        ApiService.getMenuItems()
    ]);

    // Render Menus Table
    const menuTbody = document.getElementById('menusTableBody');
    if (menuTbody) {
        menuTbody.innerHTML = menusRes.data.map(m => `
            <tr>
                <td><strong>#${m.menu_id}</strong></td>
                <td>${m.menu_date}</td>
                <td><span class="badge badge-primary">${m.meal_type}</span></td>
                <td>${m.theme_title}</td>
                <td>${m.projected_diners} Diners</td>
                <td><span class="badge badge-success">${m.status}</span></td>
            </tr>
        `).join('');
    }

    // Render Dishes Catalog Table
    const itemsTbody = document.getElementById('dishesTableBody');
    if (itemsTbody) {
        itemsTbody.innerHTML = itemsRes.data.map(i => `
            <tr>
                <td><strong>#${i.item_id}</strong></td>
                <td><strong>${i.item_name}</strong></td>
                <td><span class="badge badge-secondary">${i.category}</span></td>
                <td><span class="badge badge-primary">${i.dietary_classification}</span></td>
                <td>${i.standard_portion_grams} g</td>
                <td>${i.calories_per_portion} kcal</td>
                <td>$${parseFloat(i.prep_cost_per_portion).toFixed(2)}</td>
                <td>
                    <button class="btn btn-outline btn-sm" onclick="openDishMetadataModal(${i.item_id})">
                        🍃 MongoDB Metadata & Reviews
                    </button>
                </td>
            </tr>
        `).join('');
    }
}

// Open MongoDB Semi-Structured Document Modal
window.openDishMetadataModal = async function(itemId) {
    const modal = document.getElementById('dishMetadataModal');
    const content = document.getElementById('modalContentBody');
    modal.style.display = 'flex';
    content.innerHTML = '<div style="text-align: center; padding: 2rem;">Loading document metadata from MongoDB...</div>';

    try {
        const res = await ApiService.getDishMetadata(itemId);
        const meta = res.data;

        content.innerHTML = `
            <div style="margin-bottom: 1.25rem;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                    <h3 style="font-size: 1.2rem; color: #1e293b;">${meta.dish_name}</h3>
                    <span class="badge badge-success" style="font-size: 0.85rem;">Sustainability: ${meta.sustainability_rating || 'A'}</span>
                </div>
                <div style="font-size: 0.8rem; color: #64748b; margin-bottom: 0.75rem;">
                    Source: <span class="badge badge-primary">${res.source}</span>
                </div>
                
                <div style="margin-bottom: 1rem;">
                    <strong style="font-size: 0.85rem; display: block; margin-bottom: 0.25rem;">Dietary Tags:</strong>
                    <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
                        ${(meta.dietary_tags || []).map(t => `<span class="badge badge-secondary">${t}</span>`).join('')}
                    </div>
                </div>

                <div style="margin-bottom: 1rem;">
                    <strong style="font-size: 0.85rem; display: block; margin-bottom: 0.25rem;">Known Allergens:</strong>
                    <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
                        ${(meta.allergens || []).length > 0 
                            ? meta.allergens.map(a => `<span class="badge badge-danger">${a}</span>`).join('') 
                            : '<span class="badge badge-success">No Major Allergens</span>'}
                    </div>
                </div>

                <div style="background: #f8fafc; padding: 1rem; border-radius: 6px; border: 1px solid #e2e8f0; margin-bottom: 1.25rem;">
                    <strong style="font-size: 0.85rem; color: #475569; display: block; margin-bottom: 0.25rem;">Chef Tasting & Culinary Notes:</strong>
                    <p style="font-size: 0.875rem; color: #1e293b; font-style: italic;">"${meta.chef_notes || 'Standard cafeteria recipe preparation.'}"</p>
                </div>

                <div style="margin-bottom: 1.25rem;">
                    <h4 style="font-size: 0.95rem; font-weight: 600; margin-bottom: 0.5rem;">Student Reviews (${meta.student_reviews ? meta.student_reviews.length : 0})</h4>
                    <div style="max-height: 180px; overflow-y: auto; display: flex; flex-direction: column; gap: 0.5rem;">
                        ${(meta.student_reviews || []).map(r => `
                            <div style="border-bottom: 1px solid #f1f5f9; padding-bottom: 0.4rem;">
                                <div style="display: flex; justify-content: space-between; font-size: 0.8rem;">
                                    <strong>${r.student_name}</strong>
                                    <span style="color: #f59e0b;">★ ${r.rating}/5</span>
                                </div>
                                <p style="font-size: 0.8rem; color: #334155; margin-top: 0.15rem;">${r.comment}</p>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <!-- Add Review Form -->
                <div style="background: #f1f5f9; padding: 1rem; border-radius: 6px;">
                    <h5 style="font-size: 0.85rem; font-weight: 600; margin-bottom: 0.5rem;">Submit Student Feedback Review</h5>
                    <form id="reviewForm" onsubmit="submitDishReview(event, ${itemId})">
                        <div style="display: flex; gap: 0.5rem; margin-bottom: 0.5rem;">
                            <input type="text" id="reviewStudentName" class="form-input" placeholder="Your Name" required style="flex: 2;">
                            <select id="reviewRating" class="form-select" required style="flex: 1;">
                                <option value="5">★ 5 (Excellent)</option>
                                <option value="4">★ 4 (Good)</option>
                                <option value="3">★ 3 (Average)</option>
                                <option value="2">★ 2 (Poor)</option>
                                <option value="1">★ 1 (Defective)</option>
                            </select>
                        </div>
                        <textarea id="reviewComment" class="form-textarea" placeholder="Share taste and portion feedback..." required rows="2" style="width: 100%; margin-bottom: 0.5rem;"></textarea>
                        <button type="submit" class="btn btn-primary btn-sm">Post Review to MongoDB</button>
                    </form>
                </div>
            </div>
        `;
    } catch (e) {
        content.innerHTML = `<div class="text-danger">Failed to load metadata: ${e.message}</div>`;
    }
};

window.closeDishMetadataModal = function() {
    document.getElementById('dishMetadataModal').style.display = 'none';
};

window.submitDishReview = async function(e, itemId) {
    e.preventDefault();
    const student_name = document.getElementById('reviewStudentName').value;
    const rating = document.getElementById('reviewRating').value;
    const comment = document.getElementById('reviewComment').value;

    try {
        await ApiService.addDishReview(itemId, { student_name, rating, comment });
        showNotification('Review appended to MongoDB semi-structured document!', 'success');
        openDishMetadataModal(itemId); // Refresh modal
    } catch (err) {
        showNotification(err.message || 'Failed to submit review.', 'danger');
    }
};

// ============================================================================
// TAB 4: INGREDIENT INVENTORY, SUPPLIERS & PURCHASES
// ============================================================================
async function loadInventoryAndPurchases() {
    const [ingRes, suppRes, poRes] = await Promise.all([
        ApiService.getIngredients(),
        ApiService.getSuppliers(),
        ApiService.getPurchases()
    ]);

    // Populate Purchase Order Form dropdowns
    const suppSelect = document.getElementById('poSupplierSelect');
    if (suppSelect) {
        suppSelect.innerHTML = '<option value="">-- Choose Supplier --</option>' +
            suppRes.data.map(s => `<option value="${s.supplier_id}">${s.supplier_name} (Rating: ${s.rating}★)</option>`).join('');
    }

    const ingSelect = document.getElementById('poIngredientSelect');
    if (ingSelect) {
        ingSelect.innerHTML = '<option value="">-- Choose Ingredient --</option>' +
            ingRes.data.map(i => `<option value="${i.ingredient_id}">${i.ingredient_name} (${i.current_stock_quantity} ${i.unit_of_measure} in stock)</option>`).join('');
    }

    // Render Ingredients Inventory Table
    const ingTbody = document.getElementById('inventoryTableBody');
    if (ingTbody) {
        ingTbody.innerHTML = ingRes.data.map(i => `
            <tr>
                <td><strong>#${i.ingredient_id}</strong></td>
                <td><strong>${i.ingredient_name}</strong></td>
                <td><span class="badge badge-secondary">${i.category}</span></td>
                <td><strong>${parseFloat(i.current_stock_quantity).toFixed(2)}</strong> ${i.unit_of_measure}</td>
                <td>${parseFloat(i.safety_threshold_quantity).toFixed(2)} ${i.unit_of_measure}</td>
                <td>$${parseFloat(i.standard_unit_cost).toFixed(2)}</td>
                <td>
                    <span class="badge ${i.is_low_stock ? 'badge-danger' : 'badge-success'}">
                        ${i.stock_status}
                    </span>
                </td>
            </tr>
        `).join('');
    }

    // Render Suppliers Table
    const suppTbody = document.getElementById('suppliersTableBody');
    if (suppTbody) {
        suppTbody.innerHTML = suppRes.data.map(s => `
            <tr>
                <td><strong>#${s.supplier_id}</strong></td>
                <td><strong>${s.supplier_name}</strong></td>
                <td>${s.contact_person}</td>
                <td>${s.email}</td>
                <td>${s.phone}</td>
                <td><strong style="color: #f59e0b;">★ ${s.rating}</strong></td>
                <td><span class="badge badge-success">${s.status}</span></td>
            </tr>
        `).join('');
    }

    // Render Purchases Table with "Receive PO" Trigger Demonstration
    const poTbody = document.getElementById('purchasesTableBody');
    if (poTbody) {
        poTbody.innerHTML = poRes.data.map(p => `
            <tr>
                <td><strong>${p.po_number}</strong></td>
                <td>${p.supplier_name}</td>
                <td>${p.ingredient_name}</td>
                <td><strong>${p.quantity_ordered}</strong> ${p.unit_of_measure}</td>
                <td>$${parseFloat(p.unit_price).toFixed(2)}</td>
                <td>$${parseFloat(p.total_cost).toFixed(2)}</td>
                <td>
                    <span class="badge ${p.order_status === 'Received' ? 'badge-success' : (p.order_status === 'Approved' ? 'badge-primary' : 'badge-warning')}">
                        ${p.order_status}
                    </span>
                </td>
                <td>
                    ${p.order_status !== 'Received' ? `
                        <button class="btn btn-success btn-sm rbac-proc-only" onclick="receivePurchaseOrder(${p.purchase_id})">
                            ⚡ Receive PO (Fire Trigger)
                        </button>
                    ` : '<span style="color: #10b981; font-weight: 600; font-size: 0.8rem;">✓ Delivered</span>'}
                </td>
            </tr>
        `).join('');
    }

    applyRBACPermissions();
}

window.receivePurchaseOrder = async function(poId) {
    try {
        const res = await ApiService.receivePurchaseOrder(poId);
        showNotification(res.message, 'success');
        await loadInventoryAndPurchases();
    } catch (err) {
        showNotification(err.message || 'Failed to receive purchase order.', 'danger');
    }
};

// ============================================================================
// TAB 5: FOOD PREPARATION, CONSUMPTION & WASTE OPERATIONS
// ============================================================================
async function loadOperationsAndWaste() {
    const [prepsRes, menusRes, itemsRes] = await Promise.all([
        ApiService.getPreparations(),
        ApiService.getMenus(),
        ApiService.getMenuItems()
    ]);

    // Populate Prep Form dropdowns
    const prepMenuSelect = document.getElementById('prepMenuSelect');
    if (prepMenuSelect) {
        prepMenuSelect.innerHTML = '<option value="">-- Choose Menu Event --</option>' +
            menusRes.data.map(m => `<option value="${m.menu_id}">Menu #${m.menu_id}: ${m.menu_date} (${m.meal_type})</option>`).join('');
    }

    const prepItemSelect = document.getElementById('prepItemSelect');
    if (prepItemSelect) {
        prepItemSelect.innerHTML = '<option value="">-- Choose Recipe Dish --</option>' +
            itemsRes.data.map(i => `<option value="${i.item_id}">${i.item_name} (${i.category})</option>`).join('');
    }

    // Populate Consumption & Waste Prep Batch Selects
    const consPrepSelect = document.getElementById('consPrepSelect');
    const wastePrepSelect = document.getElementById('wastePrepSelect');
    const prepOptions = '<option value="">-- Select Cooked Batch --</option>' +
        prepsRes.data.map(p => `<option value="${p.prep_id}">Batch #${p.prep_id}: ${p.item_name} (${p.prep_date} - ${p.portions_prepared} portions)</option>`).join('');

    if (consPrepSelect) consPrepSelect.innerHTML = prepOptions;
    if (wastePrepSelect) wastePrepSelect.innerHTML = prepOptions;

    // Render Preparations Table
    const prepsTbody = document.getElementById('preparationsTableBody');
    if (prepsTbody) {
        prepsTbody.innerHTML = prepsRes.data.map(p => `
            <tr>
                <td><strong>#${p.prep_id}</strong></td>
                <td>${p.prep_date}</td>
                <td><span class="badge badge-primary">${p.meal_type}</span></td>
                <td><strong>${p.item_name}</strong></td>
                <td>${p.portions_prepared}</td>
                <td><strong class="text-success">${p.portions_consumed}</strong></td>
                <td><strong class="text-danger">${p.portions_wasted}</strong></td>
                <td>$${parseFloat(p.waste_cost).toFixed(2)}</td>
                <td><span class="badge badge-success">${p.prep_status}</span></td>
            </tr>
        `).join('');
    }
}

// ============================================================================
// TAB 6: AUDIT LOGS
// ============================================================================
async function loadAuditLogs() {
    const logsRes = await ApiService.getAuditLogs();
    const tbody = document.getElementById('auditLogsTableBody');
    if (tbody) {
        tbody.innerHTML = logsRes.data.map(l => `
            <tr>
                <td><strong>#${l.log_id}</strong></td>
                <td><span class="badge badge-primary">${l.action_type}</span></td>
                <td>${l.table_affected}</td>
                <td>${l.record_id}</td>
                <td><code>${l.new_value || '-'}</code></td>
                <td><strong>${l.performed_by}</strong></td>
                <td>${l.created_at}</td>
            </tr>
        `).join('');
    }
}

// ============================================================================
// FORM SUBMISSION HANDLERS
// ============================================================================
function setupFormListeners() {
    // 1. Turnstile Check-In Form
    const attForm = document.getElementById('formLogAttendance');
    if (attForm) {
        attForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const student_id = document.getElementById('attStudentSelect').value;
            const menu_id = document.getElementById('attMenuSelect').value;
            const verification_mode = document.getElementById('attVerificationMode').value;
            try {
                const res = await ApiService.logAttendance({ student_id, menu_id, verification_mode });
                showNotification(res.message, 'success');
                loadStudentsAndAttendance();
            } catch (err) {
                showNotification(err.message, 'danger');
            }
        });
    }

    // 2. Meal Plan Subscription Form
    const subForm = document.getElementById('formSubscribePlan');
    if (subForm) {
        subForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const student_id = document.getElementById('subStudentSelect').value;
            const plan_id = document.getElementById('subPlanSelect').value;
            try {
                const res = await ApiService.subscribeMealPlan({ student_id, plan_id });
                showNotification(res.message, 'success');
                loadStudentsAndAttendance();
            } catch (err) {
                showNotification(err.message, 'danger');
            }
        });
    }

    // 3. Mandatory Transaction Challenge: Food Prep Form
    const prepForm = document.getElementById('formRecordFoodPrep');
    if (prepForm) {
        prepForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const menu_id = document.getElementById('prepMenuSelect').value;
            const item_id = document.getElementById('prepItemSelect').value;
            const prep_date = document.getElementById('prepDate').value;
            const portions_prepared = document.getElementById('prepPortions').value;

            try {
                const res = await ApiService.recordFoodPreparation({ menu_id, item_id, prep_date, portions_prepared });
                showNotification(`✅ ${res.message}`, 'success');
                loadOperationsAndWaste();
            } catch (err) {
                showNotification(`❌ ${err.message}`, 'danger');
            }
        });
    }

    // 4. Consumption Logging Form
    const consForm = document.getElementById('formRecordConsumption');
    if (consForm) {
        consForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const prep_id = document.getElementById('consPrepSelect').value;
            const portions_consumed = document.getElementById('consPortions').value;
            const notes = document.getElementById('consNotes').value;
            try {
                const res = await ApiService.recordConsumption({ prep_id, portions_consumed, notes });
                showNotification(res.message, 'success');
                loadOperationsAndWaste();
            } catch (err) {
                showNotification(err.message, 'danger');
            }
        });
    }

    // 5. Food Waste Logging Form
    const wasteForm = document.getElementById('formRecordWaste');
    if (wasteForm) {
        wasteForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const prep_id = document.getElementById('wastePrepSelect').value;
            const portions_wasted = document.getElementById('wastePortions').value;
            const waste_reason = document.getElementById('wasteReasonSelect').value;
            const disposal_destination = document.getElementById('wasteDisposalSelect').value;
            try {
                const res = await ApiService.recordFoodWaste({ prep_id, portions_wasted, waste_reason, disposal_destination });
                showNotification(res.message, 'success');
                loadOperationsAndWaste();
            } catch (err) {
                showNotification(err.message, 'danger');
            }
        });
    }

    // 6. Purchase Order Form
    const poForm = document.getElementById('formCreatePO');
    if (poForm) {
        poForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const supplier_id = document.getElementById('poSupplierSelect').value;
            const ingredient_id = document.getElementById('poIngredientSelect').value;
            const quantity_ordered = document.getElementById('poQuantity').value;
            const unit_price = document.getElementById('poUnitPrice').value;
            try {
                const res = await ApiService.createPurchaseOrder({ supplier_id, ingredient_id, quantity_ordered, unit_price });
                showNotification(res.message, 'success');
                loadInventoryAndPurchases();
            } catch (err) {
                showNotification(err.message, 'danger');
            }
        });
    }
}

// Mandatory Transaction Challenge: Instant Simulation Buttons
window.simulateInsufficientStockPrep = async function() {
    // Attempts to prepare 5,000 portions of Chicken Tikka Masala, which drastically exceeds warehouse stock
    showNotification('Testing Transaction Challenge: Requesting 5,000 portions of Chicken Tikka Masala...', 'info');
    try {
        await ApiService.recordFoodPreparation({
            menu_id: 11,
            item_id: 1, // Chicken Tikka Masala
            portions_prepared: 5000,
            prep_date: new Date().toISOString().slice(0, 10)
        });
    } catch (err) {
        // Expected complete rollback
        showNotification(`🛑 ROLLBACK DEMONSTRATION: ${err.message}`, 'danger');
    }
};

window.simulateValidPrep = async function() {
    // Normal valid preparation of 30 portions
    try {
        const res = await ApiService.recordFoodPreparation({
            menu_id: 11,
            item_id: 1,
            portions_prepared: 30,
            prep_date: new Date().toISOString().slice(0, 10)
        });
        showNotification(`🎉 TRANSACTION COMMIT DEMO: ${res.message}`, 'success');
        loadOperationsAndWaste();
    } catch (err) {
        showNotification(err.message, 'danger');
    }
};

// UI Notification Helper
function showNotification(msg, type = 'info') {
    const alertBox = document.getElementById('globalAlertBox');
    if (!alertBox) return;

    alertBox.className = `alert-box ${type}`;
    alertBox.textContent = msg;
    alertBox.style.display = 'block';

    clearTimeout(alertBox.timeoutId);
    alertBox.timeoutId = setTimeout(() => {
        alertBox.style.display = 'none';
    }, 6000);
}
