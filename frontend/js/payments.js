// Payments JavaScript Module

let currentPage = 1;
let currentFilters = {};

// Initialize payments section
async function initPayments() {
    try {
        showLoading();
        await loadPayments();
        await loadProductsForSelect();
        hideLoading();
    } catch (error) {
        hideLoading();
        showError('Failed to load payments');
        console.error('Payments initialization error:', error);
    }
}

// Load payments with pagination and filters
async function loadPayments(page = 1, filters = {}) {
    try {
        currentPage = page;
        currentFilters = filters;
        
        const params = api.buildPaginationParams(page, 50, '', filters);
        const data = await api.getPayments(params);
        
        updatePaymentsTable(data.payments);
        updatePaymentsPagination(data.pagination);
    } catch (error) {
        showError('Failed to load payments');
        console.error('Load payments error:', error);
    }
}

// Update payments table
function updatePaymentsTable(payments) {
    const tbody = document.getElementById('paymentsTableBody');
    
    if (!payments || payments.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No payments found</td></tr>';
        return;
    }
    
    tbody.innerHTML = payments.map(payment => `
        <tr>
            <td>${api.formatDate(payment.payment_date)}</td>
            <td>
                <div class="fw-bold">${payment.product_name}</div>
                <small class="text-muted">${payment.customer_name}</small>
            </td>
            <td>${payment.customer_name}</td>
            <td class="fw-bold">${api.formatCurrency(payment.amount)}</td>
            <td>
                <span class="badge bg-secondary">${payment.payment_method}</span>
            </td>
            <td>
                <button class="action-btn btn-view" onclick="viewPayment(${payment.id})" title="View">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="action-btn btn-edit" onclick="editPayment(${payment.id})" title="Edit">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="action-btn btn-delete" onclick="deletePayment(${payment.id})" title="Delete">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

// Update payments pagination
function updatePaymentsPagination(pagination) {
    const container = document.getElementById('paymentsPagination');
    
    if (pagination.pages <= 1) {
        container.innerHTML = '';
        return;
    }
    
    let paginationHTML = '<nav><ul class="pagination justify-content-center">';
    
    // Previous button
    if (pagination.page > 1) {
        paginationHTML += `
            <li class="page-item">
                <a class="page-link" href="#" onclick="loadPayments(${pagination.page - 1}, currentFilters)">Previous</a>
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
                <a class="page-link" href="#" onclick="loadPayments(${i}, currentFilters)">${i}</a>
            </li>
        `;
    }
    
    // Next button
    if (pagination.page < pagination.pages) {
        paginationHTML += `
            <li class="page-item">
                <a class="page-link" href="#" onclick="loadPayments(${pagination.page + 1}, currentFilters)">Next</a>
            </li>
        `;
    }
    
    paginationHTML += '</ul></nav>';
    container.innerHTML = paginationHTML;
}

// Load products for payment form select
async function loadProductsForSelect() {
    try {
        const data = await api.getProducts({ limit: 1000 });
        const select = document.getElementById('paymentProduct');
        
        select.innerHTML = '<option value="">Select Product</option>' +
            data.products.map(product => `
                <option value="${product.id}">${product.product_name} - ${product.customer_name}</option>
            `).join('');
    } catch (error) {
        console.error('Load products error:', error);
    }
}

// Show add payment modal
function showAddPaymentModal() {
    document.getElementById('paymentModalTitle').textContent = 'Add Payment';
    document.getElementById('paymentForm').reset();
    
    // Set default date to today
    document.getElementById('paymentDate').value = new Date().toISOString().split('T')[0];
    
    const modal = new bootstrap.Modal(document.getElementById('paymentModal'));
    modal.show();
}

// Edit payment
async function editPayment(id) {
    try {
        showLoading();
        const payment = await api.getPayment(id);
        
        document.getElementById('paymentModalTitle').textContent = 'Edit Payment';
        document.getElementById('paymentId').value = payment.id;
        document.getElementById('paymentProduct').value = payment.product_id;
        document.getElementById('paymentAmount').value = payment.amount;
        document.getElementById('paymentMethod').value = payment.payment_method;
        document.getElementById('paymentDate').value = payment.payment_date;
        document.getElementById('paymentReference').value = payment.reference_number || '';
        document.getElementById('paymentNotes').value = payment.notes || '';
        
        hideLoading();
        
        const modal = new bootstrap.Modal(document.getElementById('paymentModal'));
        modal.show();
    } catch (error) {
        hideLoading();
        showError('Failed to load payment details');
        console.error('Edit payment error:', error);
    }
}

// Save payment
async function savePayment() {
    try {
        const paymentId = document.getElementById('paymentId').value;
        const isEdit = !!paymentId;
        
        const paymentData = {
            productId: document.getElementById('paymentProduct').value,
            amount: parseFloat(document.getElementById('paymentAmount').value),
            paymentMethod: document.getElementById('paymentMethod').value,
            paymentDate: document.getElementById('paymentDate').value,
            referenceNumber: document.getElementById('paymentReference').value,
            notes: document.getElementById('paymentNotes').value
        };
        
        // Validate required fields
        if (!paymentData.productId || !paymentData.amount || !paymentData.paymentMethod || !paymentData.paymentDate) {
            showError('Please fill in all required fields');
            return;
        }
        
        if (paymentData.amount <= 0) {
            showError('Amount must be greater than 0');
            return;
        }
        
        showLoading();
        
        if (isEdit) {
            await api.updatePayment(paymentId, paymentData);
            showSuccess('Payment updated successfully');
        } else {
            await api.createPayment(paymentData);
            showSuccess('Payment created successfully');
        }
        
        hideLoading();
        
        // Close modal and reload payments
        const modal = bootstrap.Modal.getInstance(document.getElementById('paymentModal'));
        modal.hide();
        
        await loadPayments(currentPage, currentFilters);
    } catch (error) {
        hideLoading();
        showError('Failed to save payment');
        console.error('Save payment error:', error);
    }
}

// View payment details
async function viewPayment(id) {
    try {
        showLoading();
        const payment = await api.getPayment(id);
        
        // Create detailed view modal content
        const modalContent = `
            <div class="modal fade" id="paymentViewModal" tabindex="-1">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Payment Details</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div class="row">
                                <div class="col-md-6">
                                    <h6>Payment Information</h6>
                                    <p><strong>Amount:</strong> ${api.formatCurrency(payment.amount)}</p>
                                    <p><strong>Method:</strong> ${payment.payment_method}</p>
                                    <p><strong>Date:</strong> ${api.formatDate(payment.payment_date)}</p>
                                    <p><strong>Reference:</strong> ${payment.reference_number || 'N/A'}</p>
                                    <p><strong>Notes:</strong> ${payment.notes || 'N/A'}</p>
                                </div>
                                <div class="col-md-6">
                                    <h6>Related Information</h6>
                                    <p><strong>Product:</strong> ${payment.product_name}</p>
                                    <p><strong>Customer:</strong> ${payment.customer_name}</p>
                                    <p><strong>Customer Phone:</strong> ${payment.customer_phone}</p>
                                    <p><strong>Customer Email:</strong> ${payment.customer_email || 'N/A'}</p>
                                    <p><strong>Created By:</strong> ${payment.created_by_name}</p>
                                </div>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                            <button type="button" class="btn btn-primary" onclick="editPayment(${payment.id})">Edit Payment</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Remove existing modal if present
        const existingModal = document.getElementById('paymentViewModal');
        if (existingModal) {
            existingModal.remove();
        }
        
        // Add modal to body and show
        document.body.insertAdjacentHTML('beforeend', modalContent);
        const modal = new bootstrap.Modal(document.getElementById('paymentViewModal'));
        modal.show();
        
        // Remove modal from DOM when hidden
        document.getElementById('paymentViewModal').addEventListener('hidden.bs.modal', function() {
            this.remove();
        });
        
        hideLoading();
    } catch (error) {
        hideLoading();
        showError('Failed to load payment details');
        console.error('View payment error:', error);
    }
}

