# Course Registration System (CODSOFT Internship Project)

A full-stack, responsive university Course Registration System built with **React.js**, **Node.js**, **Express.js**, and **SQLite**.

## Features

- **Home Page**: Live total courses, open courses, registered students, and active enrollments fetched from SQLite.
- **Student Authentication**: Secure account creation and login with `bcryptjs` password hashing and JWT tokens.
- **Course Catalog**: Search by course code, title, or instructor, and filter by department, seat availability, and schedule.
- **Atomic Course Registration & Drop**: SQLite `BEGIN IMMEDIATE` transactions prevent duplicate registrations and overbooking under concurrent requests, automatically updating `available_seats` on registration and drop.
- **Student Dashboard & My Courses**: Personalized overview with Student ID, enrolled credits, recently registered courses, and one-click course removal with confirmation dialog.
- **Admin Dashboard**: Add, edit, and delete courses with capacity validation, monitor seat availability, view registered students, and inspect course enrollment rosters.

## Project Structure

```text
course registration system/
├── package.json
├── README.md
├── server/
│   ├── package.json
│   ├── .env.example
│   ├── data/                # Auto-created SQLite database (university.db)
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── db/
│   │   │   ├── database.js
│   │   │   └── seed.js
│   │   ├── middleware/
│   │   │   ├── auth.js
│   │   │   └── errorHandler.js
│   │   └── routes/
│   │       ├── admin.js
│   │       ├── auth.js
│   │       ├── courses.js
│   │       ├── registrations.js
│   │       └── stats.js
│   └── tests/
│       └── api.test.js
└── client/
    ├── package.json
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── api/client.js
        ├── context/
        │   ├── AuthContext.jsx
        │   └── ToastContext.jsx
        ├── components/
        │   ├── ConfirmDialog.jsx
        │   ├── CourseCard.jsx
        │   ├── CourseFormModal.jsx
        │   ├── Footer.jsx
        │   ├── Navbar.jsx
        │   ├── ProtectedRoute.jsx
        │   └── ToastContainer.jsx
        └── pages/
            ├── AdminDashboard.jsx
            ├── CoursesPage.jsx
            ├── HomePage.jsx
            ├── LoginPage.jsx
            ├── MyCoursesPage.jsx
            ├── RegisterPage.jsx
            └── StudentDashboard.jsx
```

## Getting Started

### 1. Install Dependencies

```bash
npm run install:all
```

### 2. Start the Backend Server (Port 5000)

```bash
npm run start:server
```

On first launch, the backend automatically creates `server/data/university.db`, initializes the `students`, `courses`, `registrations`, and `admins` tables, and seeds 10 realistic sample courses, 4 sample students, and an admin account.

### 3. Start the Frontend Development Server (Port 5173)

Open a second terminal in the project root:

```bash
npm run dev:client
```

Then open **http://localhost:5173** in your browser.

### 4. Run Backend Tests

```bash
npm run test:server
```

## Demo Login Credentials

- **Student**: `aarav@university.edu` / `Student@123` (or Student ID `STU2026001`)
- **Administrator**: `admin@university.edu` / `Admin@123`
