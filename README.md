# 🍱 University Cafeteria Food Demand & Waste Management System
> **DBMS Capstone Project** | Full-Stack Web Application, Relational DBMS (3NF/BCNF), Star Schema OLAP & MongoDB Atlas Extension.

---

## 📌 1. Project Overview & Architecture
The **University Cafeteria Food Demand & Waste Management System** is an end-to-end operational and analytical platform designed to solve food supply chain inefficiencies in higher education dining halls. The system unifies:
- **Menu Planning & Recipes:** Meal scheduling across breakfast, lunch, and dinner with precise ingredient bills of materials (BOM).
- **Meal Attendance & Demand:** Real-time student turnstile swiping (RFID, QR, NFC) tracking meal plan deductions and preventing unauthorized check-ins.
- **Inventory & Supplier Procurement:** Safety stock threshold alerting, vendor rating metrics, and purchase order tracking.
- **Production Runs & Waste Tracking:** Kitchen food preparation batches, plate waste vs. over-preparation tracking, weight discarded (kg), and financial loss calculations.
- **Analytics & OLAP:** Window functions (`RANK`, `DENSE_RANK`, `LAG`), Common Table Expressions (CTEs), rolling averages, and a Star Schema Data Warehouse.

### Tech Stack
| Component | Technology | Description |
| :--- | :--- | :--- |
| **Frontend** | Vanilla JS (ES6+), HTML5, Responsive CSS, Chart.js | Single Page Dashboard with role switcher, real-time KPI cards, and modals |
| **Backend** | Node.js, Express.js | Modular RESTful API architecture with RBAC middleware |
| **Primary Relational DB** | MySQL 8.0+ / PostgreSQL 14+ | 3NF/BCNF normalized relational schema, constraints, triggers, stored procedures |
| **OLAP Star Schema** | Fact & Dimension Tables | Multi-dimensional reporting (`FACT_MEAL_WASTE`, `DIM_DATE`, `DIM_DISH`, etc.) |
| **Document NoSQL** | MongoDB Atlas / Mongoose | Semi-structured dish metadata (allergens, chef notes, student feedback reviews) |
| **ETL Pipeline** | JavaScript (`etl_pipeline.js`) & Python (`etl_pipeline.py`) | Automated batch extraction, dimension mapping, and fact loading |

---

## 🗄️ 2. Database Schema (3NF / BCNF)
The relational schema adheres to Third Normal Form (3NF) and Boyce-Codd Normal Form (BCNF), eliminating update, insertion, and deletion anomalies.

```mermaid
erDiagram
    STUDENT ||--o{ STUDENT_PLAN_SUBSCRIPTION : holds
    MEAL_PLAN ||--o{ STUDENT_PLAN_SUBSCRIPTION : defines
    STUDENT ||--o{ MEAL_ATTENDANCE : logs
    MENU ||--o{ MEAL_ATTENDANCE : validates
    MENU ||--|{ MENU_SCHEDULE : schedules
    MENU_ITEM ||--|{ MENU_SCHEDULE : contains
    MENU_ITEM ||--|{ RECIPE_INGREDIENT : requires
    INGREDIENT ||--|{ RECIPE_INGREDIENT : used_in
    SUPPLIER ||--o{ PURCHASE : fulfills
    INGREDIENT ||--o{ PURCHASE : replenished_by
    MENU ||--o{ FOOD_PREPARATION : cooks_for
    MENU_ITEM ||--o{ FOOD_PREPARATION : prepared_as
    FOOD_PREPARATION ||--|| CONSUMPTION : consumed_as
    FOOD_PREPARATION ||--o| FOOD_WASTE : discarded_as
    FOOD_PREPARATION ||--o{ AUDIT_LOG : tracks
```

