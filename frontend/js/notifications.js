// Notifications JavaScript Module

let currentPage = 1;
let currentFilters = {};

// Initialize notifications section
async function initNotifications() {
    try {
        showLoading();
        await loadNotifications();
        setupNotificationForms();
        hideLoading();
    } catch (error) {
        hideLoading();
        showError('Failed to load notifications');
        console.error('Notifications initialization error:', error);
    }
}

// Load notifications with pagination and filters
async function loadNotifications(page = 1, filters = {}) {
    try {
        currentPage = page;
        currentFilters = filters;
        
        const params = api.buildPaginationParams(page, 50, '', filters);
        const data = await api.getNotifications(params);
        
        updateNotificationsTable(data.notifications);
        updateNotificationsPagination(data.pagination);
    } catch (error) {
        showError('Failed to load notifications');
        console.error('Load notifications error:', error);
    }
}

// Update notifications table
function updateNotificationsTable(notifications) {
    const tbody = document.getElementById('notificationsTableBody');
    
    if (!notifications || notifications.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">No notifications found</td></tr>';
        return;
    }
    
    tbody.innerHTML = notifications.map(notification => {
        let statusClass = '';
        let statusIcon = '';
        
        switch (notification.status) {
            case 'Sent':
                statusClass = 'bg-success';
                statusIcon = 'fa-check';
                break;
            case 'Failed':
                statusClass = 'bg-danger';
                statusIcon = 'fa-times';
                break;
            case 'Pending':
                statusClass = 'bg-warning';
                statusIcon = 'fa-clock';
                break;
        }
        
        return `
            <tr>
                <td>
                    <i class="fas ${notification.notification_type === 'Email' ? 'fa-envelope' : 'fa-sms'} me-2"></i>
                    ${notification.notification_type}
                </td>
                <td>${notification.recipient}</td>
                <td>${notification.subject || notification.message.substring(0, 50) + '...'}</td>
                <td>
                    <span class="badge ${statusClass}">
                        <i class="fas ${statusIcon} me-1"></i>${notification.status}
                    </span>
                </td>
                <td>${api.formatDateTime(notification.sent_at || notification.created_at)}</td>
            </tr>
        `;
    }).join('');
}

// Update notifications pagination
function updateNotificationsPagination(pagination) {
    const container = document.getElementById('notificationsPagination');
    
    if (pagination.pages <= 1) {
        container.innerHTML = '';
        return;
    }
    
    let paginationHTML = '<nav><ul class="pagination justify-content-center">';
    
    // Previous button
    if (pagination.page > 1) {
        paginationHTML += `
            <li class="page-item">
                <a class="page-link" href="#" onclick="loadNotifications(${pagination.page - 1}, currentFilters)">Previous</a>
            </li>
        `;
    }
    
    // Page numbers
    const startPage = Math.max(1, pagination.page - 2);
    const endPage = Math.min(pagination.pages, pagination.page + 2);
    
    for (let i = startPage; i <= endPage; i++) {
        const activeClass = i === pagination.page ? 'active' : '';
        paginationHTML += `
            <li class="page-item ${activeClass}">
                <a class="page-link" href="#" onclick="loadNotifications(${i}, currentFilters)">${i}</a>
            </li>
        `;
    }
    
    // Next button
    if (pagination.page < pagination.pages) {
        paginationHTML += `
            <li class="page-item">
                <a class="page-link" href="#" onclick="loadNotifications(${pagination.page + 1}, currentFilters)">Next</a>
            </li>
        `;
    }
    
    paginationHTML += '</ul></nav>';
    container.innerHTML = paginationHTML;
}

// Setup notification forms
function setupNotificationForms() {
    // Email notification form
    const emailForm = document.getElementById('emailNotificationForm');
    if (emailForm) {
        emailForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            await sendEmailNotification();
        });
    }
    
    // SMS notification form
    const smsForm = document.getElementById('smsNotificationForm');
    if (smsForm) {
        smsForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            await sendSMSNotification();
        });
    }
}

// Send email notification
async function sendEmailNotification() {
    try {
        const notificationData = {
            recipient: document.getElementById('emailRecipient').value,
            subject: document.getElementById('emailSubject').value,
            message: document.getElementById('emailMessage').value
        };
        
        // Validate required fields
        if (!notificationData.recipient || !notificationData.subject || !notificationData.message) {
            showError('Please fill in all required fields');
            return;
        }
        
        if (!api.validateEmail(notificationData.recipient)) {
            showError('Please enter a valid email address');
            return;
        }
        
        showLoading();
        
        await api.sendEmailNotification(notificationData);
        
        hideLoading();
        showSuccess('Email sent successfully');
        
        // Reset form and reload notifications
        document.getElementById('emailNotificationForm').reset();
        await loadNotifications(currentPage, currentFilters);
        
    } catch (error) {
        hideLoading();
        showError('Failed to send email');
        console.error('Send email error:', error);
    }
}

