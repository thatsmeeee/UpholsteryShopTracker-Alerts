// Customers JavaScript Module

let currentPage = 1;
let currentSearch = '';

// Initialize customers section
async function initCustomers() {
    try {
        showLoading();
        await loadCustomers();
        hideLoading();
    } catch (error) {
        hideLoading();
        showError('Failed to load customers');
        console.error('Customers initialization error:', error);
    }
}

// Load customers with pagination and search
async function loadCustomers(page = 1, search = '') {
    try {
        currentPage = page;
        currentSearch = search;
        
        const params = api.buildPaginationParams(page, 50, search);
        const data = await api.getCustomers(params);
        
        updateCustomersTable(data.customers);
        updateCustomersPagination(data.pagination);
    } catch (error) {
        showError('Failed to load customers');
        console.error('Load customers error:', error);
    }
}

// Update customers table
function updateCustomersTable(customers) {
    const tbody = document.getElementById('customersTableBody');
    
    if (!customers || customers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No customers found</td></tr>';
        return;
    }
    
    tbody.innerHTML = customers.map(customer => `
        <tr>
            <td>
                <div class="fw-bold">${customer.first_name} ${customer.last_name}</div>
                ${customer.notes ? `<small class="text-muted text-truncate-2">${customer.notes}</small>` : ''}
            </td>
            <td>${customer.phone}</td>
            <td>${customer.email || 'N/A'}</td>
            <td>${customer.city || 'N/A'}</td>
            <td>
                <span class="badge bg-primary">${customer.products ? customer.products.length : 0} jobs</span>
            </td>
            <td>
                <button class="action-btn btn-view" onclick="viewCustomer(${customer.id})" title="View">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="action-btn btn-edit" onclick="editCustomer(${customer.id})" title="Edit">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="action-btn btn-delete" onclick="deleteCustomer(${customer.id})" title="Delete">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

// Update customers pagination
function updateCustomersPagination(pagination) {
    const container = document.getElementById('customersPagination');
    
    if (pagination.pages <= 1) {
        container.innerHTML = '';
        return;
    }
    
    let paginationHTML = '<nav><ul class="pagination justify-content-center">';
    
    // Previous button
    if (pagination.page > 1) {
        paginationHTML += `
            <li class="page-item">
                <a class="page-link" href="#" onclick="loadCustomers(${pagination.page - 1}, '${currentSearch}')">Previous</a>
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
                <a class="page-link" href="#" onclick="loadCustomers(${i}, '${currentSearch}')">${i}</a>
            </li>
        `;
    }
    
    // Next button
    if (pagination.page < pagination.pages) {
        paginationHTML += `
            <li class="page-item">
                <a class="page-link" href="#" onclick="loadCustomers(${pagination.page + 1}, '${currentSearch}')">Next</a>
            </li>
        `;
    }
    
    paginationHTML += '</ul></nav>';
    container.innerHTML = paginationHTML;
}

// Show add customer modal
function showAddCustomerModal() {
    document.getElementById('customerModalTitle').textContent = 'Add Customer';
    document.getElementById('customerForm').reset();
    document.getElementById('customerId').value = '';
    
    const modal = new bootstrap.Modal(document.getElementById('customerModal'));
    modal.show();
}

// Edit customer
async function editCustomer(id) {
    try {
        showLoading();
        const customer = await api.getCustomer(id);
        
        document.getElementById('customerModalTitle').textContent = 'Edit Customer';
        document.getElementById('customerId').value = customer.id;
        document.getElementById('customerFirstName').value = customer.first_name;
        document.getElementById('customerLastName').value = customer.last_name;
        document.getElementById('customerPhone').value = customer.phone;
        document.getElementById('customerEmail').value = customer.email || '';
        document.getElementById('customerAddress').value = customer.address || '';
        document.getElementById('customerCity').value = customer.city || '';
        document.getElementById('customerState').value = customer.state || '';
        document.getElementById('customerZipCode').value = customer.zip_code || '';
        document.getElementById('customerNotes').value = customer.notes || '';
        
        hideLoading();
        
        const modal = new bootstrap.Modal(document.getElementById('customerModal'));
        modal.show();
    } catch (error) {
        hideLoading();
        showError('Failed to load customer details');
        console.error('Edit customer error:', error);
    }
}

// Save customer
async function saveCustomer() {
    try {
        const customerId = document.getElementById('customerId').value;
        const isEdit = !!customerId;
        
        const customerData = {
            firstName: document.getElementById('customerFirstName').value,
            lastName: document.getElementById('customerLastName').value,
            phone: document.getElementById('customerPhone').value,
            email: document.getElementById('customerEmail').value,
            address: document.getElementById('customerAddress').value,
            city: document.getElementById('customerCity').value,
            state: document.getElementById('customerState').value,
            zipCode: document.getElementById('customerZipCode').value,
            notes: document.getElementById('customerNotes').value
        };
        
        // Validate required fields
        if (!customerData.firstName || !customerData.lastName || !customerData.phone) {
            showError('Please fill in all required fields');
            return;
        }
        
        // Validate email if provided
        if (customerData.email && !api.validateEmail(customerData.email)) {
            showError('Please enter a valid email address');
            return;
        }
        
        // Validate phone
        if (!api.validatePhone(customerData.phone)) {
            showError('Please enter a valid phone number');
            return;
        }
        
        showLoading();
        
        if (isEdit) {
            await api.updateCustomer(customerId, customerData);
            showSuccess('Customer updated successfully');
        } else {
            await api.createCustomer(customerData);
            showSuccess('Customer created successfully');
        }
        
        hideLoading();
        
        // Close modal and reload customers
        const modal = bootstrap.Modal.getInstance(document.getElementById('customerModal'));
        modal.hide();
        
        await loadCustomers(currentPage, currentSearch);
    } catch (error) {
        hideLoading();
        showError('Failed to save customer');
        console.error('Save customer error:', error);
    }
}

// View customer details
async function viewCustomer(id) {
    try {
        showLoading();
        const customer = await api.getCustomer(id);
        
        // Create detailed view modal content
        const modalContent = `
            <div class="modal fade" id="customerViewModal" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Customer Details</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div class="row">
                                <div class="col-md-6">
                                    <h6>Personal Information</h6>
                                    <p><strong>Name:</strong> ${customer.first_name} ${customer.last_name}</p>
                                    <p><strong>Phone:</strong> ${customer.phone}</p>
                                    <p><strong>Email:</strong> ${customer.email || 'N/A'}</p>
                                    <p><strong>Notes:</strong> ${customer.notes || 'N/A'}</p>
                                </div>
                                <div class="col-md-6">
                                    <h6>Address</h6>
                                    <p><strong>Address:</strong> ${customer.address || 'N/A'}</p>
                                    <p><strong>City:</strong> ${customer.city || 'N/A'}</p>
                                    <p><strong>State:</strong> ${customer.state || 'N/A'}</p>
                                    <p><strong>Zip Code:</strong> ${customer.zip_code || 'N/A'}</p>
                                </div>
                            </div>
                            <div class="row mt-3">
                                <div class="col-12">
                                    <h6>Job History</h6>
                                    ${customer.products && customer.products.length > 0 ? `
                                        <div class="table-responsive">
                                            <table class="table table-sm">
                                                <thead>
                                                    <tr>
                                                        <th>Product Name</th>
                                                        <th>Status</th>
                                                        <th>Priority</th>
                                                        <th>Est. Completion</th>
                                                        <th>Final Cost</th>
                                                        <th>Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    ${customer.products.map(product => `
                                                        <tr>
                                                            <td>${product.product_name}</td>
                                                            <td>
                                                                <span class="status-badge status-${product.status.toLowerCase().replace(' ', '-')}">
                                                                    ${product.status}
                                                                </span>
                                                            </td>
                                                            <td>
                                                                <span class="priority-badge priority-${product.priority.toLowerCase()}">
                                                                    ${product.priority}
                                                                </span>
                                                            </td>
                                                            <td>${api.formatDate(product.estimated_completion_date)}</td>
                                                            <td>${api.formatCurrency(product.final_cost)}</td>
                                                            <td>
                                                                <button class="action-btn btn-view btn-sm" onclick="viewProduct(${product.id})" title="View">
                                                                    <i class="fas fa-eye"></i>
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    `).join('')}
                                                </tbody>
                                            </table>
                                        </div>
                                    ` : '<p>No jobs found for this customer</p>'}
                                </div>
                            </div>
                            <div class="row mt-3">
                                <div class="col-12">
                                    <h6>Quick Actions</h6>
                                    <button class="btn btn-primary btn-sm me-2" onclick="editCustomer(${customer.id})">
                                        <i class="fas fa-edit me-1"></i>Edit Customer
                                    </button>
                                    <button class="btn btn-success btn-sm me-2" onclick="showAddProductModalForCustomer(${customer.id})">
                                        <i class="fas fa-plus me-1"></i>Add New Job
                                    </button>
                                    <button class="btn btn-info btn-sm" onclick="sendNotificationToCustomer(${customer.id})">
                                        <i class="fas fa-envelope me-1"></i>Send Notification
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                            <button type="button" class="btn btn-primary" onclick="editCustomer(${customer.id})">Edit Customer</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Remove existing modal if present
        const existingModal = document.getElementById('customerViewModal');
        if (existingModal) {
            existingModal.remove();
        }
        
        // Add modal to body and show
        document.body.insertAdjacentHTML('beforeend', modalContent);
        const modal = new bootstrap.Modal(document.getElementById('customerViewModal'));
        modal.show();
        
        // Remove modal from DOM when hidden
        document.getElementById('customerViewModal').addEventListener('hidden.bs.modal', function() {
            this.remove();
        });
        
        hideLoading();
    } catch (error) {
        hideLoading();
        showError('Failed to load customer details');
        console.error('View customer error:', error);
    }
}

