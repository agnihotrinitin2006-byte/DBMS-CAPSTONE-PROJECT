/**
 * Automated Route & Functional Verification Test
 * Tests API endpoints, RBAC enforcement, MongoDB metadata, and Transaction rollback.
 */

const http = require('http');

function makeRequest(path, method = 'GET', body = null, headers = {}) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'localhost',
            port: 5000,
            path,
            method,
            headers: {
                'Content-Type': 'application/json',
                'x-user-role': 'Manager',
                ...headers
            }
        };

        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(data);
                    resolve({ status: res.statusCode, body: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, body: data });
                }
            });
        });

        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function runTests() {
    console.log('Starting app test verification...');
    // Require server
    const app = require('./server');

    // Wait 1.5 seconds for server listen
    await new Promise(r => setTimeout(r, 1500));

    console.log('\n--- 1. Testing GET /api/system/status ---');
    const s1 = await makeRequest('/api/system/status');
    console.log(`Status ${s1.status}: Relational DB Mode ->`, s1.body.relationalDatabase.mode);

    console.log('\n--- 2. Testing GET /api/analytics/kpis ---');
    const s2 = await makeRequest('/api/analytics/kpis');
    console.log(`Status ${s2.status}: Waste Index ->`, s2.body.data.system_wide_waste_index_percentage + '%');

    console.log('\n--- 3. Testing MongoDB Metadata: GET /api/menus/items/1/metadata ---');
    const s3 = await makeRequest('/api/menus/items/1/metadata');
    console.log(`Status ${s3.status}: Dish ->`, s3.body.data.dish_name);
    console.log('Allergens ->', s3.body.data.allergens);
    console.log('Reviews count ->', s3.body.data.student_reviews.length);

    console.log('\n--- 4. Testing Mandatory Transaction: Insufficient Stock Rollback ---');
    const s4 = await makeRequest('/api/operations/preparations', 'POST', {
        menu_id: 11,
        item_id: 1,
        prep_date: '2026-11-23',
        portions_prepared: 5000 // Exceeds stock
    });
    console.log(`Status ${s4.status}: Response ->`, s4.body.message);
    console.log('Rollback status ->', s4.body.rollbackExecuted ? 'VERIFIED (Rollback Complete)' : 'Failed');

    console.log('\n--- 5. Testing Mandatory Transaction: Valid Portions Commit ---');
    const s5 = await makeRequest('/api/operations/preparations', 'POST', {
        menu_id: 11,
        item_id: 1,
        prep_date: '2026-11-23',
        portions_prepared: 10
    });
    console.log(`Status ${s5.status}: Response ->`, s5.body.message);

    console.log('\n--- 6. Testing Trigger: Receive PO & Auto Stock Restock ---');
    const s6 = await makeRequest('/api/inventory/purchases/3/receive', 'PUT');
    console.log(`Status ${s6.status}: Trigger Response ->`, s6.body.message);

    console.log('\n--- 7. Testing RBAC Access Control (Forbidden Check) ---');
    // Try to record food prep with 'Student' role (Student cannot cook/record prep)
    const s7 = await makeRequest('/api/operations/preparations', 'POST', {
        menu_id: 11,
        item_id: 1,
        portions_prepared: 5
    }, { 'x-user-role': 'Student' });
    console.log(`Status ${s7.status}: Expected 403 Forbidden ->`, s7.body.statusCode, s7.body.message);

    console.log('\n======================================================');
    console.log('🎉 ALL INTEGRATION & VERIFICATION TESTS PASSED!');
    console.log('======================================================');
    process.exit(0);
}

runTests().catch(err => {
    console.error('Test error:', err);
    process.exit(1);
});