// Send SMS notification
async function sendSMSNotification() {
    try {
        const notificationData = {
            recipient: document.getElementById('smsRecipient').value,
            message: document.getElementById('smsMessage').value
        };
        
        // Validate required fields
        if (!notificationData.recipient || !notificationData.message) {
            showError('Please fill in all required fields');
            return;
        }
        
        if (!api.validatePhone(notificationData.recipient)) {
            showError('Please enter a valid phone number');
            return;
        }
        
        showLoading();
        
        await api.sendSMSNotification(notificationData);
        
        hideLoading();
        showSuccess('SMS sent successfully');
        
        // Reset form and reload notifications
        document.getElementById('smsNotificationForm').reset();
        await loadNotifications(currentPage, currentFilters);
        
    } catch (error) {
        hideLoading();
        showError('Failed to send SMS');
        console.error('Send SMS error:', error);
    }
}

// Send status update notification
async function sendStatusUpdateNotification(productId, type = 'both') {
    try {
        showLoading();
        
        await api.sendStatusUpdateNotification({
            productId,
            type
        });
        
        hideLoading();
        showSuccess('Status update notification sent successfully');
        
        // Reload notifications
        await loadNotifications(currentPage, currentFilters);
        
    } catch (error) {
        hideLoading();
        showError('Failed to send status update notification');
        console.error('Send status update error:', error);
    }
}

// Send bulk notifications
async function sendBulkNotifications(type, recipients, message, subject = '') {
    try {
        showLoading();
        
        let successCount = 0;
        let failureCount = 0;
        
        for (const recipient of recipients) {
            try {
                if (type === 'email') {
                    await api.sendEmailNotification({
                        recipient,
                        subject,
                        message
                    });
                } else if (type === 'sms') {
                    await api.sendSMSNotification({
                        recipient,
                        message
                    });
                }
                successCount++;
            } catch (error) {
                failureCount++;
                console.error(`Failed to send ${type} to ${recipient}:`, error);
            }
        }
        
        hideLoading();
        
        if (failureCount === 0) {
            showSuccess(`All ${successCount} ${type} notifications sent successfully`);
        } else {
            showWarning(`${successCount} sent, ${failureCount} failed`);
        }
        
        // Reload notifications
        await loadNotifications(currentPage, currentFilters);
        
    } catch (error) {
        hideLoading();
        showError('Failed to send bulk notifications');
        console.error('Bulk notification error:', error);
    }
}

// Create notification templates
function getNotificationTemplates() {
    return {
        statusUpdate: {
            email: (productName, status) => ({
                subject: `Status Update: ${productName}`,
                message: `Dear Customer,\n\nYour upholstery job "${productName}" status has been updated to: ${status}\n\nThank you for choosing our upholstery shop!\n\nBest regards,\nUpholstery Shop Team`
            }),
            sms: (productName, status) => `Status Update: Your upholstery job "${productName}" is now ${status}. Thank you!`
        },
        readyForPickup: {
            email: (productName, customerName) => ({
                subject: `Ready for Pickup: ${productName}`,
                message: `Dear ${customerName},\n\nYour upholstery job "${productName}" is ready for pickup!\n\nPlease visit us during business hours to collect your item.\n\nThank you!\nUpholstery Shop Team`
            }),
            sms: (productName) => `Good news! Your upholstery job "${productName}" is ready for pickup. Thank you!`
        },
        overdueReminder: {
            email: (productName, daysOverdue) => ({
                subject: `Overdue Job Reminder: ${productName}`,
                message: `Dear Customer,\n\nThis is a reminder that your upholstery job "${productName}" is ${daysOverdue} days overdue.\n\nPlease contact us to update on the status of your job.\n\nThank you!\nUpholstery Shop Team`
            }),
            sms: (productName, daysOverdue) => `Reminder: Your upholstery job "${productName}" is ${daysOverdue} days overdue. Please contact us. Thank you!`
        },
        paymentReminder: {
            email: (productName, amount) => ({
                subject: `Payment Reminder: ${productName}`,
                message: `Dear Customer,\n\nThis is a reminder that you have an outstanding balance of ${api.formatCurrency(amount)} for your upholstery job "${productName}".\n\nPlease complete the payment at your earliest convenience.\n\nThank you!\nUpholstery Shop Team`
            }),
            sms: (productName, amount) => `Payment reminder: You have an outstanding balance of ${api.formatCurrency(amount)} for "${productName}". Thank you!`
        }
    };
}

