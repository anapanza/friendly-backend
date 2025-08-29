# SPA with Vanilla JavaScript

A complete Single Page Application (SPA) built with vanilla JavaScript and Express.js for the backend.

## Project Structure

```
proyecto_integrador/
├── server/                    # Express backend
│   ├── server.js              # Main server (Port 3000)
│   ├── routes/                # API routes
│   │   ├── auth.js            # Authentication (/api/auth/*)
│   │   ├── users.js           # Users CRUD (/api/users/*)
│   │   ├── tasks.js           # Techniques CRUD (/api/tasks/*)
│   │   └── community.js       # Community (/api/community/*)
│   ├── middleware/            # Middlewares
│   │   └── auth.js            # JWT authentication
│   └── data/                  # Simulated database
│       └── database.js        # In-memory data
├── public/                    # Frontend (static files)
│   ├── index.html             # Main page
│   ├── css/
│   │   └── styles.css         # Global styles
│   └── js/
│       ├── app.js             # Main application
│       ├── utils/             # Utilities
│       │   ├── api.js         # HTTP client
│       │   ├── auth.js        # Authentication handling
│       │   └── router.js      # Client-side router
│       └── views/             # SPA views
│           ├── login.js       # Login view
│           ├── register.js    # Register view
│           ├── dashboard.js   # Main dashboard
│           ├── learning.js    # Learning techniques
│           ├── community.js   # Community
│           └── admin.js       # Admin panel
├── package.json               # Dependencies and scripts
└── README.md                  # This file
```

## Installation & Running

### 1. Install Dependencies

```bash
npm install
```

### 2. Run the Server

```bash
# Development mode (with nodemon)
npm run dev

# Production mode
npm start
```

### 3. Access the Application

Open your browser at: `http://localhost:3000`

## Dependencies

### Production Dependencies
- **express**: Web framework for Node.js
- **cors**: CORS middleware
- **bcryptjs**: Password hashing
- **jsonwebtoken**: JWT authentication
- **body-parser**: HTTP body parser

### Development Dependencies
- **nodemon**: Auto-restart the server

## Test Accounts

- **Administrator**: admin@app.com / password
- **User**: user@app.com / password

## API Endpoints

### Authentication (`/api/auth/`)
- `POST /api/auth/login` - Log in
- `POST /api/auth/register` - Register user
- `GET /api/auth/verify` - Verify token

### Users (`/api/users/`) - Admin Only
- `GET /api/users` - List users
- `GET /api/users/:id` - Get user
- `POST /api/users` - Create user
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user

### Techniques (`/api/tasks/`)
- `GET /api/tasks` - List techniques (public)
- `GET /api/tasks/:id` - Get technique
- `POST /api/tasks` - Create technique (admin only)
- `PUT /api/tasks/:id` - Update technique (admin only)
- `DELETE /api/tasks/:id` - Delete technique (admin only)

### Community (`/api/community/`)
- `GET /api/community` - List posts (public)
- `POST /api/community` - Create post (authenticated)

## Authentication System

### Route Guards

The system implements guards both on the frontend and the backend:

**Frontend (router.js):**
```javascript
this.guards = {
    'dashboard': () => window.app.auth.isAuthenticated(),
    'learning': () => window.app.auth.isAuthenticated(),
    'community': () => window.app.auth.isAuthenticated(),
    'admin': () => window.app.auth.isAuthenticated() && window.app.auth.isAdmin()
};
```

**Backend (middleware/auth.js):**
- `authenticateToken`: Verifies a valid JWT
- `requireAdmin`: Verifies admin role

### Authentication Flow

1. User enters credentials
2. Server validates and generates a JWT
3. Token is stored in localStorage
4. Each request includes the token in the headers
5. Middleware checks the token on protected routes

## SPA Sections

### 1. **Login/Register**
- Authentication forms
- Credential validation
- Automatic redirect

### 2. **Dashboard**
- User’s main view
- Progress statistics
- Quick shortcuts
- Admin panel (admins only)

### 3. **Learning Techniques**
- List of study methodologies
- Filters by category and difficulty
- Detailed view for each technique

### 4. **Community**
- User posts
- Create new posts
- Social interaction

### 5. **Administration Panel** (Admins Only)
- **User Management**: Full CRUD
- **Technique Management**: Full CRUD
- Tabbed interface
- Modal forms

## Technical Features

### Frontend
- **Pure SPA**: No frameworks, just vanilla JavaScript
- **Client-side router**: Navigation without reloads
- **Modular components**: Each view is a class
- **API client**: Class for HTTP requests
- **Responsive**: Adaptive design
- **Persistent authentication**: LocalStorage + JWT

### Backend
- **RESTful API**: Endpoints organized by resources
- **Authentication middleware**: JWT + roles
- **Simulated database**: In-memory (easy to migrate)
- **Permission validation**: Route-level guards
- **CORS enabled**: For development

### Security
- **Encrypted passwords**: bcryptjs
- **JWT tokens**: Stateless authentication
- **Role validation**: Admin vs User
- **Authorization headers**: Bearer tokens

## Customization

### Add a New Section

1. **Create view**: `public/js/views/nueva-seccion.js`
2. **Register route**: In `router.js`
3. **Add navigation**: In `index.html`
4. **Create endpoints**: In `server/routes/`

### Change the Database

Replace `server/data/database.js` with:
- MongoDB + Mongoose
- PostgreSQL + Sequelize
- MySQL + Prisma

### Customize Styles

Modify `public/css/styles.css` or add new CSS files.

## Troubleshooting

### Port in use
```bash
# Change the port in server/server.js
const PORT = 3001; // Change here
```

### CORS error
```bash
# Check configuration in server/server.js
app.use(cors());
```

### Invalid token
```bash
# Clear localStorage in your browser
localStorage.clear();
```

## Next Improvements

- [ ] Real database (MongoDB/PostgreSQL)
- [ ] File uploads
- [ ] Real-time notifications
- [ ] Unit tests
- [ ] Docker containerization
- [ ] CI/CD pipeline

---

**Your SPA is ready to use!**
