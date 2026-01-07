// Main Application JavaScript

let currentSection = 'dashboard';

// Initialize application
document.addEventListener('DOMContentLoaded', function() {
    // Check authentication status
    if (api.isAuthenticated()) {
        showDashboard();
    } else {
        showLogin();
    }
    
    // Setup login form
    setupLoginForm();
    
    // Setup navigation
    setupNavigation();
    
    // Setup global event listeners
    setupGlobalEventListeners();
});

// Show login screen
function showLogin() {
    document.getElementById('loginScreen').classList.remove('d-none');
    document.getElementById('dashboardScreen').classList.add('d-none');
}

// Show dashboard
function showDashboard() {
    document.getElementById('loginScreen').classList.add('d-none');
    document.getElementById('dashboardScreen').classList.remove('d-none');
    
    // Update user info
    const user = api.getCurrentUser();
    if (user) {
        document.getElementById('userFullName').textContent = user.fullName || user.username;
    }
    
    // Show dashboard section by default
    showSection('dashboard');
}

// Setup login form
function setupLoginForm() {
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const username = document.getElementById('username').value;
            const password = document.getElementById('password').value;
            
            if (!username || !password) {
                showLoginError('Please enter both username and password');
                return;
            }
            
            try {
                showLoading();
                await api.login(username, password);
                hideLoading();
                showDashboard();
                showSuccess('Login successful');
            } catch (error) {
                hideLoading();
                showLoginError('Invalid username or password');
                console.error('Login error:', error);
            }
        });
    }
}

// Setup navigation
function setupNavigation() {
    // Navigation links
    const navLinks = document.querySelectorAll('.navbar-nav .nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.getAttribute('onclick')?.match(/showSection\('([^']+)'\)/)?.[1];
            if (section) {
                showSection(section);
            }
        });
    });
}

// Setup global event listeners
function setupGlobalEventListeners() {
    // Handle form submissions in modals
    document.getElementById('productForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        saveProduct();
    });
    
    document.getElementById('customerForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        saveCustomer();
    });
    
    document.getElementById('paymentForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        savePayment();
    });
    
    document.getElementById('statusForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        updateStatus();
    });
    
    // Handle escape key for modals
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            const openModal = document.querySelector('.modal.show');
            if (openModal) {
                const modal = bootstrap.Modal.getInstance(openModal);
                if (modal) modal.hide();
            }
        }
    });
    
    // Handle browser back/forward
    window.addEventListener('popstate', function(e) {
        if (e.state && e.state.section) {
            showSection(e.state.section, false);
        }
    });
}

// Show specific section
async function showSection(sectionName, pushState = true) {
    try {
        // Hide all sections
        document.querySelectorAll('.content-section').forEach(section => {
            section.classList.add('d-none');
        });
        
        // Show selected section
        const targetSection = document.getElementById(sectionName + 'Section');
        if (targetSection) {
            targetSection.classList.remove('d-none');
        }
        
        // Update active navigation
        document.querySelectorAll('.navbar-nav .nav-link').forEach(link => {
            link.classList.remove('active');
        });
        
        const activeLink = document.querySelector(`[onclick="showSection('${sectionName}')"]`);
        if (activeLink) {
            activeLink.classList.add('active');
        }
        
        // Initialize section-specific functionality
        currentSection = sectionName;
        
        switch (sectionName) {
            case 'dashboard':
                await initDashboard();
                startAutoRefresh();
                break;
            case 'products':
                stopAutoRefresh();
                await initProducts();
                break;
            case 'customers':
                stopAutoRefresh();
                await initCustomers();
                break;
            case 'payments':
                stopAutoRefresh();
                await initPayments();
                break;
            case 'notifications':
                stopAutoRefresh();
                await initNotifications();
                break;
        }
        
        // Update browser history
        if (pushState) {
            history.pushState({ section: sectionName }, '', `#${sectionName}`);
        }
        
    } catch (error) {
        showError('Failed to load section');
        console.error('Show section error:', error);
    }
}

// Logout function
async function logout() {
    try {
        await api.logout();
        showLogin();
        showSuccess('Logged out successfully');
    } catch (error) {
        console.error('Logout error:', error);
        // Force logout even if API call fails
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
        showLogin();
    }
}

