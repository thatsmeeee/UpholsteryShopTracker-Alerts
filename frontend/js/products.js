// Products JavaScript Module

let currentPage = 1;
let currentFilters = {};

// Initialize products section
async function initProducts() {
    try {
        showLoading();
        await loadProducts();
        await loadCustomersForSelect();
        hideLoading();
    } catch (error) {
        hideLoading();
        showError('Failed to load products');
        console.error('Products initialization error:', error);
    }
}

// Load products with pagination and filters
async function loadProducts(page = 1, filters = {}) {
    try {
        currentPage = page;
        currentFilters = filters;
        
        const params = api.buildPaginationParams(page, 50, '', filters);
        const data = await api.getProducts(params);
        
        updateProductsTable(data.products);
        updateProductsPagination(data.pagination);
    } catch (error) {
        showError('Failed to load products');
        console.error('Load products error:', error);
    }
}

// Update products table
function updateProductsTable(products) {
    const tbody = document.getElementById('productsTableBody');
    
    if (!products || products.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No products found</td></tr>';
        return;
    }
    
    tbody.innerHTML = products.map(product => `
        <tr>
            <td>
                <div class="fw-bold">${product.product_name}</div>
                <small class="text-muted">${product.product_type || ''}</small>
            </td>
            <td>
                <div>${product.customer_name}</div>
                <small class="text-muted">${product.customer_phone}</small>
            </td>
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
            <td>
                ${api.formatDate(product.estimated_completion_date)}
            </td>
            <td>
                <button class="action-btn btn-view" onclick="viewProduct(${product.id})" title="View">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="action-btn btn-edit" onclick="editProduct(${product.id})" title="Edit">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="action-btn btn-status" onclick="showStatusModal(${product.id})" title="Update Status">
                    <i class="fas fa-exchange-alt"></i>
                </button>
                <button class="action-btn btn-delete" onclick="deleteProduct(${product.id})" title="Delete">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

// Update products pagination
function updateProductsPagination(pagination) {
    const container = document.getElementById('productsPagination');
    
    if (pagination.pages <= 1) {
        container.innerHTML = '';
        return;
    }
    
    let paginationHTML = '<nav><ul class="pagination justify-content-center">';
    
    // Previous button
    if (pagination.page > 1) {
        paginationHTML += `
            <li class="page-item">
                <a class="page-link" href="#" onclick="loadProducts(${pagination.page - 1}, currentFilters)">Previous</a>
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
                <a class="page-link" href="#" onclick="loadProducts(${i}, currentFilters)">${i}</a>
            </li>
        `;
    }
    
    // Next button
    if (pagination.page < pagination.pages) {
        paginationHTML += `
            <li class="page-item">
                <a class="page-link" href="#" onclick="loadProducts(${pagination.page + 1}, currentFilters)">Next</a>
            </li>
        `;
    }
    
    paginationHTML += '</ul></nav>';
    container.innerHTML = paginationHTML;
}

// Load customers for product form select
async function loadCustomersForSelect() {
    try {
        const data = await api.getCustomers({ limit: 1000 });
        const select = document.getElementById('productCustomer');
        
        select.innerHTML = '<option value="">Select Customer</option>' +
            data.customers.map(customer => `
                <option value="${customer.id}">${customer.first_name} ${customer.last_name}</option>
            `).join('');
    } catch (error) {
        console.error('Load customers error:', error);
    }
}

// Show add product modal
function showAddProductModal() {
    document.getElementById('productModalTitle').textContent = 'Add Product';
    document.getElementById('productForm').reset();
    document.getElementById('productId').value = '';
    
    const modal = new bootstrap.Modal(document.getElementById('productModal'));
    modal.show();
}

// Edit product
async function editProduct(id) {
    try {
        showLoading();
        const product = await api.getProduct(id);
        
        document.getElementById('productModalTitle').textContent = 'Edit Product';
        document.getElementById('productId').value = product.id;
        document.getElementById('productCustomer').value = product.customer_id;
        document.getElementById('productName').value = product.product_name;
        document.getElementById('productDescription').value = product.description || '';
        document.getElementById('productType').value = product.product_type || '';
        document.getElementById('fabricType').value = product.fabric_type || '';
        document.getElementById('productColor').value = product.color || '';
        document.getElementById('estimatedCost').value = product.estimated_cost || '';
        document.getElementById('finalCost').value = product.final_cost || '';
        document.getElementById('productPriority').value = product.priority;
        document.getElementById('estimatedCompletionDate').value = product.estimated_completion_date || '';
        document.getElementById('productStatus').value = product.status;
        document.getElementById('productDimensions').value = product.dimensions || '';
        
        hideLoading();
        
        const modal = new bootstrap.Modal(document.getElementById('productModal'));
        modal.show();
    } catch (error) {
        hideLoading();
        showError('Failed to load product details');
        console.error('Edit product error:', error);
    }
}

// Save product
async function saveProduct() {
    try {
        const productId = document.getElementById('productId').value;
        const isEdit = !!productId;
        
        const productData = {
            customerId: document.getElementById('productCustomer').value,
            productName: document.getElementById('productName').value,
            description: document.getElementById('productDescription').value,
            productType: document.getElementById('productType').value,
            fabricType: document.getElementById('fabricType').value,
            color: document.getElementById('productColor').value,
            estimatedCost: parseFloat(document.getElementById('estimatedCost').value) || null,
            finalCost: parseFloat(document.getElementById('finalCost').value) || null,
            priority: document.getElementById('productPriority').value,
            estimatedCompletionDate: document.getElementById('estimatedCompletionDate').value || null,
            status: document.getElementById('productStatus').value,
            dimensions: document.getElementById('productDimensions').value
        };
        
        showLoading();
        
        if (isEdit) {
            await api.updateProduct(productId, productData);
            showSuccess('Product updated successfully');
        } else {
            await api.createProduct(productData);
            showSuccess('Product created successfully');
        }
        
        hideLoading();
        
        // Close modal and reload products
        const modal = bootstrap.Modal.getInstance(document.getElementById('productModal'));
        modal.hide();
        
        await loadProducts(currentPage, currentFilters);
    } catch (error) {
        hideLoading();
        showError('Failed to save product');
        console.error('Save product error:', error);
    }
}

// View product details
async function viewProduct(id) {
    try {
        showLoading();
        const product = await api.getProduct(id);
        
        // Create detailed view modal content
        const modalContent = `
            <div class="modal fade" id="productViewModal" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Product Details</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div class="row">
                                <div class="col-md-6">
                                    <h6>Product Information</h6>
                                    <p><strong>Name:</strong> ${product.product_name}</p>
                                    <p><strong>Type:</strong> ${product.product_type || 'N/A'}</p>
                                    <p><strong>Fabric:</strong> ${product.fabric_type || 'N/A'}</p>
                                    <p><strong>Color:</strong> ${product.color || 'N/A'}</p>
                                    <p><strong>Dimensions:</strong> ${product.dimensions || 'N/A'}</p>
                                    <p><strong>Description:</strong> ${product.description || 'N/A'}</p>
                                </div>
                                <div class="col-md-6">
                                    <h6>Status & Pricing</h6>
                                    <p><strong>Status:</strong> <span class="status-badge status-${product.status.toLowerCase().replace(' ', '-')}">${product.status}</span></p>
                                    <p><strong>Priority:</strong> <span class="priority-badge priority-${product.priority.toLowerCase()}">${product.priority}</span></p>
                                    <p><strong>Est. Cost:</strong> ${api.formatCurrency(product.estimated_cost)}</p>
                                    <p><strong>Final Cost:</strong> ${api.formatCurrency(product.final_cost)}</p>
                                    <p><strong>Est. Completion:</strong> ${api.formatDate(product.estimated_completion_date)}</p>
                                    <p><strong>Actual Completion:</strong> ${api.formatDate(product.actual_completion_date)}</p>
                                </div>
                            </div>
                            <div class="row mt-3">
                                <div class="col-md-6">
                                    <h6>Customer Information</h6>
                                    <p><strong>Name:</strong> ${product.customer_name}</p>
                                    <p><strong>Phone:</strong> ${product.customer_phone}</p>
                                    <p><strong>Email:</strong> ${product.customer_email || 'N/A'}</p>
                                    <p><strong>Address:</strong> ${product.customer_address || 'N/A'}</p>
                                </div>
                                <div class="col-md-6">
                                    <h6>Materials Used</h6>
                                    ${product.materials && product.materials.length > 0 ? 
                                        product.materials.map(material => `
                                            <p><strong>${material.material_name}:</strong> ${material.quantity_used} ${material.unit || 'unit'} (${api.formatCurrency(material.total_cost)})</p>
                                        `).join('') : 
                                        '<p>No materials recorded</p>'
                                    }
                                </div>
                            </div>
                            ${product.status_history && product.status_history.length > 0 ? `
                                <div class="mt-3">
                                    <h6>Status History</h6>
                                    <div class="table-responsive">
                                        <table class="table table-sm">
                                            <thead>
                                                <tr>
                                                    <th>Date</th>
                                                    <th>From</th>
                                                    <th>To</th>
                                                    <th>Changed By</th>
                                                    <th>Notes</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                ${product.status_history.map(history => `
                                                    <tr>
                                                        <td>${api.formatDateTime(history.timestamp)}</td>
                                                        <td>${history.old_status || 'N/A'}</td>
                                                        <td>${history.new_status}</td>
                                                        <td>${history.changed_by_name}</td>
                                                        <td>${history.notes || '-'}</td>
                                                    </tr>
                                                `).join('')}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ` : ''}
                            ${product.payments && product.payments.length > 0 ? `
                                <div class="mt-3">
                                    <h6>Payment History</h6>
                                    <div class="table-responsive">
                                        <table class="table table-sm">
                                            <thead>
                                                <tr>
                                                    <th>Date</th>
                                                    <th>Amount</th>
                                                    <th>Method</th>
                                                    <th>Created By</th>
                                                    <th>Notes</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                ${product.payments.map(payment => `
                                                    <tr>
                                                        <td>${api.formatDate(payment.payment_date)}</td>
                                                        <td>${api.formatCurrency(payment.amount)}</td>
                                                        <td>${payment.payment_method}</td>
                                                        <td>${payment.created_by_name}</td>
                                                        <td>${payment.notes || '-'}</td>
                                                    </tr>
                                                `).join('')}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ` : ''}
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                            <button type="button" class="btn btn-primary" onclick="editProduct(${product.id})">Edit Product</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Remove existing modal if present
        const existingModal = document.getElementById('productViewModal');
        if (existingModal) {
            existingModal.remove();
        }
        
        // Add modal to body and show
        document.body.insertAdjacentHTML('beforeend', modalContent);
        const modal = new bootstrap.Modal(document.getElementById('productViewModal'));
        modal.show();
        
        // Remove modal from DOM when hidden
        document.getElementById('productViewModal').addEventListener('hidden.bs.modal', function() {
            this.remove();
        });
        
        hideLoading();
    } catch (error) {
        hideLoading();
        showError('Failed to load product details');
        console.error('View product error:', error);
    }
}