// Delete payment
async function deletePayment(id) {
    if (!confirm('Are you sure you want to delete this payment? This action cannot be undone.')) {
        return;
    }
    
    try {
        showLoading();
        await api.deletePayment(id);
        hideLoading();
        
        showSuccess('Payment deleted successfully');
        await loadPayments(currentPage, currentFilters);
    } catch (error) {
        hideLoading();
        showError('Failed to delete payment');
        console.error('Delete payment error:', error);
    }
}

// Filter payments
function filterPayments() {
    const filters = {
        paymentMethod: document.getElementById('paymentMethodFilter').value,
        startDate: document.getElementById('startDateFilter').value,
        endDate: document.getElementById('endDateFilter').value
    };
    
    loadPayments(1, filters);
}

// Clear payment filters
function clearPaymentFilters() {
    document.getElementById('paymentMethodFilter').value = '';
    document.getElementById('startDateFilter').value = '';
    document.getElementById('endDateFilter').value = '';
    
    loadPayments(1, {});
}

// Export payment data
async function exportPaymentData(format = 'csv') {
    try {
        showLoading();
        
        // Get filtered data
        const data = await api.getPayments(currentFilters);
        
        if (format === 'csv') {
            let csvContent = "data:text/csv;charset=utf-8,";
            csvContent += "Date,Product,Customer,Amount,Method,Reference,Notes\n";
            
            data.payments.forEach(payment => {
                csvContent += `"${api.formatDate(payment.payment_date)}","${payment.product_name}","${payment.customer_name}","${payment.amount}","${payment.payment_method}","${payment.reference_number || ''}","${payment.notes || ''}"\n`;
            });
            
            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", `payments_export_${new Date().toISOString().split('T')[0]}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
        
        showSuccess('Payment data exported successfully');
    } catch (error) {
        showError('Failed to export payment data');
        console.error('Export error:', error);
    } finally {
        hideLoading();
    }
}

// Add payment for specific product
function showAddPaymentModalForProduct(productId) {
    // Close any existing modals
    const existingModals = document.querySelectorAll('.modal.show');
    existingModals.forEach(modal => {
        const instance = bootstrap.Modal.getInstance(modal);
        if (instance) instance.hide();
    });
    
    // Show payment modal with pre-selected product
    setTimeout(() => {
        showAddPaymentModal();
        // Pre-select the product
        setTimeout(() => {
            document.getElementById('paymentProduct').value = productId;
        }, 100);
    }, 300);
}

// Calculate payment statistics
async function loadPaymentStats() {
    try {
        const stats = await api.getPaymentStats();
        
        // Update stats display if needed
        console.log('Payment stats:', stats);
        
        return stats;
    } catch (error) {
        console.error('Load payment stats error:', error);
        return null;
    }
}

// Add event listeners for payment filters
document.addEventListener('DOMContentLoaded', function() {
    // Add clear filters button if not present
    const paymentFilterContainer = document.querySelector('#paymentsSection .card-body .row');
    if (paymentFilterContainer && !paymentFilterContainer.querySelector('.btn-outline-secondary')) {
        const clearBtn = document.createElement('button');
        clearBtn.className = 'btn btn-outline-secondary';
        clearBtn.innerHTML = '<i class="fas fa-times me-1"></i>Clear';
        clearBtn.onclick = clearPaymentFilters;
        paymentFilterContainer.appendChild(clearBtn);
    }
    
    // Add export button
    const paymentsHeader = document.querySelector('#paymentsSection h1');
    if (paymentsHeader && !paymentsHeader.querySelector('.btn-outline-info')) {
        const exportBtn = document.createElement('button');
        exportBtn.className = 'btn btn-outline-info btn-sm ms-3';
        exportBtn.innerHTML = '<i class="fas fa-download me-1"></i>Export';
        exportBtn.onclick = () => exportPaymentData('csv');
        paymentsHeader.appendChild(exportBtn);
    }
});

// Export functions for use in app.js
window.initPayments = initPayments;
window.showAddPaymentModal = showAddPaymentModal;
window.editPayment = editPayment;
window.viewPayment = viewPayment;
window.deletePayment = deletePayment;
window.filterPayments = filterPayments;
window.clearPaymentFilters = clearPaymentFilters;
window.exportPaymentData = exportPaymentData;
window.showAddPaymentModalForProduct = showAddPaymentModalForProduct;
window.loadPaymentStats = loadPaymentStats;