// Add product for specific customer
function showAddProductModalForCustomer(customerId) {
    // Close customer view modal
    const customerModal = bootstrap.Modal.getInstance(document.getElementById('customerViewModal'));
    if (customerModal) {
        customerModal.hide();
    }
    
    // Show product modal with pre-selected customer
    setTimeout(() => {
        showAddProductModal();
        // Pre-select the customer
        setTimeout(() => {
            document.getElementById('productCustomer').value = customerId;
        }, 100);
    }, 300);
}

// Send notification to customer
async function sendNotificationToCustomer(customerId) {
    try {
        const customer = await api.getCustomer(customerId);
        
        // Close customer view modal
        const customerModal = bootstrap.Modal.getInstance(document.getElementById('customerViewModal'));
        if (customerModal) {
            customerModal.hide();
        }
        
        // Show notifications section and pre-fill customer info
        setTimeout(() => {
            showSection('notifications');
            
            // Pre-fill email notification form
            if (customer.email) {
                document.getElementById('emailRecipient').value = customer.email;
                document.getElementById('emailSubject').value = `Update from Upholstery Shop`;
            }
            
            // Pre-fill SMS notification form
            if (customer.phone) {
                document.getElementById('smsRecipient').value = customer.phone;
            }
        }, 300);
    } catch (error) {
        showError('Failed to prepare notification');
        console.error('Send notification error:', error);
    }
}

// Delete customer
async function deleteCustomer(id) {
    if (!confirm('Are you sure you want to delete this customer? This action cannot be undone.')) {
        return;
    }
    
    try {
        showLoading();
        await api.deleteCustomer(id);
        hideLoading();
        
        showSuccess('Customer deleted successfully');
        await loadCustomers(currentPage, currentSearch);
    } catch (error) {
        hideLoading();
        showError('Failed to delete customer');
        console.error('Delete customer error:', error);
    }
}

// Search customers
function searchCustomers() {
    const search = document.getElementById('customerSearch').value;
    loadCustomers(1, search);
}

// Search customers (on Enter key)
document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('customerSearch');
    if (searchInput) {
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                searchCustomers();
            }
        });
    }
});

// Export functions for use in app.js
window.initCustomers = initCustomers;
window.showAddCustomerModal = showAddCustomerModal;
window.editCustomer = editCustomer;
window.viewCustomer = viewCustomer;
window.deleteCustomer = deleteCustomer;
window.searchCustomers = searchCustomers;
window.showAddProductModalForCustomer = showAddProductModalForCustomer;
window.sendNotificationToCustomer = sendNotificationToCustomer;
