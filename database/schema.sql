-- GasLink Database Schema
-- PostgreSQL database for gas cylinder delivery app in Bangladesh

-- Users table (both customers and distributors)
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(20) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    nid VARCHAR(50) NOT NULL,
    user_type VARCHAR(20) NOT NULL CHECK (user_type IN ('customer', 'distributor')),
    email VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    is_verified BOOLEAN DEFAULT FALSE
);

-- Distributor specific information
CREATE TABLE distributors (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    shop_name VARCHAR(255) NOT NULL,
    shop_address TEXT NOT NULL,
    shop_latitude DECIMAL(10, 8),
    shop_longitude DECIMAL(11, 8),
    trade_license VARCHAR(100),
    tin_number VARCHAR(50),
    berc_license VARCHAR(100),
    business_type VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Gas products available from distributors
CREATE TABLE gas_products (
    id SERIAL PRIMARY KEY,
    distributor_id INTEGER REFERENCES distributors(id) ON DELETE CASCADE,
    company VARCHAR(100) NOT NULL,
    weight VARCHAR(20) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    stock_quantity INTEGER DEFAULT 0,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Customer gas requests
CREATE TABLE gas_requests (
    id SERIAL PRIMARY KEY,
    customer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    company VARCHAR(100) NOT NULL,
    weight VARCHAR(20) NOT NULL,
    delivery_address TEXT NOT NULL,
    delivery_latitude DECIMAL(10, 8),
    delivery_longitude DECIMAL(11, 8),
    notification_range_km INTEGER DEFAULT 1,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'completed', 'cancelled')),
    preferred_price DECIMAL(10, 2),
    urgent_delivery BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Distributor responses to gas requests
CREATE TABLE request_responses (
    id SERIAL PRIMARY KEY,
    request_id INTEGER REFERENCES gas_requests(id) ON DELETE CASCADE,
    distributor_id INTEGER REFERENCES distributors(id) ON DELETE CASCADE,
    offered_price DECIMAL(10, 2) NOT NULL,
    transportation_cost DECIMAL(10, 2) DEFAULT 0,
    estimated_delivery_time INTEGER, -- in minutes
    response_status VARCHAR(20) DEFAULT 'pending' CHECK (response_status IN ('pending', 'accepted', 'declined')),
    message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Orders (accepted requests)
CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    request_id INTEGER REFERENCES gas_requests(id) ON DELETE CASCADE,
    response_id INTEGER REFERENCES request_responses(id) ON DELETE CASCADE,
    customer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    distributor_id INTEGER REFERENCES distributors(id) ON DELETE CASCADE,
    total_price DECIMAL(10, 2) NOT NULL,
    delivery_status VARCHAR(20) DEFAULT 'preparing' CHECK (delivery_status IN ('preparing', 'out_for_delivery', 'delivered', 'cancelled')),
    payment_status VARCHAR(20) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'refunded')),
    delivery_latitude DECIMAL(10, 8),
    delivery_longitude DECIMAL(11, 8),
    estimated_delivery_time TIMESTAMP,
    actual_delivery_time TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Notifications
CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50) NOT NULL,
    related_id INTEGER, -- Can be request_id, order_id, etc.
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Phone verification codes
CREATE TABLE phone_verifications (
    id SERIAL PRIMARY KEY,
    phone VARCHAR(20) NOT NULL,
    code VARCHAR(10) NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Government gas prices (AI integration)
CREATE TABLE government_gas_prices (
    id SERIAL PRIMARY KEY,
    company VARCHAR(100) NOT NULL,
    weight VARCHAR(20) NOT NULL,
    official_price DECIMAL(10, 2) NOT NULL,
    effective_date DATE NOT NULL,
    source VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Delivery tracking
CREATE TABLE delivery_tracking (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) NOT NULL
);

-- Reviews and ratings
CREATE TABLE reviews (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    customer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    distributor_id INTEGER REFERENCES distributors(id) ON DELETE CASCADE,
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    review_text TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_type ON users(user_type);
CREATE INDEX idx_distributors_user_id ON distributors(user_id);
CREATE INDEX idx_gas_products_distributor_id ON gas_products(distributor_id);
CREATE INDEX idx_gas_requests_customer_id ON gas_requests(customer_id);
CREATE INDEX idx_gas_requests_status ON gas_requests(status);
CREATE INDEX idx_request_responses_request_id ON request_responses(request_id);
CREATE INDEX idx_request_responses_distributor_id ON request_responses(distributor_id);
CREATE INDEX idx_orders_customer_id ON orders(customer_id);
CREATE INDEX idx_orders_distributor_id ON orders(distributor_id);
CREATE INDEX idx_orders_status ON orders(delivery_status);
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_phone_verifications_phone ON phone_verifications(phone);
CREATE INDEX idx_delivery_tracking_order_id ON delivery_tracking(order_id);

-- Create trigger for updating updated_at columns
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply the trigger to all tables with updated_at column
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_distributors_updated_at BEFORE UPDATE ON distributors
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_gas_products_updated_at BEFORE UPDATE ON gas_products
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_gas_requests_updated_at BEFORE UPDATE ON gas_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_request_responses_updated_at BEFORE UPDATE ON request_responses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample data
INSERT INTO users (name, phone, password, nid, user_type, is_verified) VALUES
('John Doe', '+8801712345678', 'hashed_password_1', '1234567890123', 'customer', TRUE),
('Jane Smith', '+8801812345678', 'hashed_password_2', '9876543210987', 'customer', TRUE),
('Gas Hub Ltd', '+8801912345678', 'hashed_password_3', '4567890123456', 'distributor', TRUE),
('Quick Gas Supply', '+8801612345678', 'hashed_password_4', '7890123456789', 'distributor', TRUE);

INSERT INTO distributors (user_id, shop_name, shop_address, shop_latitude, shop_longitude, trade_license, tin_number, berc_license) VALUES
(3, 'Gas Hub Ltd', 'Dhanmondi, Dhaka', 23.7547, 90.3787, 'TL-2023-001', 'TIN-123456', 'BERC-2023-001'),
(4, 'Quick Gas Supply', 'Mirpur, Dhaka', 23.8041, 90.3659, 'TL-2023-002', 'TIN-654321', 'BERC-2023-002');

INSERT INTO gas_products (distributor_id, company, weight, price, stock_quantity) VALUES
(1, 'Bashundhara LP Gas', '12kg', 850.00, 15),
(1, 'OTAL Gas', '12kg', 870.00, 10),
(1, 'Bashundhara LP Gas', '20kg', 1400.00, 8),
(2, 'Kustia Gas', '12kg', 860.00, 12),
(2, 'Navana LP Gas', '15kg', 1050.00, 6);

INSERT INTO government_gas_prices (company, weight, official_price, effective_date, source) VALUES
('Bashundhara LP Gas', '12kg', 825.00, '2024-01-01', 'Bangladesh Energy Regulatory Commission'),
('OTAL Gas', '12kg', 835.00, '2024-01-01', 'Bangladesh Energy Regulatory Commission'),
('Kustia Gas', '12kg', 830.00, '2024-01-01', 'Bangladesh Energy Regulatory Commission'),
('Navana LP Gas', '15kg', 1025.00, '2024-01-01', 'Bangladesh Energy Regulatory Commission'),
('Bashundhara LP Gas', '20kg', 1375.00, '2024-01-01', 'Bangladesh Energy Regulatory Commission');