### Core Relational Tables
1. `STUDENT` (`student_id` PK, name, email, department, dietary preference, status)
2. `MEAL_PLAN` (`plan_id` PK, name, tier, meals per week, price per semester)
3. `STUDENT_PLAN_SUBSCRIPTION` (`subscription_id` PK, `student_id` FK, `plan_id` FK, semester, remaining meals)
4. `MENU` (`menu_id` PK, `menu_date`, `meal_type`, theme title, projected diners, status)
5. `MENU_ITEM` (`item_id` PK, item name, category, portion grams, calories, unit prep cost)
6. `MENU_SCHEDULE` (**Composite PK:** `menu_id`, `item_id`, planned portions)
7. `MEAL_ATTENDANCE` (`attendance_id` PK, **Candidate Key:** `student_id` + `menu_id`, timestamp, turnstile gate)
8. `INGREDIENT` (`ingredient_id` PK, name, category, current stock, threshold, unit cost)
9. `RECIPE_INGREDIENT` (**Composite PK:** `item_id`, `ingredient_id`, quantity required, prep loss factor)
10. `SUPPLIER` (`supplier_id` PK, name, contact person, phone, email, rating, status)
11. `PURCHASE` (`purchase_id` PK, PO number, `supplier_id` FK, `ingredient_id` FK, quantity, status)
12. `FOOD_PREPARATION` (`prep_id` PK, `menu_id` FK, `item_id` FK, date, portions prepared, status)
13. `CONSUMPTION` (`consumption_id` PK, `prep_id` FK UNIQUE, portions consumed, notes)
14. `FOOD_WASTE` (`waste_id` PK, `prep_id` FK UNIQUE, portions wasted, weight kg, reason, cost, disposal method)
15. `AUDIT_LOG` (`log_id` PK, action type, table affected, record ID, old value, new value, timestamp)

---

## 🔒 3. Role-Based Access Control (RBAC) & Privileges
The system enforces database-level and application-level role restrictions across four roles:

| Role | Permitted Actions & Database Privileges |
| :--- | :--- |
| **🎓 Student** | Read menus and dishes, view own meal plan balance, check in at turnstiles. (`SELECT ON MENU`, `MENU_ITEM`, `MEAL_PLAN`; `INSERT ON MEAL_ATTENDANCE`). |
| **🍳 Cafeteria Staff** | Record food preparation runs, log consumption numbers, log food waste. Execute stored procedures. (`SELECT`, `INSERT`, `UPDATE ON FOOD_PREPARATION`, `CONSUMPTION`, `FOOD_WASTE`). |
| **📦 Procurement Staff** | Manage raw ingredient inventory, evaluate suppliers, issue and receive purchase orders. (`SELECT`, `INSERT`, `UPDATE ON INGREDIENT`, `SUPPLIER`, `PURCHASE`). |
| **👑 Manager & Admin** | Full privileges across all tables, procedures, views, audit logs, and analytical dashboards. (`ALL PRIVILEGES`). |

---

## ⚡ 4. Mandatory Transaction & Trigger Challenge
### The Problem
During peak meal prep, kitchen staff must not cook dishes if the required ingredients are not in stock. Partial updates or unrecorded shortages corrupt stock levels.

### The Solution: Atomic Transaction with SAVEPOINT & Automatic Rollback
Stored procedure: `sp_PrepareFoodWithInventoryDeduction`:
1. Opens cursor over `RECIPE_INGREDIENT` joined with `INGREDIENT`.
2. Computes `total_needed = quantity_required * portions * prep_loss_factor`.
3. If `current_stock_quantity < total_needed`:
   - Instantly executes `ROLLBACK`.
   - Returns code `INSUFFICIENT_STOCK` with an informative message.
4. If sufficient:
   - Sets `SAVEPOINT prep_checkpoint_inventory`.
   - Inserts `FOOD_PREPARATION` record.
   - Updates `INGREDIENT.current_stock_quantity`.
   - Writes to `AUDIT_LOG`.
   - Issues `COMMIT`.

### Triggers
1. `trg_after_purchase_received`: When a purchase order transitions to `Received`, automatically adds the ordered quantity to `INGREDIENT.current_stock_quantity` and logs the event to `AUDIT_LOG`.
2. `trg_after_food_waste_logged`: Automatically writes every logged waste incident into `AUDIT_LOG`.

---

## 📊 5. Advanced SQL Queries & Views
Located in `database/advanced_queries.sql`:
1. **Daily Food-Waste Percentage:** `(SUM(portions_wasted) * 100.0) / NULLIF(SUM(portions_prepared), 0)` alongside financial loss.
2. **Top Wasted Dishes (Window Functions):** Uses `RANK() OVER (ORDER BY cumulative_wasted DESC)` and `DENSE_RANK() OVER (PARTITION BY category ORDER BY overall_waste_ratio_pct DESC)`.
3. **Prepared vs. Consumed Quantities:** Calculates surplus/deficit variance and kitchen forecasting yield.
4. **Rapid Ingredient Consumption Surge:** Uses `LAG(total_qty_used, 1) OVER (PARTITION BY ingredient_id ORDER BY prep_date)` to detect consumption spikes $\ge 20\%$.
5. **Weekly Demand Trends (CTE & Rolling Averages):** Uses Common Table Expressions and `AVG(daily_consumed_portions) OVER (ORDER BY menu_date ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)`.
6. **Executive Views:** `vw_daily_cafeteria_kpis`, `vw_top_wasted_dishes`, `vw_prepared_vs_consumed`, and `vw_daily_waste_percentage`.

