// Dashboard JavaScript Module

let statusChart = null;
let revenueChart = null;

// Initialize dashboard
async function initDashboard() {
    try {
        showLoading();
        await loadDashboardData();
        hideLoading();
    } catch (error) {
        hideLoading();
        showError('Failed to load dashboard data');
        console.error('Dashboard initialization error:', error);
    }
}

// Load dashboard data
async function loadDashboardData() {
    const data = await api.getDashboardStats();
    
    // Update stats cards
    updateStatsCards(data.overallStats);
    
    // Update charts
    updateStatusChart(data.jobStatusDistribution);
    updateRevenueChart(data.monthlyRevenue);
    
    // Update recent activities
    updateRecentActivities(data.recentActivities);
    
    // Update upcoming deadlines
    updateUpcomingDeadlines(data.upcomingDeadlines);
}

// Update stats cards
function updateStatsCards(stats) {
    document.getElementById('totalCustomers').textContent = stats.total_customers || 0;
    document.getElementById('totalProducts').textContent = stats.total_products || 0;
    document.getElementById('inProgressJobs').textContent = stats.in_progress_jobs || 0;
    document.getElementById('monthlyRevenue').textContent = api.formatCurrency(stats.monthly_revenue);
}

// Update status chart
function updateStatusChart(statusData) {
    const ctx = document.getElementById('statusChart').getContext('2d');
    
    if (statusChart) {
        statusChart.destroy();
    }
    
    statusChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: statusData.map(item => item.status),
            datasets: [{
                data: statusData.map(item => item.count),
                backgroundColor: [
                    '#007bff',
                    '#ffc107',
                    '#28a745',
                    '#6f42c1'
                ],
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 20,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((value / total) * 100).toFixed(1);
                            return `${label}: ${value} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

// Update revenue chart
function updateRevenueChart(revenueData) {
    const ctx = document.getElementById('revenueChart').getContext('2d');
    
    if (revenueChart) {
        revenueChart.destroy();
    }
    
    revenueChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: revenueData.map(item => {
                const date = new Date(item.month + '-01');
                return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
            }),
            datasets: [{
                label: 'Revenue',
                data: revenueData.map(item => item.revenue),
                borderColor: '#007bff',
                backgroundColor: 'rgba(0, 123, 255, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#007bff',
                pointBorderColor: '#fff',
                pointBorderWidth: 2,
                pointRadius: 6,
                pointHoverRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `Revenue: ${api.formatCurrency(context.parsed.y)}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return api.formatCurrency(value);
                        }
                    }
                }
            }
        }
    });
}