// Show profile
async function showProfile() {
    try {
        const user = await api.getProfile();
        
        const modalContent = `
            <div class="modal fade" id="profileModal" tabindex="-1">
                <div class="modal-dialog">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">User Profile</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div class="mb-3">
                                <label class="form-label">Username</label>
                                <input type="text" class="form-control" value="${user.username}" readonly>
                            </div>
                            <div class="mb-3">
                                <label class="form-label">Full Name</label>
                                <input type="text" class="form-control" id="profileFullName" value="${user.full_name}">
                            </div>
                            <div class="mb-3">
                                <label class="form-label">Email</label>
                                <input type="email" class="form-control" id="profileEmail" value="${user.email || ''}">
                            </div>
                            <div class="mb-3">
                                <label class="form-label">Phone</label>
                                <input type="tel" class="form-control" id="profilePhone" value="${user.phone || ''}">
                            </div>
                            <div class="mb-3">
                                <label class="form-label">Role</label>
                                <input type="text" class="form-control" value="${user.role}" readonly>
                            </div>
                            <div class="mb-3">
                                <label class="form-label">Member Since</label>
                                <input type="text" class="form-control" value="${api.formatDate(user.created_at)}" readonly>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                            <button type="button" class="btn btn-primary" onclick="updateProfile()">Update Profile</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Remove existing modal if present
        const existingModal = document.getElementById('profileModal');
        if (existingModal) {
            existingModal.remove();
        }
        
        // Add modal to body and show
        document.body.insertAdjacentHTML('beforeend', modalContent);
        const modal = new bootstrap.Modal(document.getElementById('profileModal'));
        modal.show();
        
        // Remove modal from DOM when hidden
        document.getElementById('profileModal').addEventListener('hidden.bs.modal', function() {
            this.remove();
        });
        
    } catch (error) {
        showError('Failed to load profile');
        console.error('Profile error:', error);
    }
}

// Update profile
async function updateProfile() {
    try {
        const profileData = {
            fullName: document.getElementById('profileFullName').value,
            email: document.getElementById('profileEmail').value,
            phone: document.getElementById('profilePhone').value
        };
        
        if (!profileData.fullName) {
            showError('Full name is required');
            return;
        }
        
        if (profileData.email && !api.validateEmail(profileData.email)) {
            showError('Please enter a valid email address');
            return;
        }
        
        showLoading();
        
        await api.updateProfile(profileData);
        
        hideLoading();
        showSuccess('Profile updated successfully');
        
        // Close modal
        const modal = bootstrap.Modal.getInstance(document.getElementById('profileModal'));
        if (modal) modal.hide();
        
        // Update displayed name
        document.getElementById('userFullName').textContent = profileData.fullName;
        
    } catch (error) {
        hideLoading();
        showError('Failed to update profile');
        console.error('Update profile error:', error);
    }
}

// Loading overlay functions
function showLoading() {
    document.getElementById('loadingOverlay').classList.remove('d-none');
}

function hideLoading() {
    document.getElementById('loadingOverlay').classList.add('d-none');
}

// Toast notification functions
function showSuccess(message) {
    const toast = document.getElementById('successToast');
    const toastBody = document.getElementById('successToastBody');
    toastBody.textContent = message;
    
    const bsToast = new bootstrap.Toast(toast);
    bsToast.show();
}

function showError(message) {
    const toast = document.getElementById('errorToast');
    const toastBody = document.getElementById('errorToastBody');
    toastBody.textContent = message;
    
    const bsToast = new bootstrap.Toast(toast);
    bsToast.show();
}

function showWarning(message) {
    // Create warning toast dynamically
    const toastContainer = document.querySelector('.toast-container');
    const warningToast = document.createElement('div');
    warningToast.className = 'toast';
    warningToast.innerHTML = `
        <div class="toast-header bg-warning text-dark">
            <i class="fas fa-exclamation-triangle me-2"></i>
            <strong class="me-auto">Warning</strong>
            <button type="button" class="btn-close" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body">${message}</div>
    `;
    
    toastContainer.appendChild(warningToast);
    
    const bsToast = new bootstrap.Toast(warningToast);
    bsToast.show();
    
    // Remove toast after it's hidden
    warningToast.addEventListener('hidden.bs.toast', function() {
        this.remove();
    });
}

// Login error display
function showLoginError(message) {
    const errorDiv = document.getElementById('loginError');
    errorDiv.textContent = message;
    errorDiv.classList.remove('d-none');
    
    // Hide after 5 seconds
    setTimeout(() => {
        errorDiv.classList.add('d-none');
    }, 5000);
}

// Keyboard shortcuts
document.addEventListener('keydown', function(e) {
    // Ctrl/Cmd + K for quick search
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        
        // Focus on search input based on current section
        switch (currentSection) {
            case 'products':
                document.getElementById('productSearch')?.focus();
                break;
            case 'customers':
                document.getElementById('customerSearch')?.focus();
                break;
            case 'payments':
                document.getElementById('paymentMethodFilter')?.focus();
                break;
        }
    }
    
    // Ctrl/Cmd + N for new item
    if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        
        switch (currentSection) {
            case 'products':
                showAddProductModal();
                break;
            case 'customers':
                showAddCustomerModal();
                break;
            case 'payments':
                showAddPaymentModal();
                break;
        }
    }
    
    // F5 for refresh
    if (e.key === 'F5') {
        e.preventDefault();
        
        switch (currentSection) {
            case 'dashboard':
                refreshDashboard();
                break;
            case 'products':
                loadProducts(currentPage, currentFilters);
                break;
            case 'customers':
                loadCustomers(currentPage, currentSearch);
                break;
            case 'payments':
                loadPayments(currentPage, currentFilters);
                break;
            case 'notifications':
                loadNotifications(currentPage, currentFilters);
                break;
        }
    }
});

// Handle browser online/offline status
window.addEventListener('online', function() {
    showSuccess('Connection restored');
});

window.addEventListener('offline', function() {
    showWarning('Connection lost. Some features may not work.');
});

// Periodic health check
setInterval(async function() {
    try {
        const response = await fetch(`${api.baseURL}/health`);
        if (!response.ok) {
            showWarning('Server connection issues detected');
        }
    } catch (error) {
        console.error('Health check error:', error);
    }
}, 5 * 60 * 1000); // Check every 5 minutes

// Export functions for global access
window.showSection = showSection;
window.logout = logout;
window.showProfile = showProfile;
window.updateProfile = updateProfile;
window.showLoading = showLoading;
window.hideLoading = hideLoading;
window.showSuccess = showSuccess;
window.showError = showError;
window.showWarning = showWarning;
