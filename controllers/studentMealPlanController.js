/**
 * Controller: Student & Meal Plan Management & Turnstile Attendance
 * Handles student profiles, meal plan subscriptions, and turnstile check-ins.
 */

const db = require('../config/db');

// 1. Get all enrolled students
async function getStudents(req, res) {
    try {
        const students = await db.query('SELECT * FROM STUDENT ORDER BY full_name ASC');
        res.json({ success: true, count: students.length, data: students });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 2. Get all meal plans
async function getMealPlans(req, res) {
    try {
        const plans = await db.query('SELECT * FROM MEAL_PLAN WHERE is_active = TRUE');
        res.json({ success: true, count: plans.length, data: plans });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 3. Get active student plan subscriptions
async function getSubscriptions(req, res) {
    try {
        const subscriptions = await db.query(`
            SELECT sps.*, s.full_name, s.email, s.dietary_preference, mp.plan_name, mp.plan_tier
            FROM STUDENT_PLAN_SUBSCRIPTION sps
            JOIN STUDENT s ON sps.student_id = s.student_id
            JOIN MEAL_PLAN mp ON sps.plan_id = mp.plan_id
            ORDER BY sps.enrolled_at DESC
        `);
        res.json({ success: true, count: subscriptions.length, data: subscriptions });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 4. Enroll / Subscribe Student to a Meal Plan
async function subscribeMealPlan(req, res) {
    const { student_id, plan_id, semester } = req.body;
    if (!student_id || !plan_id) {
        return res.status(400).json({ success: false, message: 'student_id and plan_id are required.' });
    }

    const targetSemester = semester || 'Fall 2026';

    try {
        if (await db.ensureConnection()) {
            const students = await db.query('SELECT * FROM STUDENT WHERE student_id = ?', [student_id]);
            const plans = await db.query('SELECT * FROM MEAL_PLAN WHERE plan_id = ?', [plan_id]);
            if (students.length === 0 || plans.length === 0) {
                return res.status(404).json({ success: false, message: 'Student or Meal Plan not found.' });
            }

            const student = students[0];
            const plan = plans[0];
            const remainingMeals = plan.meals_per_week * 16;

            let insertResult;
            try {
                insertResult = await db.query(`
                    INSERT INTO STUDENT_PLAN_SUBSCRIPTION
                        (student_id, plan_id, semester, start_date, end_date, remaining_meals, status)
                    VALUES (?, ?, ?, '2026-08-25', '2026-12-20', ?, 'Active')
                `, [student_id, plan_id, targetSemester, remainingMeals]);
            } catch (err) {
                if (err.code === 'ER_DUP_ENTRY') {
                    return res.status(409).json({
                        success: false,
                        statusCode: 'DUPLICATE_SUBSCRIPTION',
                        message: `Student [${student.full_name}] already has a meal plan subscription for ${targetSemester}.`
                    });
                }
                throw err;
            }

            const subId = insertResult.insertId;
            await db.query(`
                INSERT INTO AUDIT_LOG (action_type, table_affected, record_id, old_value, new_value, performed_by)
                VALUES ('MEAL_PLAN_SUBSCRIPTION', 'STUDENT_PLAN_SUBSCRIPTION', ?, NULL, ?, ?)
            `, [String(subId), JSON.stringify({ student_id, plan_id, semester: targetSemester }), req.user ? req.user.role : 'STUDENT']);

            const [newSub] = await db.query('SELECT * FROM STUDENT_PLAN_SUBSCRIPTION WHERE subscription_id = ?', [subId]);

            return res.status(201).json({
                success: true,
                message: `Student [${student.full_name}] subscribed to [${plan.plan_name}] for ${targetSemester}.`,
                data: newSub
            });
        }

        // In-memory fallback
        const student = db.mockStore.STUDENT.find(s => s.student_id === student_id);
        const plan = db.mockStore.MEAL_PLAN.find(p => p.plan_id === plan_id);
        if (!student || !plan) {
            return res.status(404).json({ success: false, message: 'Student or Meal Plan not found.' });
        }

        const newSub = {
            subscription_id: db.mockStore.STUDENT_PLAN_SUBSCRIPTION.length + 1,
            student_id,
            plan_id,
            semester: targetSemester,
            start_date: '2026-08-25',
            end_date: '2026-12-20',
            remaining_meals: plan.meals_per_week * 16,
            status: 'Active'
        };
        db.mockStore.STUDENT_PLAN_SUBSCRIPTION.push(newSub);

        db.mockStore.AUDIT_LOG.push({
            log_id: db.mockStore.AUDIT_LOG.length + 1,
            action_type: 'MEAL_PLAN_SUBSCRIPTION',
            table_affected: 'STUDENT_PLAN_SUBSCRIPTION',
            record_id: String(newSub.subscription_id),
            old_value: null,
            new_value: JSON.stringify({ student_id, plan_id }),
            performed_by: req.user ? req.user.role : 'STUDENT',
            created_at: new Date().toISOString().replace('T', ' ').slice(0, 19)
        });

        res.status(201).json({
            success: true,
            message: `Student [${student.full_name}] subscribed to [${plan.plan_name}] for ${newSub.semester}.`,
            data: newSub
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 5. Get Turnstile Attendance Records
async function getAttendanceLogs(req, res) {
    try {
        const attendance = await db.query(`
            SELECT ma.*, s.full_name AS student_name, m.menu_date, m.meal_type
            FROM MEAL_ATTENDANCE ma
            JOIN STUDENT s ON ma.student_id = s.student_id
            JOIN MENU m ON ma.menu_id = m.menu_id
            ORDER BY ma.check_in_time DESC
        `);
        res.json({ success: true, count: attendance.length, data: attendance });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// 6. Log Turnstile Attendance (Student Check-in)
async function logMealAttendance(req, res) {
    const { student_id, menu_id, verification_mode, turnstile_gate } = req.body;
    if (!student_id || !menu_id) {
        return res.status(400).json({ success: false, message: 'student_id and menu_id are required.' });
    }

    const parsedMenuId = parseInt(menu_id, 10);
    const mode = verification_mode || 'RFID_Card';
    const gate = turnstile_gate || 'North_Gate_1';

    try {
        const conn = await db.getConnection();
        if (conn) {
            try {
                await conn.beginTransaction();

                const [existing] = await conn.query(
                    'SELECT attendance_id FROM MEAL_ATTENDANCE WHERE student_id = ? AND menu_id = ?',
                    [student_id, parsedMenuId]
                );
                if (existing.length > 0) {
                    await conn.rollback();
                    return res.status(409).json({
                        success: false,
                        statusCode: 'DUPLICATE_CHECK_IN',
                        message: `Turnstile Check-In Denied: Student [${student_id}] has already checked into Menu #${parsedMenuId} today!`
                    });
                }

                const [students] = await conn.query('SELECT full_name FROM STUDENT WHERE student_id = ?', [student_id]);
                if (students.length === 0) {
                    await conn.rollback();
                    return res.status(404).json({ success: false, message: `Student [${student_id}] not found.` });
                }

                const [menus] = await conn.query('SELECT menu_id FROM MENU WHERE menu_id = ?', [parsedMenuId]);
                if (menus.length === 0) {
                    await conn.rollback();
                    return res.status(404).json({ success: false, message: `Menu #${parsedMenuId} not found.` });
                }

                const [subs] = await conn.query(
                    `SELECT subscription_id, remaining_meals FROM STUDENT_PLAN_SUBSCRIPTION
                     WHERE student_id = ? AND status = 'Active'
                     ORDER BY subscription_id DESC LIMIT 1 FOR UPDATE`,
                    [student_id]
                );

                let remainingMeals = 'N/A';
                if (subs.length > 0 && subs[0].remaining_meals > 0) {
                    remainingMeals = subs[0].remaining_meals - 1;
                    await conn.query(
                        'UPDATE STUDENT_PLAN_SUBSCRIPTION SET remaining_meals = ? WHERE subscription_id = ?',
                        [remainingMeals, subs[0].subscription_id]
                    );
                } else if (subs.length > 0) {
                    remainingMeals = subs[0].remaining_meals;
                }

                const [insertResult] = await conn.query(
                    `INSERT INTO MEAL_ATTENDANCE (student_id, menu_id, verification_mode, turnstile_gate)
                     VALUES (?, ?, ?, ?)`,
                    [student_id, parsedMenuId, mode, gate]
                );

                const [rows] = await conn.query(
                    'SELECT * FROM MEAL_ATTENDANCE WHERE attendance_id = ?',
                    [insertResult.insertId]
                );

                await conn.commit();

                return res.status(201).json({
                    success: true,
                    message: `Check-in Verified: Welcome, ${students[0].full_name}! Turnstile access granted.`,
                    remainingMeals,
                    data: rows[0]
                });
            } catch (err) {
                await conn.rollback();
                if (err.code === 'ER_DUP_ENTRY') {
                    return res.status(409).json({
                        success: false,
                        statusCode: 'DUPLICATE_CHECK_IN',
                        message: `Turnstile Check-In Denied: Student [${student_id}] has already checked into Menu #${parsedMenuId} today!`
                    });
                }
                throw err;
            } finally {
                conn.release();
            }
        }

        // In-memory fallback
        const existing = db.mockStore.MEAL_ATTENDANCE.find(
            a => a.student_id === student_id && a.menu_id === parsedMenuId
        );

        if (existing) {
            return res.status(409).json({
                success: false,
                statusCode: 'DUPLICATE_CHECK_IN',
                message: `Turnstile Check-In Denied: Student [${student_id}] has already checked into Menu #${parsedMenuId} today!`
            });
        }

        const sub = db.mockStore.STUDENT_PLAN_SUBSCRIPTION.find(
            s => s.student_id === student_id && s.status === 'Active'
        );
        if (sub && sub.remaining_meals > 0) {
            sub.remaining_meals -= 1;
        }

        const newAttendance = {
            attendance_id: db.mockStore.MEAL_ATTENDANCE.length + 1,
            student_id,
            menu_id: parsedMenuId,
            check_in_time: new Date().toISOString().replace('T', ' ').slice(0, 19),
            verification_mode: mode,
            turnstile_gate: gate
        };
        db.mockStore.MEAL_ATTENDANCE.push(newAttendance);

        const student = db.mockStore.STUDENT.find(s => s.student_id === student_id);

        res.status(201).json({
            success: true,
            message: `Check-in Verified: Welcome, ${student ? student.full_name : student_id}! Turnstile access granted.`,
            remainingMeals: sub ? sub.remaining_meals : 'N/A',
            data: newAttendance
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    getStudents,
    getMealPlans,
    getSubscriptions,
    subscribeMealPlan,
    getAttendanceLogs,
    logMealAttendance
};
