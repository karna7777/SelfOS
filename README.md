# SelfOS - Personal Productivity Dashboard

A full-stack productivity web application for tracking routines, tasks, habits, time usage, and personal growth metrics.

## Tech Stack

- **Frontend**: Next.js 14, React, TailwindCSS, Framer Motion, Chart.js
- **Backend**: Node.js, Express
- **Database**: MongoDB
- **Authentication**: JWT

## Features

- 📊 Dashboard with productivity score calculation
- 🔄 Daily routine tracker with consistency tracking
- ✅ Task & goal management with priorities and deadlines
- ⏱️ Time tracker with category-based logging
- 📈 Analytics with interactive charts
- 😊 Mood tracking and daily reflections
- 🌙 Dark mode support
- 📱 Responsive design

## Productivity Score Logic

```
Productivity Score = 
  (Tasks Completed / Total Tasks) × 40 +
  (Habits Completed / Total Habits) × 30 +
  (Time Utilization %) × 30
```

## Local Setup

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)

### MongoDB Setup

**Option 1: Local MongoDB**
```bash
# Install MongoDB (macOS)
brew install mongodb-community
brew services start mongodb-community

# MongoDB will run on mongodb://localhost:27017
```

**Option 2: MongoDB Atlas (Cloud - Free)**
1. Go to https://www.mongodb.com/cloud/atlas
2. Create free account
3. Create cluster
4. Get connection string
5. Update `.env` with your connection string

### Backend Setup

```bash
cd selfos/backend
npm install
# Edit .env if using MongoDB Atlas
npm run dev
```

Backend runs on http://localhost:5000

### Frontend Setup

```bash
cd selfos/frontend
npm install
npm run dev
```

Frontend runs on http://localhost:3000

## Environment Variables

### Backend (.env)
```
MONGODB_URI=mongodb://localhost:27017/selfos
JWT_SECRET=your-secret-key-change-in-production
PORT=5000
```

For MongoDB Atlas:
```
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/selfos
```

### Frontend (.env.local)
```
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

## Deployment

### Backend (Railway/Render)

1. Push code to GitHub
2. Connect to Railway/Render
3. Add MongoDB Atlas connection string
4. Add environment variables:
   - `MONGODB_URI`
   - `JWT_SECRET`
   - `PORT`
5. Deploy

### Frontend (Vercel)

```bash
cd selfos/frontend
vercel
```

Set environment variable:
- `NEXT_PUBLIC_API_URL`: Your backend URL

## Project Structure

```
selfos/
├── backend/
│   ├── middleware/
│   │   └── auth.js
│   ├── models.js
│   ├── server.js
│   └── package.json
└── frontend/
    ├── components/
    │   └── Layout.js
    ├── context/
    │   └── AuthContext.js
    ├── lib/
    │   └── api.js
    ├── pages/
    │   ├── _app.js
    │   ├── index.js
    │   ├── login.js
    │   ├── signup.js
    │   ├── dashboard.js
    │   ├── routines.js
    │   ├── tasks.js
    │   ├── time-tracker.js
    │   ├── analytics.js
    │   └── profile.js
    ├── styles/
    │   └── globals.css
    └── package.json
```

## API Endpoints

### Auth
- `POST /api/auth/signup` - Register user
- `POST /api/auth/login` - Login user

### Dashboard
- `GET /api/dashboard/stats` - Get daily stats

### Routines
- `GET /api/routines` - Get routines
- `POST /api/routines` - Create routine
- `PATCH /api/routines/:id` - Update routine
- `DELETE /api/routines/:id` - Delete routine

### Tasks
- `GET /api/tasks` - Get tasks
- `POST /api/tasks` - Create task
- `PATCH /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task

### Time Logs
- `GET /api/time-logs` - Get time logs
- `POST /api/time-logs` - Create time log

### Analytics
- `GET /api/analytics` - Get 7-day analytics

### Profile
- `POST /api/mood` - Save mood entry
- `GET /api/notes` - Get notes
- `POST /api/notes` - Create note

## License

MIT