// Use notification template
function useTemplate(templateType, notificationType, data = {}) {
    const templates = getNotificationTemplates();
    const template = templates[templateType]?.[notificationType];
    
    if (!template) {
        showError('Template not found');
        return;
    }
    
    const content = typeof template === 'function' ? template(data) : template;
    
    if (notificationType === 'email') {
        document.getElementById('emailSubject').value = content.subject || '';
        document.getElementById('emailMessage').value = content.message || '';
    } else if (notificationType === 'sms') {
        document.getElementById('smsMessage').value = content.message || content;
    }
}

// Filter notifications
function filterNotifications(type, status) {
    const filters = {};
    if (type) filters.type = type;
    if (status) filters.status = status;
    
    loadNotifications(1, filters);
}

// Export notification data
async function exportNotificationData(format = 'csv') {
    try {
        showLoading();
        
        // Get filtered data
        const data = await api.getNotifications(currentFilters);
        
        if (format === 'csv') {
            let csvContent = "data:text/csv;charset=utf-8,";
            csvContent += "Type,Recipient,Subject,Status,Sent At\n";
            
            data.notifications.forEach(notification => {
                csvContent += `"${notification.notification_type}","${notification.recipient}","${notification.subject || ''}","${notification.status}","${api.formatDateTime(notification.sent_at || notification.created_at)}"\n`;
            });
            
            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", `notifications_export_${new Date().toISOString().split('T')[0]}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
        
        showSuccess('Notification data exported successfully');
    } catch (error) {
        showError('Failed to export notification data');
        console.error('Export error:', error);
    } finally {
        hideLoading();
    }
}

// Add template buttons to notification forms
document.addEventListener('DOMContentLoaded', function() {
    // Add template buttons to email form
    const emailForm = document.getElementById('emailNotificationForm');
    if (emailForm) {
        const templateContainer = document.createElement('div');
        templateContainer.className = 'mb-3';
        templateContainer.innerHTML = `
            <label class="form-label">Quick Templates</label>
            <div class="btn-group" role="group">
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="useTemplate('statusUpdate', 'email')">
                    Status Update
                </button>
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="useTemplate('readyForPickup', 'email')">
                    Ready for Pickup
                </button>
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="useTemplate('overdueReminder', 'email')">
                    Overdue Reminder
                </button>
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="useTemplate('paymentReminder', 'email')">
                    Payment Reminder
                </button>
            </div>
        `;
        emailForm.insertBefore(templateContainer, emailForm.firstChild);
    }
    
    // Add template buttons to SMS form
    const smsForm = document.getElementById('smsNotificationForm');
    if (smsForm) {
        const templateContainer = document.createElement('div');
        templateContainer.className = 'mb-3';
        templateContainer.innerHTML = `
            <label class="form-label">Quick Templates</label>
            <div class="btn-group" role="group">
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="useTemplate('statusUpdate', 'sms')">
                    Status Update
                </button>
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="useTemplate('readyForPickup', 'sms')">
                    Ready for Pickup
                </button>
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="useTemplate('overdueReminder', 'sms')">
                    Overdue Reminder
                </button>
                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="useTemplate('paymentReminder', 'sms')">
                    Payment Reminder
                </button>
            </div>
        `;
        smsForm.insertBefore(templateContainer, smsForm.firstChild);
    }
    
    // Add export button to notifications section
    const notificationsHeader = document.querySelector('#notificationsSection h1');
    if (notificationsHeader && !notificationsHeader.querySelector('.btn-outline-info')) {
        const exportBtn = document.createElement('button');
        exportBtn.className = 'btn btn-outline-info btn-sm ms-3';
        exportBtn.innerHTML = '<i class="fas fa-download me-1"></i>Export';
        exportBtn.onclick = () => exportNotificationData('csv');
        notificationsHeader.appendChild(exportBtn);
    }
});

// Export functions for use in app.js
window.initNotifications = initNotifications;
window.sendEmailNotification = sendEmailNotification;
window.sendSMSNotification = sendSMSNotification;
window.sendStatusUpdateNotification = sendStatusUpdateNotification;
window.sendBulkNotifications = sendBulkNotifications;
window.useTemplate = useTemplate;
window.filterNotifications = filterNotifications;
window.exportNotificationData = exportNotificationData;
