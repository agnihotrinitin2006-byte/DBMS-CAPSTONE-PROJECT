/**
 * Verification Test Script: Database Connection Health Check
 * Tests both Backend-to-SQL (MySQL) and Backend-to-NoSQL (MongoDB Atlas) connectivity.
 * Run via: node config/test_connections.js
 */

const db = require('./db');
const mongo = require('./mongodb');

async function testAllConnections() {
    console.log('=====================================================');
    console.log('🔍 UNIVERSITY CAFETERIA SYSTEM: CONNECTION DIAGNOSTICS');
    console.log('=====================================================');

    // 1. Test SQL Relational Database Connection
    console.log('\n[1/2] Testing SQL Database Connection (MySQL)...');
    try {
        const sqlStatus = await db.testConnection();
        if (sqlStatus.connected) {
            console.log('  ✅ SQL Database Connected: Status OK');
            console.log(`  📊 Mode: ${sqlStatus.mode}`);
        } else {
            console.log('  ℹ️  SQL Database Notice:');
            console.log(`  📊 Mode: ${sqlStatus.mode}`);
            if (sqlStatus.message) console.log(`  💡 Info: ${sqlStatus.message}`);
        }
    } catch (err) {
        console.error('  ❌ SQL Test Failed:', err.message);
    }

    // 2. Test MongoDB NoSQL Metadata Store Connection
    console.log('\n[2/2] Testing MongoDB Atlas Metadata Store...');
    try {
        const mongoStatus = await mongo.connectMongoDB();
        if (mongoStatus.connected) {
            console.log('  ✅ MongoDB Atlas Connected: Status OK');
            console.log(`  📊 Mode: ${mongoStatus.mode}`);
        } else {
            console.log('  ℹ️  MongoDB Atlas Notice:');
            console.log(`  📊 Mode: ${mongoStatus.mode}`);
        }
    } catch (err) {
        console.error('  ❌ MongoDB Test Failed:', err.message);
    }

    console.log('\n=====================================================');
    console.log('🎯 DIAGNOSTIC VERIFICATION COMPLETE');
    console.log('=====================================================');
    process.exit(0);
}

testAllConnections();