// Show status update modal
function showStatusModal(productId) {
    document.getElementById('statusProductId').value = productId;
    document.getElementById('statusForm').reset();
    document.getElementById('sendNotification').checked = true;
    
    const modal = new bootstrap.Modal(document.getElementById('statusModal'));
    modal.show();
}

// Update product status
async function updateStatus() {
    try {
        const productId = document.getElementById('statusProductId').value;
        const newStatus = document.getElementById('newStatus').value;
        const notes = document.getElementById('statusNotes').value;
        const sendNotification = document.getElementById('sendNotification').checked;
        
        showLoading();
        
        await api.updateProductStatus(productId, {
            newStatus,
            notes
        });
        
        if (sendNotification) {
            try {
                await api.sendStatusUpdateNotification({
                    productId,
                    type: 'both'
                });
                showSuccess('Status updated and notification sent');
            } catch (notificationError) {
                console.error('Notification error:', notificationError);
                showSuccess('Status updated (notification failed)');
            }
        } else {
            showSuccess('Status updated successfully');
        }
        
        hideLoading();
        
        // Close modal and reload products
        const modal = bootstrap.Modal.getInstance(document.getElementById('statusModal'));
        modal.hide();
        
        await loadProducts(currentPage, currentFilters);
    } catch (error) {
        hideLoading();
        showError('Failed to update status');
        console.error('Update status error:', error);
    }
}

// Delete product
async function deleteProduct(id) {
    if (!confirm('Are you sure you want to delete this product? This action cannot be undone.')) {
        return;
    }
    
    try {
        showLoading();
        await api.deleteProduct(id);
        hideLoading();
        
        showSuccess('Product deleted successfully');
        await loadProducts(currentPage, currentFilters);
    } catch (error) {
        hideLoading();
        showError('Failed to delete product');
        console.error('Delete product error:', error);
    }
}

// Filter products
function filterProducts() {
    const filters = {
        search: document.getElementById('productSearch').value,
        status: document.getElementById('statusFilter').value,
        priority: document.getElementById('priorityFilter').value
    };
    
    loadProducts(1, filters);
}

// Search products (on Enter key)
document.addEventListener('DOMContentLoaded', function() {
    const searchInput = document.getElementById('productSearch');
    if (searchInput) {
        searchInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                filterProducts();
            }
        });
    }
});

// Export functions for use in app.js
window.initProducts = initProducts;
window.showAddProductModal = showAddProductModal;
window.editProduct = editProduct;
window.viewProduct = viewProduct;
window.deleteProduct = deleteProduct;
window.showStatusModal = showStatusModal;
window.updateStatus = updateStatus;
window.filterProducts = filterProducts;
