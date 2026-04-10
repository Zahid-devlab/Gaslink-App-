// Global Variables
let currentUser = null;
let verificationCode = null;
let distributorVerificationCode = null;
let currentLocation = null;
let gasRequests = [];
let distributorProducts = [];
let notifications = [];

// Page Navigation
function showPage(pageId) {
    const pages = document.querySelectorAll('.page');
    pages.forEach(page => page.classList.remove('active'));
    
    const targetPage = document.getElementById(pageId);
    if (targetPage) {
        targetPage.classList.add('active');
    }
}

// Initialize App
document.addEventListener('DOMContentLoaded', function() {
    // Check if user is logged in
    const loggedInUser = localStorage.getItem('currentUser');
    if (loggedInUser) {
        currentUser = JSON.parse(loggedInUser);
        if (currentUser.userType === 'customer') {
            showPage('customerHomePage');
            loadCustomerData();
        } else if (currentUser.userType === 'distributor') {
            showPage('distributorHomePage');
            loadDistributorData();
        }
    } else {
        showPage('landingPage');
    }
    
    // Setup event listeners
    setupEventListeners();
    
    // Get user location
    getCurrentLocation();
});

// Setup Event Listeners
function setupEventListeners() {
    // Login Form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    // Customer Signup Form
    const customerSignupForm = document.getElementById('customerSignupForm');
    if (customerSignupForm) {
        customerSignupForm.addEventListener('submit', handleCustomerSignup);
    }
    
    // Distributor Signup Form
    const distributorSignupForm = document.getElementById('distributorSignupForm');
    if (distributorSignupForm) {
        distributorSignupForm.addEventListener('submit', handleDistributorSignup);
    }
    
    // Gas Request Form
    const gasRequestForm = document.getElementById('gasRequestForm');
    if (gasRequestForm) {
        gasRequestForm.addEventListener('submit', handleGasRequest);
        
        // Location type change
        const locationRadios = document.querySelectorAll('input[name="locationType"]');
        locationRadios.forEach(radio => {
            radio.addEventListener('change', handleLocationTypeChange);
        });
        
        // Range slider
        const rangeSlider = document.getElementById('deliveryRange');
        if (rangeSlider) {
            rangeSlider.addEventListener('input', handleRangeChange);
        }
    }
    
    // Add Product Form
    const addProductForm = document.getElementById('addProductForm');
    if (addProductForm) {
        addProductForm.addEventListener('submit', handleAddProduct);
    }
    
    // Phone number inputs for verification
    const customerPhone = document.getElementById('customerPhone');
    if (customerPhone) {
        customerPhone.addEventListener('blur', () => checkPhoneNumberForVerification('customer'));
    }
    
    const distributorPhone = document.getElementById('distributorPhone');
    if (distributorPhone) {
        distributorPhone.addEventListener('blur', () => checkPhoneNumberForVerification('distributor'));
    }
}

// ========== AI FUNCTIONS FOR GAS LINK ==========

