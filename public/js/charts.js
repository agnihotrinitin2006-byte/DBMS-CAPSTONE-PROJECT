/**
 * Chart.js Visualizations for Demand & Waste Analytics Dashboard
 * Visualizes Daily Waste %, Prepared vs. Consumed, Window Function Dish Rankings,
 * and Ingredient Consumption Velocity Surges.
 */

let chartPrepVsConsumed = null;
let chartWasteTrend = null;
let chartTopWasted = null;
let chartIngredientSurge = null;
let chartWeeklyDemand = null;

const ChartManager = {
    // 1. Prepared vs Consumed Chart
    initPrepVsConsumed(data) {
        const ctx = document.getElementById('chartPrepVsConsumed');
        if (!ctx) return;
        if (chartPrepVsConsumed) chartPrepVsConsumed.destroy();

        const labels = data.slice(0, 8).map(d => `${d.item_name.substring(0, 16)}.. (${d.prep_date.slice(5)})`);
        const prepared = data.slice(0, 8).map(d => d.portions_prepared);
        const consumed = data.slice(0, 8).map(d => d.portions_consumed);
        const wasted = data.slice(0, 8).map(d => d.recorded_waste_portions);

        chartPrepVsConsumed = new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    { label: 'Portions Prepared', data: prepared, backgroundColor: '#3b82f6', borderRadius: 4 },
                    { label: 'Portions Consumed', data: consumed, backgroundColor: '#10b981', borderRadius: 4 },
                    { label: 'Portions Wasted', data: wasted, backgroundColor: '#ef4444', borderRadius: 4 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'top', labels: { boxWidth: 12, font: { family: 'Inter' } } }
                },
                scales: {
                    y: { beginAtZero: true, grid: { color: '#f1f5f9' }, title: { display: true, text: 'Portions' } },
                    x: { grid: { display: false } }
                }
            }
        });
    },

    // 2. Daily Waste Percentage & Loss Chart
    initWasteTrend(data) {
        const ctx = document.getElementById('chartWasteTrend');
        if (!ctx) return;
        if (chartWasteTrend) chartWasteTrend.destroy();

        const sorted = [...data].reverse();
        const labels = sorted.map(d => `${d.menu_date.slice(5)} ${d.meal_type}`);
        const wastePct = sorted.map(d => d.waste_percentage);
        const wasteCost = sorted.map(d => d.waste_cost);

        chartWasteTrend = new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Waste Ratio (%)',
                        data: wastePct,
                        borderColor: '#ef4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        fill: true,
                        tension: 0.3,
                        yAxisID: 'y'
                    },
                    {
                        label: 'Financial Loss ($)',
                        data: wasteCost,
                        borderColor: '#f59e0b',
                        backgroundColor: 'transparent',
                        borderDash: [5, 5],
                        tension: 0.2,
                        yAxisID: 'y1'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'top', labels: { boxWidth: 12 } } },
                scales: {
                    y: { beginAtZero: true, title: { display: true, text: 'Waste %' }, grid: { color: '#f1f5f9' } },
                    y1: { beginAtZero: true, position: 'right', title: { display: true, text: 'Cost ($)' }, grid: { display: false } },
                    x: { grid: { display: false } }
                }
            }
        });
    },

    // 3. Top Wasted Dishes Chart
    initTopWasted(data) {
        const ctx = document.getElementById('chartTopWasted');
        if (!ctx) return;
        if (chartTopWasted) chartTopWasted.destroy();

        const top5 = data.slice(0, 5);
        const labels = top5.map(d => d.item_name.length > 20 ? d.item_name.substring(0, 20) + '...' : d.item_name);
        const wastedPortions = top5.map(d => d.cumulative_wasted);

        chartTopWasted = new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Cumulative Wasted Portions',
                    data: wastedPortions,
                    backgroundColor: ['#dc2626', '#ea580c', '#d97706', '#ca8a04', '#65a30d'],
                    borderRadius: 4
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    x: { beginAtZero: true, title: { display: true, text: 'Portions Discarded' } },
                    y: { grid: { display: false } }
                }
            }
        });
    },

    // 4. Ingredient Surges (LAG Window Function)
    initIngredientSurges(data) {
        const ctx = document.getElementById('chartIngredientSurge');
        if (!ctx) return;
        if (chartIngredientSurge) chartIngredientSurge.destroy();

        const labels = data.map(d => `${d.ingredient_name.substring(0, 18)}..`);
        const surgePcts = data.map(d => d.percentage_surge);

        chartIngredientSurge = new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Consumption Surge Rate (%)',
                    data: surgePcts,
                    backgroundColor: surgePcts.map(val => val >= 20 ? '#ef4444' : '#3b82f6'),
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            afterLabel: (ctx) => `Alert: ${data[ctx.dataIndex].consumption_velocity_flag}`
                        }
                    }
                },
                scales: {
                    y: { beginAtZero: true, title: { display: true, text: 'Surge (% Delta)' }, grid: { color: '#f1f5f9' } },
                    x: { grid: { display: false } }
                }
            }
        });
    },

    // 5. Weekly Demand Trends & Moving Average
    initWeeklyDemand(data) {
        const ctx = document.getElementById('chartWeeklyDemand');
        if (!ctx) return;
        if (chartWeeklyDemand) chartWeeklyDemand.destroy();

        const labels = data.map(d => `${d.day_of_week} (${d.menu_date.slice(5)})`);
        const attendance = data.map(d => d.total_attendance);
        const movingAvg = data.map(d => d.rolling_3day_avg_consumption);

        chartWeeklyDemand = new Chart(ctx, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        type: 'bar',
                        label: 'Student Turnstile Attendance',
                        data: attendance,
                        backgroundColor: '#6366f1',
                        borderRadius: 4
                    },
                    {
                        type: 'line',
                        label: '3-Day Rolling Avg Consumption',
                        data: movingAvg,
                        borderColor: '#06b6d4',
                        borderWidth: 3,
                        pointRadius: 5,
                        pointBackgroundColor: '#06b6d4',
                        tension: 0.3
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'top' } },
                scales: {
                    y: { beginAtZero: true, title: { display: true, text: 'Student Count / Portions' }, grid: { color: '#f1f5f9' } },
                    x: { grid: { display: false } }
                }
            }
        });
    }
};

window.ChartManager = ChartManager;