---

## 🌟 6. Star Schema & ETL Pipeline
### Dimensional Model
- **Fact Table:** `FACT_MEAL_WASTE` (`portions_prepared`, `portions_consumed`, `portions_wasted`, `weight_wasted_kg`, `waste_cost_usd`, `prep_cost_usd`, `waste_percentage`)
- **Dimensions:**
  - `DIM_DATE` (`date_key` YYYYMMDD, `day_name`, `is_weekend`, `academic_semester`, etc.)
  - `DIM_DISH` (`dish_key`, `dish_name`, `category`, `calories`, `prep_cost`)
  - `DIM_MEAL_TYPE` (`meal_type_key`, `meal_type_name`, `service_window`, `is_peak_meal`)
  - `DIM_WASTE_REASON` (`reason_key`, `reason_name`, `preventability_class`)

### Running the ETL
Extracts from operational OLTP tables, performs surrogate key lookups and ratio calculations, and loads the data into the Star Schema:
```bash
# JavaScript ETL Pipeline
npm run etl

# Python ETL Pipeline (Alternative)
npm run etl:python
```

---

## 🍃 7. MongoDB Atlas Semi-Structured Menu Extension
Stores flexible, document-oriented metadata that doesn't fit neatly into rigid relational columns:
- **Dietary Tags:** `["Halal Certified", "High Protein", "Gluten-Free Rice"]`
- **Known Allergens:** `["Dairy (Heavy Cream)", "Trace Nut Processing"]`
- **Chef Tasting Notes:** Markdown/prose tasting notes and cooking instructions.
- **Sustainability Score:** Carbon footprint grade (`A+`, `A`, `B`, `C`).
- **Student Feedback Reviews:** Embedded array of customer feedback documents.

---

## 🚀 8. Quickstart & Run Instructions

### Step 1: Install Dependencies
```bash
cd "c:\DBMS CAPSTONE PROJEECT"
npm install
```

### Step 2: Configure Environment
Copy `.env.example` to `.env` (already configured with local defaults):
```bash
# Relational Database Settings
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=cafeteria_management_db

# Optional MongoDB Atlas URI
MONGODB_URI=
```

### Step 3: Run Database Diagnostics Test
Verify database connectivity at any time:
```bash
npm run test-db
```
*(Notice: If MySQL or MongoDB is not running locally, the application automatically switches to its embedded zero-config data engine, allowing 100% of features to be reviewed immediately without server errors!)*

### Step 4: Import SQL Scripts (Optional for Live MySQL / PostgreSQL)
If running against a live MySQL server:
```bash
mysql -u root -p < database/schema_mysql.sql
mysql -u root -p < database/seed_data.sql
mysql -u root -p < database/star_schema_and_etl.sql
```
Or for PostgreSQL:
```bash
psql -U postgres -d cafeteria_management_db -f database/schema_postgres.sql
```

### Step 5: Start Web Application
```bash
npm start
```
Open your browser and navigate to:
👉 **`http://localhost:5000`**

---

## 🧪 9. Automated Test Verification
Run the automated end-to-end integration test suite:
```bash
node test_routes.js
```
Expected output:
- `GET /api/system/status` -> 200 OK
- `GET /api/analytics/kpis` -> 200 OK
- `GET /api/menus/items/1/metadata` -> 200 OK (MongoDB document)
- `POST /api/operations/preparations` (5,000 portions) -> 400 Bad Request (Atomic Rollback Verified)
- `POST /api/operations/preparations` (10 portions) -> 201 Created (Atomic Commit Verified)
- `PUT /api/inventory/purchases/3/receive` -> 200 OK (Trigger Verified)
- `POST /api/operations/preparations` with `Student` role -> 403 Forbidden (RBAC Verified)