// Function to get AI-powered best deal recommendations
async function getAIBestDeals(responses, customerLocation) {
    try {
        const response = await fetch('/api/ai/analyze-responses', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({
                responses: responses,
                customerLocation: customerLocation || 'Dhaka, Bangladesh'
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            displayAIRankings(data.analysis);
            return data.analysis;
        } else {
            console.error('AI analysis failed:', data.error);
            return null;
        }
    } catch (error) {
        console.error('Error calling AI API:', error);
        return null;
    }
}

// Function to display AI rankings in the UI
function displayAIRankings(analysis) {
    let rankingsContainer = document.getElementById('ai-rankings');
    
    // Create container if it doesn't exist
    if (!rankingsContainer) {
        const responsesSection = document.getElementById('distributorResponses');
        if (responsesSection) {
            const aiDiv = document.createElement('div');
            aiDiv.id = 'ai-rankings';
            aiDiv.className = 'ai-rankings-section';
            responsesSection.insertBefore(aiDiv, responsesSection.firstChild);
            rankingsContainer = aiDiv;
        }
    }
    
    if (!rankingsContainer) return;
    
    if (!analysis || !analysis.ranked_responses || analysis.ranked_responses.length === 0) {
        rankingsContainer.innerHTML = '<div class="ai-card"><p>🤖 No AI recommendations available</p></div>';
        return;
    }
    
    let html = '<div class="ai-card"><h3>🤖 AI-Powered Best Deal Recommendations</h3>';
    html += '<div class="rankings-list">';
    
    analysis.ranked_responses.forEach((response, index) => {
        const rankClass = index === 0 ? 'best-deal-card' : 'deal-card';
        const medal = index === 0 ? '🏆' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}`;
        
        const totalCost = (response.offered_price || 0) + (response.transportation_cost || 0);
        
        html += `
            <div class="${rankClass}">
                <div class="rank-badge">${medal}</div>
                <div class="deal-content">
                    <div class="distributor-name">${response.distributor_name || 'Unknown Distributor'}</div>
                    <div class="price-info">💰 Total: BDT ${totalCost}</div>
                    <div class="price-breakdown">(Price: BDT ${response.offered_price || 0} + Transport: BDT ${response.transportation_cost || 0})</div>
                    <div class="distance-info">📍 ${response.distance || '?'} km away</div>
                    <div class="ai-recommendation">💡 ${response.recommendation || response.ai_ranking?.recommendation || 'Consider this option'}</div>
                    <div class="value-score">⭐ Value Score: ${(response.value_score || response.ai_ranking?.value_score || 'N/A')}/10</div>
                </div>
            </div>
        `;
    });
    
    html += '</div>';
    
    if (analysis.best_deal) {
        html += `<div class="best-deal-summary">🏆 <strong>AI Recommendation:</strong> ${analysis.best_deal.reasoning || 'AI selected this as the top choice'}</div>`;
    }
    
    if (analysis.price_analysis) {
        html += `<div class="price-analysis">📊 <strong>Market Analysis:</strong> ${analysis.price_analysis.government_comparison || 'Price comparison available'}</div>`;
    }
    
    html += '</div>';
    
    rankingsContainer.innerHTML = html;
}

// Function to get government price comparison
async function getGovernmentPriceComparison(company, weight) {
    try {
        const response = await fetch(`/api/ai/price-comparison/${encodeURIComponent(company)}/${weight}`);
        const data = await response.json();
        
        if (data.success) {
            displayPriceComparison(data);
        }
        return data;
    } catch (error) {
        console.error('Error getting price comparison:', error);
    }
}

// Function to display price comparison
function displayPriceComparison(priceData) {
    let comparisonContainer = document.getElementById('price-comparison');
    
    if (!comparisonContainer) {
        const requestForm = document.getElementById('gasRequestForm');
        if (requestForm) {
            const div = document.createElement('div');
            div.id = 'price-comparison';
            div.className = 'price-comparison-card';
            requestForm.parentNode.insertBefore(div, requestForm.nextSibling);
            comparisonContainer = div;
        }
    }
    
    if (!comparisonContainer) return;
    
    comparisonContainer.innerHTML = `
        <div class="price-card">
            <h4>🏛️ Government Reference Price</h4>
            <div class="price-detail">
                <span class="company-name">${priceData.official_price.company}</span>
                <span class="weight">${priceData.official_price.weight}</span>
                <span class="price">BDT ${priceData.official_price.official_price}</span>
            </div>
            <div class="price-source">
                <small>Source: ${priceData.source} | Updated: ${new Date(priceData.last_updated).toLocaleDateString()}</small>
            </div>
        </div>
    `;
}

// Function to get delivery recommendations
async function getDeliveryRecommendations(customerLocation, distributorLocation) {
    try {
        const response = await fetch('/api/ai/delivery-recommendations', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                customerLocation: customerLocation,
                distributorLocation: distributorLocation,
                timeOfDay: new Date().toLocaleTimeString()
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            displayDeliveryTips(data.recommendations);
        }
        return data;
    } catch (error) {
        console.error('Error getting delivery recommendations:', error);
    }
}

// Function to display delivery tips
function displayDeliveryTips(recommendations) {
    let tipsContainer = document.getElementById('delivery-tips');
    
    if (!tipsContainer) {
        const responsesSection = document.getElementById('distributorResponses');
        if (responsesSection) {
            const div = document.createElement('div');
            div.id = 'delivery-tips';
            responsesSection.appendChild(div);
            tipsContainer = div;
        }
    }
    
    if (!tipsContainer) return;
    
    let html = '<div class="delivery-tips-card">';
    html += '<h4>🚚 AI Delivery Recommendations</h4>';
    html += `<p>⏱️ Estimated time: ${recommendations.estimated_time_minutes || '?'} minutes</p>`;
    html += `<p>🚦 Traffic: ${recommendations.traffic_conditions || 'Moderate'}</p>`;
    html += `<p>🗺️ Best route: ${recommendations.best_delivery_route || 'Use main roads'}</p>`;
    
    if (recommendations.delivery_challenges && recommendations.delivery_challenges.length > 0) {
        html += '<p>⚠️ Challenges: ' + recommendations.delivery_challenges.join(', ') + '</p>';
    }
    
    if (recommendations.recommendations && recommendations.recommendations.length > 0) {
        html += '<p>💡 Tips: ' + recommendations.recommendations.join(', ') + '</p>';
    }
    
    html += `<p>🎯 Confidence score: ${recommendations.confidence_score || '7'}/10</p>`;
    html += '</div>';
    
    tipsContainer.innerHTML = html;
}

// ========== END AI FUNCTIONS ==========

// Authentication Functions
function handleLogin(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const phone = formData.get('phone');
    const password = formData.get('password');
    
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    
    const user = users.find(u => u.phone === phone && u.password === password);
    
    if (user) {
        currentUser = user;
        localStorage.setItem('currentUser', JSON.stringify(user));
        
        if (user.userType === 'customer') {
            showPage('customerHomePage');
            loadCustomerData();
            showNotification('Login successful!', 'success');
        } else if (user.userType === 'distributor') {
            showPage('distributorHomePage');
            loadDistributorData();
            showNotification('Login successful!', 'success');
        }
    } else {
        showNotification('Invalid phone number or password', 'error');
    }
}

function handleCustomerSignup(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const name = formData.get('name');
    const phone = formData.get('phone');
    const nid = formData.get('nid');
    const verificationCodeInput = formData.get('verificationCode');
    const password = formData.get('password');
    
    if (verificationCodeInput != verificationCode) {
        showNotification('Invalid verification code', 'error');
        return;
    }
    
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    if (users.find(u => u.phone === phone)) {
        showNotification('User with this phone number already exists', 'error');
        return;
    }
    
    const newUser = {
        id: Date.now(),
        name,
        phone,
        nid,
        password,
        userType: 'customer',
        createdAt: new Date().toISOString()
    };
    
    users.push(newUser);
    localStorage.setItem('users', JSON.stringify(users));
    
    showNotification('Account created successfully! Please login.', 'success');
    showPage('loginPage');
    
    e.target.reset();
    verificationCode = null;
}

function handleDistributorSignup(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const name = formData.get('name');
    const phone = formData.get('phone');
    const shopName = formData.get('shopName');
    const shopLocation = formData.get('shopLocation');
    const tradeLicense = formData.get('tradeLicense');
    const tinNumber = formData.get('tinNumber');
    const nid = formData.get('nid');
    const bercLicense = formData.get('bercLicense');
    const verificationCodeInput = formData.get('verificationCode');
    const password = formData.get('password');
    
    if (verificationCodeInput != distributorVerificationCode) {
        showNotification('Invalid verification code', 'error');
        return;
    }
    
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    if (users.find(u => u.phone === phone)) {
        showNotification('User with this phone number already exists', 'error');
        return;
    }
    
    const newUser = {
        id: Date.now(),
        name,
        phone,
        shopName,
        shopLocation,
        tradeLicense,
        tinNumber,
        nid,
        bercLicense,
        password,
        userType: 'distributor',
        createdAt: new Date().toISOString()
    };
    
    users.push(newUser);
    localStorage.setItem('users', JSON.stringify(users));
    
    showNotification('Distributor account created successfully! Please login.', 'success');
    showPage('loginPage');
    
    e.target.reset();
    distributorVerificationCode = null;
}

// Phone Verification
function checkPhoneNumberForVerification(type) {
    const phoneInput = document.getElementById(type === 'customer' ? 'customerPhone' : 'distributorPhone');
    const verificationGroup = document.getElementById(type === 'customer' ? 'phoneVerificationGroup' : 'distributorPhoneVerificationGroup');
    
    if (phoneInput.value && phoneInput.value.length >= 11) {
        verificationGroup.style.display = 'block';
    } else {
        verificationGroup.style.display = 'none';
    }
}

function sendVerificationCode() {
    const phoneInput = document.getElementById('customerPhone');
    const phone = phoneInput.value;
    
    if (!phone || phone.length < 11) {
        showNotification('Please enter a valid phone number', 'error');
        return;
    }
    
    verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    
    showNotification(`Verification code sent to ${phone}: ${verificationCode} (Demo: showing code for testing)`, 'success');
    
    document.getElementById('passwordGroup').style.display = 'block';
}

function sendDistributorVerificationCode() {
    const phoneInput = document.getElementById('distributorPhone');
    const phone = phoneInput.value;
    
    if (!phone || phone.length < 11) {
        showNotification('Please enter a valid phone number', 'error');
        return;
    }
    
    distributorVerificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    
    showNotification(`Verification code sent to ${phone}: ${distributorVerificationCode} (Demo: showing code for testing)`, 'success');
    
    document.getElementById('distributorPasswordGroup').style.display = 'block';
}

// Location Functions
function getCurrentLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                currentLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };
            },
            (error) => {
                console.log('Error getting location:', error);
            }
        );
    }
}

function handleLocationTypeChange(e) {
    const customLocationGroup = document.getElementById('customLocationGroup');
    
    if (e.target.value === 'custom') {
        customLocationGroup.style.display = 'block';
    } else {
        customLocationGroup.style.display = 'none';
    }
}

function handleRangeChange(e) {
    const rangeValue = document.getElementById('rangeValue');
    rangeValue.textContent = `${e.target.value} km`;
}

// Gas Request Functions
function handleGasRequest(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const weight = formData.get('weight');
    const company = formData.get('company');
    const locationType = formData.get('locationType');
    const customLocation = formData.get('customLocation');
    const range = formData.get('range');
    
    let location = currentLocation;
    let locationText = 'Current Location';
    if (locationType === 'custom' && customLocation) {
        locationText = customLocation;
    } else {
        locationText = 'Dhaka, Bangladesh';
    }
    
    const request = {
        id: Date.now(),
        customerId: currentUser.id,
        customerName: currentUser.name,
        customerPhone: currentUser.phone,
        weight,
        company,
        location: locationText,
        range: parseInt(range),
        status: 'pending',
        createdAt: new Date().toISOString()
    };
    
    gasRequests.push(request);
    localStorage.setItem('gasRequests', JSON.stringify(gasRequests));
    
    sendNotificationsToDistributors(request);
    
    showNotification('Gas request sent successfully!', 'success');
    
    document.getElementById('distributorResponses').style.display = 'block';
    
    e.target.reset();
    document.getElementById('rangeValue').textContent = '1 km';
}

function sendNotificationsToDistributors(request) {
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const distributors = users.filter(u => u.userType === 'distributor');
    
    distributors.forEach(distributor => {
        const notification = {
            id: Date.now() + Math.random(),
            distributorId: distributor.id,
            requestId: request.id,
            message: `New gas request: ${request.weight} ${request.company} cylinder`,
            status: 'pending',
            createdAt: new Date().toISOString()
        };
        
        notifications.push(notification);
    });
    
    localStorage.setItem('notifications', JSON.stringify(notifications));
    
    setTimeout(() => {
        simulateDistributorResponses(request);
    }, 3000);
}

function simulateDistributorResponses(request) {
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const distributors = users.filter(u => u.userType === 'distributor').slice(0, 3);
    
    const responses = distributors.map((distributor, index) => ({
        id: Date.now() + index,
        requestId: request.id,
        distributor_id: index + 1,
        distributor_name: distributor.shopName || distributor.name,
        distributor_phone: distributor.phone,
        distributor_location: distributor.shopLocation || 'Dhaka',
        offered_price: 700 + Math.floor(Math.random() * 300),
        distance: (1 + Math.random() * 4).toFixed(1),
        transportation_cost: Math.floor(Math.random() * 50) + 10,
        status: 'accepted',
        respondedAt: new Date().toISOString()
    }));
    
    displayDistributorResponses(responses);
    
    // Call AI to analyze and rank the responses
    getAIBestDeals(responses, request.location);
    
    // Get price comparison for the requested company and weight
    getGovernmentPriceComparison(request.company, request.weight);
    
    // Get delivery recommendations for the first distributor
    if (responses.length > 0) {
        getDeliveryRecommendations(request.location, responses[0].distributor_location);
    }
}

function displayDistributorResponses(responses) {
    const responsesList = document.getElementById('responsesList');
    responsesList.innerHTML = '';
    
    responses.forEach(response => {
        const responseCard = document.createElement('div');
        responseCard.className = 'response-card';
        
        const totalCost = response.offered_price + response.transportation_cost;
        
        responseCard.innerHTML = `
            <div class="response-header">
                <span class="distributor-name">${response.distributor_name}</span>
                <span class="response-price">BDT ${response.offered_price}</span>
            </div>
            <div class="response-details">
                <div class="detail-item">
                    <i class="fas fa-map-marker-alt"></i>
                    <span>${response.distance} km away</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-truck"></i>
                    <span>Transport: BDT ${response.transportation_cost}</span>
                </div>
                <div class="detail-item">
                    <i class="fas fa-calculator"></i>
                    <span>Total: BDT ${totalCost}</span>
                </div>
            </div>
            <div class="response-actions">
                <button class="accept-button" onclick="acceptDistributor(${response.id})">
                    Accept Offer
                </button>
            </div>
        `;
        
        responsesList.appendChild(responseCard);
    });
}

function acceptDistributor(responseId) {
    showNotification('Distributor accepted! Contact information will be shared.', 'success');
}

// Distributor Functions
function loadDistributorData() {
    loadDistributorProducts();
    loadDistributorNotifications();
}

function loadDistributorProducts() {
    const products = JSON.parse(localStorage.getItem(`products_${currentUser.id}`) || '[]');
    distributorProducts = products;
    
    displayDistributorProducts();
}

function displayDistributorProducts() {
    const productsList = document.getElementById('productsList');
    if (!productsList) return;
    
    productsList.innerHTML = '';
    
    if (distributorProducts.length === 0) {
        productsList.innerHTML = '<p>No products added yet. Click "Add Product" to get started.</p>';
        return;
    }
    
    distributorProducts.forEach(product => {
        const productCard = document.createElement('div');
        productCard.className = 'product-card';
        
        productCard.innerHTML = `
            <div class="product-header">
                <span class="product-name">${product.company} - ${product.weight}</span>
                <span class="product-stock ${product.stock > 0 ? '' : 'out-of-stock'}">
                    ${product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                </span>
            </div>
            <div class="product-details">
                <p>Price: BDT ${product.price}</p>
                <p>Added: ${new Date(product.createdAt).toLocaleDateString()}</p>
            </div>
            <div class="product-actions">
                <button onclick="toggleProductStock(${product.id})">
                    ${product.stock > 0 ? 'Mark Out of Stock' : 'Mark In Stock'}
                </button>
                <button class="danger" onclick="deleteProduct(${product.id})">
                    Delete
                </button>
            </div>
        `;
        
        productsList.appendChild(productCard);
    });
}

function showAddProductForm() {
    document.getElementById('addProductModal').style.display = 'flex';
}

function hideAddProductForm() {
    document.getElementById('addProductModal').style.display = 'none';
    document.getElementById('addProductForm').reset();
}

function handleAddProduct(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const weight = formData.get('weight');
    const company = formData.get('company');
    const price = formData.get('price');
    const stock = formData.get('stock');
    
    const newProduct = {
        id: Date.now(),
        distributorId: currentUser.id,
        weight,
        company,
        price: parseInt(price),
        stock: parseInt(stock),
        createdAt: new Date().toISOString()
    };
    
    distributorProducts.push(newProduct);
    localStorage.setItem(`products_${currentUser.id}`, JSON.stringify(distributorProducts));
    
    displayDistributorProducts();
    hideAddProductForm();
    
    showNotification('Product added successfully!', 'success');
}

function toggleProductStock(productId) {
    const product = distributorProducts.find(p => p.id === productId);
    if (product) {
        product.stock = product.stock > 0 ? 0 : 10;
        localStorage.setItem(`products_${currentUser.id}`, JSON.stringify(distributorProducts));
        displayDistributorProducts();
    }
}

function deleteProduct(productId) {
    distributorProducts = distributorProducts.filter(p => p.id !== productId);
    localStorage.setItem(`products_${currentUser.id}`, JSON.stringify(distributorProducts));
    displayDistributorProducts();
    
    showNotification('Product deleted', 'success');
}

function loadDistributorNotifications() {
    const allNotifications = JSON.parse(localStorage.getItem('notifications') || '[]');
    const distributorNotifications = allNotifications.filter(n => n.distributorId === currentUser.id);
    
    if (distributorNotifications.length > 0) {
        const notificationsSection = document.getElementById('notificationsSection');
        if (notificationsSection) {
            notificationsSection.style.display = 'block';
        }
        displayDistributorNotifications(distributorNotifications);
    }
}

function displayDistributorNotifications(notifications) {
    const notificationsList = document.getElementById('notificationsList');
    if (!notificationsList) return;
    
    notificationsList.innerHTML = '';
    
    notifications.forEach(notification => {
        const notificationCard = document.createElement('div');
        notificationCard.className = 'notification-card';
        
        notificationCard.innerHTML = `
            <div class="notification-header">
                <span class="customer-info">${notification.message}</span>
                <span class="notification-time">${new Date(notification.createdAt).toLocaleTimeString()}</span>
            </div>
            <div class="notification-actions">
                <button class="accept-button" onclick="acceptRequest(${notification.requestId})">
                    Accept
                </button>
                <button class="secondary-button" onclick="declineRequest(${notification.requestId})">
                    Decline
                </button>
            </div>
        `;
        
        notificationsList.appendChild(notificationCard);
    });
}

function acceptRequest(requestId) {
    showNotification('Request accepted! Customer will be notified.', 'success');
}

function declineRequest(requestId) {
    showNotification('Request declined', 'info');
}

// Customer Functions
function loadCustomerData() {
    const requests = JSON.parse(localStorage.getItem('gasRequests') || '[]');
    const customerRequests = requests.filter(r => r.customerId === currentUser.id);
}

// Utility Functions
function logout() {
    currentUser = null;
    localStorage.removeItem('currentUser');
    showPage('landingPage');
    showNotification('Logged out successfully', 'success');
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        padding: 1rem 1.5rem;
        border-radius: 8px;
        color: white;
        font-weight: 500;
        z-index: 3000;
        animation: slideInRight 0.3s ease;
        max-width: 300px;
    `;
    
    switch (type) {
        case 'success':
            notification.style.background = '#28A745';
            break;
        case 'error':
            notification.style.background = '#DC3545';
            break;
        case 'info':
            notification.style.background = '#17A2B8';
            break;
        default:
            notification.style.background = '#6C757D';
    }
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// Add slide animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);