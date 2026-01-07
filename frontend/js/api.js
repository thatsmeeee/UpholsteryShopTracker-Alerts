// API Service for Upholstery Shop Tracking System

class ApiService {
    constructor() {
        this.baseURL = 'http://localhost:3001/api';
        this.token = localStorage.getItem('authToken');
    }

    // Generic request method
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        if (this.token) {
            config.headers.Authorization = `Bearer ${this.token}`;
        }

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Request failed');
            }

            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // Authentication methods
    async login(username, password) {
        const data = await this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
        
        if (data.token) {
            this.token = data.token;
            localStorage.setItem('authToken', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
        }
        
        return data;
    }

    async logout() {
        this.token = null;
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
    }

    async getProfile() {
        return await this.request('/auth/profile');
    }

    // Customer methods
    async getCustomers(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return await this.request(`/customers?${queryString}`);
    }

    async getCustomer(id) {
        return await this.request(`/customers/${id}`);
    }

    async createCustomer(customerData) {
        return await this.request('/customers', {
            method: 'POST',
            body: JSON.stringify(customerData)
        });
    }

    async updateCustomer(id, customerData) {
        return await this.request(`/customers/${id}`, {
            method: 'PUT',
            body: JSON.stringify(customerData)
        });
    }

    async deleteCustomer(id) {
        return await this.request(`/customers/${id}`, {
            method: 'DELETE'
        });
    }

    async getCustomerStats() {
        return await this.request('/customers/stats');
    }

    // Product methods
    async getProducts(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return await this.request(`/products?${queryString}`);
    }

    async getProduct(id) {
        return await this.request(`/products/${id}`);
    }

    async createProduct(productData) {
        return await this.request('/products', {
            method: 'POST',
            body: JSON.stringify(productData)
        });
    }

    async updateProduct(id, productData) {
        return await this.request(`/products/${id}`, {
            method: 'PUT',
            body: JSON.stringify(productData)
        });
    }

    async updateProductStatus(id, statusData) {
        return await this.request(`/products/${id}/status`, {
            method: 'PUT',
            body: JSON.stringify(statusData)
        });
    }

    async deleteProduct(id) {
        return await this.request(`/products/${id}`, {
            method: 'DELETE'
        });
    }

    async getProductStats() {
        return await this.request('/products/stats');
    }

    // Payment methods
    async getPayments(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return await this.request(`/payments?${queryString}`);
    }

    async getPayment(id) {
        return await this.request(`/payments/${id}`);
    }

    async createPayment(paymentData) {
        return await this.request('/payments', {
            method: 'POST',
            body: JSON.stringify(paymentData)
        });
    }

    async updatePayment(id, paymentData) {
        return await this.request(`/payments/${id}`, {
            method: 'PUT',
            body: JSON.stringify(paymentData)
        });
    }

    async deletePayment(id) {
        return await this.request(`/payments/${id}`, {
            method: 'DELETE'
        });
    }

    async getPaymentStats() {
        return await this.request('/payments/stats');
    }

    // Notification methods
    async getNotifications(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return await this.request(`/notifications?${queryString}`);
    }

    async sendEmailNotification(notificationData) {
        return await this.request('/notifications/email', {
            method: 'POST',
            body: JSON.stringify(notificationData)
        });
    }

    async sendSMSNotification(notificationData) {
        return await this.request('/notifications/sms', {
            method: 'POST',
            body: JSON.stringify(notificationData)
        });
    }

    async sendStatusUpdateNotification(notificationData) {
        return await this.request('/notifications/status-update', {
            method: 'POST',
            body: JSON.stringify(notificationData)
        });
    }

    async getNotificationStats() {
        return await this.request('/notifications/stats');
    }

    // Dashboard methods
    async getDashboardStats() {
        return await this.request('/dashboard');
    }

    async getWeeklySummary() {
        return await this.request('/dashboard/weekly-summary');
    }

    async getMonthlySummary() {
        return await this.request('/dashboard/monthly-summary');
    }

    // Utility methods
    isAuthenticated() {
        return !!this.token;
    }

    getCurrentUser() {
        const user = localStorage.getItem('user');
        return user ? JSON.parse(user) : null;
    }

    getAuthHeader() {
        return this.token ? `Bearer ${this.token}` : null;
    }

    // Error handling
    handleApiError(error, defaultMessage = 'An error occurred') {
        console.error('API Error:', error);
        const message = error.message || defaultMessage;
        return message;
    }

    // Date formatting helpers
    formatDate(dateString) {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    }

    formatDateTime(dateString) {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    formatCurrency(amount) {
        if (amount === null || amount === undefined) return '$0.00';
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD'
        }).format(amount);
    }

    // Validation helpers
    validateEmail(email) {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    }

    validatePhone(phone) {
        const re = /^[\d\s\-\+\(\)]+$/;
        return re.test(phone) && phone.replace(/\D/g, '').length >= 10;
    }

    validateRequired(value) {
        return value !== null && value !== undefined && value.toString().trim() !== '';
    }

    // Pagination helpers
    buildPaginationParams(page, limit, search = '', filters = {}) {
        const params = {
            page: page || 1,
            limit: limit || 50
        };

        if (search) {
            params.search = search;
        }

        Object.keys(filters).forEach(key => {
            if (filters[key]) {
                params[key] = filters[key];
            }
        });

        return params;
    }

    // File upload helper (for future use)
    async uploadFile(file, type = 'general') {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('type', type);

        const response = await fetch(`${this.baseURL}/upload`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${this.token}`
            },
            body: formData
        });

        if (!response.ok) {
            throw new Error('File upload failed');
        }

        return await response.json();
    }

    // Export data helpers
    async exportData(type, format = 'csv', filters = {}) {
        const params = new URLSearchParams({
            format,
            ...filters
        });

        const response = await fetch(`${this.baseURL}/${type}/export?${params}`, {
            headers: {
                Authorization: `Bearer ${this.token}`
            }
        });

        if (!response.ok) {
            throw new Error('Export failed');
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${type}_export.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    }
}

// Create global API instance
const api = new ApiService();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ApiService;
}
