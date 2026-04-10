# GasLink - Gas Cylinder Delivery App for Bangladesh

A comprehensive gas cylinder delivery application connecting customers with verified distributors in Bangladesh, featuring AI-powered price analysis and real-time tracking.

## Features

### For Customers
- **Easy Registration**: Sign up with phone verification and NID
- **Smart Ordering**: Select cylinder weight, company, and delivery location
- **AI Price Analysis**: Get best deals with Google Gemini AI recommendations
- **Real-time Tracking**: Live map tracking of delivery progress
- **Government Price Comparison**: Compare with official BERC rates
- **Flexible Delivery**: Choose current location or custom address

### For Distributors
- **Business Registration**: Complete verification with trade license, TIN, BERC license
- **Product Management**: Add/update gas cylinder inventory
- **Request Notifications**: Real-time alerts for nearby customer requests
- **Accept/Decline Orders**: Manage incoming delivery requests
- **Business Dashboard**: Track orders and manage inventory

### Technical Features
- **AI Integration**: Google Gemini for price filtering and recommendations
- **Real-time Maps**: Live delivery tracking with Leaflet
- **Secure Authentication**: JWT-based login system
- **Phone Verification**: SMS verification for user registration
- **Responsive Design**: Mobile-friendly interface
- **PostgreSQL Database**: Robust data management
- **RESTful API**: Clean backend architecture

## Technology Stack

### Frontend
- **HTML5 & CSS3**: Modern responsive design
- **JavaScript (ES6+)**: Interactive client-side logic
- **Leaflet.js**: Real-time mapping
- **Font Awesome**: Icon library
- **International Orange**: Brand color scheme

### Backend
- **Node.js**: Runtime environment
- **Express.js**: Web framework
- **PostgreSQL**: Database
- **JWT**: Authentication
- **bcryptjs**: Password hashing
- **Google Gemini AI**: Price analysis
- **Twilio**: SMS verification (optional)

## Quick Start

### Prerequisites
- Node.js (v14 or higher)
- PostgreSQL (v12 or higher)
- Google Gemini API key
- Twilio account (for SMS verification)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd vibedetails
   ```

2. **Install dependencies**
   ```bash
   cd backend
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Set up database**
   ```bash
   # Create PostgreSQL database
   createdb gaslink
   
   # Import schema
   psql -d gaslink -f database/schema.sql
   ```

5. **Start the application**
   ```bash
   # Windows
   start.bat
   
   # Or manually:
   cd backend
   npm start
   ```

6. **Open in browser**
   Navigate to `http://localhost:3000`

## Configuration

### Environment Variables (.env)

```env
# Database
DATABASE_URL=postgresql://username:password@localhost:5432/gaslink

# JWT
JWT_SECRET=your-secret-key

# Google Gemini AI
GEMINI_API_KEY=your-gemini-api-key

# SMS Service (Twilio)
TWILIO_ACCOUNT_SID=your-twilio-sid
TWILIO_AUTH_TOKEN=your-twilio-token
TWILIO_PHONE_NUMBER=your-twilio-number

# Server
PORT=3000
NODE_ENV=development
```

## API Endpoints

### Authentication
- `POST /api/auth/send-verification` - Send SMS verification
- `POST /api/auth/verify-phone` - Verify phone number
- `POST /api/auth/register/customer` - Customer registration
- `POST /api/auth/register/distributor` - Distributor registration
- `POST /api/auth/login` - User login

### Gas Requests
- `POST /api/gas-requests` - Create gas request
- `GET /api/gas-requests/customer` - Get customer requests
- `GET /api/gas-requests/distributor` - Get distributor requests

### Products
- `GET /api/products/distributor` - Get distributor products
- `POST /api/products` - Add new product
- `PUT /api/products/:id` - Update product

### AI Services
- `POST /api/ai/analyze-responses` - Analyze distributor responses
- `GET /api/ai/government-prices` - Get government prices
- `POST /api/ai/delivery-recommendations` - Get delivery recommendations

### Notifications
- `GET /api/notifications` - Get user notifications
- `PUT /api/notifications/:id/read` - Mark notification as read

## Database Schema

The application uses PostgreSQL with the following main tables:
- `users` - Customer and distributor accounts
- `distributors` - Distributor business information
- `gas_products` - Available gas cylinders
- `gas_requests` - Customer delivery requests
- `request_responses` - Distributor responses
- `orders` - Confirmed orders
- `notifications` - System notifications
- `government_gas_prices` - Official price references

## AI Integration

### Google Gemini Features
1. **Price Analysis**: Compares distributor offers with government rates
2. **Value Ranking**: Ranks distributors by price, distance, and reliability
3. **Market Insights**: Provides market analysis and recommendations
4. **Delivery Optimization**: Suggests best delivery routes and timing

### AI-powered Features
- Smart deal filtering
- Transportation cost calculation
- Real-time price comparisons
- Delivery time predictions

## Map Integration

### Real-time Tracking
- Live vehicle position updates
- Route visualization
- Distance and time calculations
- Traffic condition monitoring

### Map Features
- Customer location marker
- Distributor location marker
- Delivery vehicle tracking
- Route path display

## Security Features

- **JWT Authentication**: Secure token-based authentication
- **Phone Verification**: SMS-based user verification
- **Password Hashing**: bcryptjs for secure password storage
- **Input Validation**: Server-side validation for all inputs
- **CORS Protection**: Cross-origin request security
- **Rate Limiting**: API request throttling

## Deployment

### Production Setup
1. Set `NODE_ENV=production`
2. Use PostgreSQL with SSL
3. Configure reverse proxy (nginx)
4. Set up SSL certificates
5. Configure environment variables
6. Set up monitoring and logging

### Docker Support
```dockerfile
# Dockerfile example
FROM node:16-alpine
WORKDIR /app
COPY backend/package*.json ./
RUN npm ci --only=production
COPY backend/ .
COPY frontend/ ./public
EXPOSE 3000
CMD ["npm", "start"]
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions:
- Email: support@gaslink.com
- Phone: +880-XXXX-XXXX
- Website: www.gaslink.com

## Acknowledgments

- Bangladesh Energy Regulatory Commission (BERC) for price references
- Google for Gemini AI API
- OpenStreetMap for map data
- Twilio for SMS services
- The open-source community for the tools and libraries used

---

**GasLink** - Connecting Bangladesh with reliable gas delivery solutions.