// Update recent activities
function updateRecentActivities(activities) {
    const container = document.getElementById('recentActivities');
    
    if (!activities || activities.length === 0) {
        container.innerHTML = '<p class="text-muted">No recent activities</p>';
        return;
    }
    
    container.innerHTML = activities.map(activity => {
        const activityClass = activity.activity_type === 'Status Change' ? 'status-change' : 'payment';
        const icon = activity.activity_type === 'Status Change' ? 'fa-exchange-alt' : 'fa-dollar-sign';
        
        return `
            <div class="activity-item ${activityClass}">
                <div class="d-flex justify-content-between align-items-start">
                    <div>
                        <div class="d-flex align-items-center mb-1">
                            <i class="fas ${icon} me-2"></i>
                            <strong>${activity.description}</strong>
                        </div>
                        <div class="text-muted small">
                            Product: ${activity.product_name}<br>
                            Customer: ${activity.customer_name}
                        </div>
                    </div>
                    <div class="activity-time">
                        ${api.formatDateTime(activity.created_at)}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Update upcoming deadlines
function updateUpcomingDeadlines(deadlines) {
    const container = document.getElementById('upcomingDeadlines');
    
    if (!deadlines || deadlines.length === 0) {
        container.innerHTML = '<p class="text-muted">No upcoming deadlines</p>';
        return;
    }
    
    container.innerHTML = deadlines.map(deadline => {
        let urgencyClass = 'deadline-normal';
        let urgencyIcon = 'fa-clock';
        
        if (deadline.days_until_deadline <= 0) {
            urgencyClass = 'deadline-urgent';
            urgencyIcon = 'fa-exclamation-triangle';
        } else if (deadline.days_until_deadline <= 3) {
            urgencyClass = 'deadline-soon';
            urgencyIcon = 'fa-exclamation-circle';
        }
        
        return `
            <div class="deadline-item ${urgencyClass}">
                <div>
                    <div class="d-flex align-items-center mb-1">
                        <i class="fas ${urgencyIcon} me-2"></i>
                        <strong>${deadline.product_name}</strong>
                    </div>
                    <div class="text-muted small">
                        Customer: ${deadline.customer_name}<br>
                        Due: ${api.formatDate(deadline.estimated_completion_date)}
                    </div>
                </div>
                <div class="text-end">
                    <div class="badge bg-secondary">
                        ${deadline.days_until_deadline <= 0 ? 'Overdue' : `${deadline.days_until_deadline} days`}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Refresh dashboard data
async function refreshDashboard() {
    try {
        showLoading();
        await loadDashboardData();
        showSuccess('Dashboard data refreshed');
    } catch (error) {
        showError('Failed to refresh dashboard');
        console.error('Dashboard refresh error:', error);
    } finally {
        hideLoading();
    }
}

// Export dashboard data
async function exportDashboardData(format = 'pdf') {
    try {
        showLoading();
        
        // This would need to be implemented on the backend
        // For now, we'll create a simple CSV export
        const data = await api.getDashboardStats();
        
        let csvContent = "data:text/csv;charset=utf-8,";
        csvContent += "Metric,Value\n";
        csvContent += `Total Customers,${data.overallStats.total_customers}\n`;
        csvContent += `Total Products,${data.overallStats.total_products}\n`;
        csvContent += `In Progress Jobs,${data.overallStats.in_progress_jobs}\n`;
        csvContent += `Monthly Revenue,${data.overallStats.monthly_revenue}\n`;
        
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `dashboard_export_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showSuccess('Dashboard data exported successfully');
    } catch (error) {
        showError('Failed to export dashboard data');
        console.error('Export error:', error);
    } finally {
        hideLoading();
    }
}

// Auto-refresh dashboard (every 5 minutes)
let autoRefreshInterval = null;

function startAutoRefresh() {
    if (autoRefreshInterval) {
        clearInterval(autoRefreshInterval);
    }
    
    autoRefreshInterval = setInterval(() => {
        if (document.getElementById('dashboardSection').classList.contains('d-none')) {
            return; // Don't refresh if dashboard is not visible
        }
        
        loadDashboardData().catch(error => {
            console.error('Auto-refresh error:', error);
        });
    }, 5 * 60 * 1000); // 5 minutes
}

function stopAutoRefresh() {
    if (autoRefreshInterval) {
        clearInterval(autoRefreshInterval);
        autoRefreshInterval = null;
    }
}

// Cleanup charts when leaving dashboard
function cleanupDashboard() {
    if (statusChart) {
        statusChart.destroy();
        statusChart = null;
    }
    
    if (revenueChart) {
        revenueChart.destroy();
        revenueChart = null;
    }
    
    stopAutoRefresh();
}

// Initialize dashboard when section is shown
document.addEventListener('DOMContentLoaded', function() {
    // Add refresh button to dashboard header
    const dashboardHeader = document.querySelector('#dashboardSection h1');
    if (dashboardHeader) {
        const refreshBtn = document.createElement('button');
        refreshBtn.className = 'btn btn-outline-primary btn-sm ms-3';
        refreshBtn.innerHTML = '<i class="fas fa-sync-alt me-1"></i>Refresh';
        refreshBtn.onclick = refreshDashboard;
        dashboardHeader.appendChild(refreshBtn);
        
        const exportBtn = document.createElement('button');
        exportBtn.className = 'btn btn-outline-secondary btn-sm ms-2';
        exportBtn.innerHTML = '<i class="fas fa-download me-1"></i>Export';
        exportBtn.onclick = () => exportDashboardData('csv');
        dashboardHeader.appendChild(exportBtn);
    }
});

// Export functions for use in app.js
window.initDashboard = initDashboard;
window.refreshDashboard = refreshDashboard;
window.exportDashboardData = exportDashboardData;
window.cleanupDashboard = cleanupDashboard;
