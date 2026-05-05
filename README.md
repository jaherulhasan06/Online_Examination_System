# ExamFlow
A full-stack Online Examination System built using React, Node.js/Express, and MySQL with JWT authentication. Supports secure exam conduction, auto MCQ evaluation, subjective answer grading, tab-switch detection, and result management.

<<<<<<< HEAD
# 🎓 ExamFlow — Online Examination System

A production-ready, full-stack Online Examination System built with **React**, **Node.js/Express**, and **MySQL** featuring JWT authentication, role-based access control, anti-cheat mechanisms, and real-time analytics.

---

## 📁 Folder Structure

```
examflow/
├── backend/
│   ├── config/
│   │   └── db.js                  # MySQL connection pool
│   ├── controllers/
│   │   ├── authController.js      # Login / Register
│   │   ├── adminController.js     # Admin actions
│   │   ├── teacherController.js   # Teacher actions
│   │   └── studentController.js   # Student actions
│   ├── middleware/
│   │   └── auth.js                # JWT guard middleware
│   ├── routes/
│   │   ├── auth.js
│   │   ├── admin.js
│   │   ├── teacher.js
│   │   └── student.js
│   ├── utils/
│   │   └── seed.js                # Sample data seeder
│   ├── schema.sql                 # Full MySQL schema
│   ├── server.js                  # Express entry point
│   ├── package.json
│   └── .env.example
│
└── frontend/
    ├── public/
    │   └── index.html
    └── src/
        ├── assets/styles/
        │   └── global.css
        ├── context/
        │   └── AuthContext.jsx
        ├── utils/
        │   └── api.js             # Axios instance
        ├── components/shared/
        │   ├── Sidebar.jsx
        │   └── Layout.jsx
        ├── pages/
        │   ├── LoginPage.jsx
        │   ├── admin/
        │   │   ├── Dashboard.jsx
        │   │   ├── Institutions.jsx
        │   │   ├── Teachers.jsx
        │   │   └── Students.jsx
        │   ├── teacher/
        │   │   ├── Dashboard.jsx
        │   │   ├── Classes.jsx
        │   │   ├── Subjects.jsx
        │   │   ├── QuestionBank.jsx
        │   │   ├── Exams.jsx
        │   │   ├── ExamWizard.jsx
        │   │   ├── Evaluation.jsx
        │   │   └── Analytics.jsx
        │   └── student/
        │       ├── Dashboard.jsx
        │       ├── EnterExam.jsx
        │       ├── ExamInterface.jsx
        │       └── Results.jsx
        ├── App.jsx
        └── index.js
```

---

## 🛠️ Prerequisites

- Node.js v18+
- MySQL 8.0+
- npm or yarn

---

## ⚡ Quick Start (Local Development)

### 1. Clone / Extract the project

```bash
cd examflow
```

### 2. Set up the Database

```sql
-- In MySQL client or Workbench:
SOURCE backend/schema.sql;
```

Or via CLI:
```bash
mysql -u root -p < backend/schema.sql
```

### 3. Configure Backend

```bash
cd backend
cp .env.example .env
```

Edit `.env`:
```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=yourpassword
DB_NAME=examflow
JWT_SECRET=change_this_to_a_long_random_string_min_32_chars
JWT_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:3000
```

### 4. Install & Run Backend

```bash
cd backend
npm install
npm run seed      # Seeds sample data
npm run dev       # Starts with nodemon (development)
# OR
npm start         # Production
```

Backend runs at: `http://localhost:5000`

### 5. Install & Run Frontend

```bash
cd frontend
npm install
npm start
```

Frontend runs at: `http://localhost:3000`

---

## 🔑 Default Login Credentials (after seeding)

| Role    | Email                    | Password    |
|---------|--------------------------|-------------|
| Admin   | admin@examflow.com       | admin123    |
| Teacher | teacher@examflow.com     | teacher123  |
| Student | student@examflow.com     | student123  |

---

## 📋 Full API Reference

### AUTH (Public)
| Method | Endpoint                  | Description          |
|--------|---------------------------|----------------------|
| POST   | /api/auth/admin/login     | Admin login          |
| POST   | /api/auth/teacher/login   | Teacher login        |
| POST   | /api/auth/student/login   | Student login        |
| POST   | /api/auth/teacher/register| Teacher registration |
| POST   | /api/auth/student/register| Student registration |

### ADMIN (Bearer token required)
| Method | Endpoint                          | Description            |
|--------|-----------------------------------|------------------------|
| GET    | /api/admin/dashboard              | Stats + pending approvals |
| GET    | /api/admin/institutions           | List institutions       |
| POST   | /api/admin/institutions           | Create institution      |
| GET    | /api/admin/teachers               | List all teachers       |
| PUT    | /api/admin/teachers/:id/status    | Approve/reject teacher  |
| GET    | /api/admin/students               | Paginated students list |

### TEACHER (Bearer token required)
| Method | Endpoint                              | Description              |
|--------|---------------------------------------|--------------------------|
| GET    | /api/teacher/dashboard                | Stats + recent exams     |
| GET/POST | /api/teacher/classes                | List / Create class      |
| PUT/DELETE | /api/teacher/classes/:id          | Update / Delete class    |
| GET    | /api/teacher/classes/:id/students     | Students in class        |
| GET/POST | /api/teacher/subjects               | List / Create subject    |
| GET    | /api/teacher/questions                | List questions (filtered)|
| POST   | /api/teacher/questions                | Add question             |
| PUT/DELETE | /api/teacher/questions/:id        | Edit / Delete question   |
| POST   | /api/teacher/questions/import-csv     | Bulk CSV import          |
| GET/POST | /api/teacher/exams                  | List / Create exam       |
| PUT    | /api/teacher/exams/:id                | Update exam              |
| PUT    | /api/teacher/exams/:id/status         | Change exam status       |
| POST   | /api/teacher/exams/:id/questions      | Add questions to exam    |
| DELETE | /api/teacher/exams/:eid/questions/:qid| Remove question          |
| GET    | /api/teacher/exams/:id/attempts       | All attempts for exam    |
| GET    | /api/teacher/attempts/:id             | Single attempt + answers |
| PUT    | /api/teacher/answers/:id/grade        | Grade an answer          |
| POST   | /api/teacher/exams/:id/publish        | Publish results          |
| GET    | /api/teacher/exams/:id/analytics      | Exam analytics           |

### STUDENT (Bearer token required)
| Method | Endpoint                       | Description              |
|--------|--------------------------------|--------------------------|
| GET    | /api/student/dashboard         | Stats + recent activity  |
| GET    | /api/student/exam/:code        | Lookup exam by code      |
| POST   | /api/student/exam/start        | Start / resume exam      |
| POST   | /api/student/exam/save-answer  | Save an answer           |
| POST   | /api/student/exam/tab-switch   | Record tab switch        |
| POST   | /api/student/exam/submit       | Submit exam              |
| GET    | /api/student/results           | List published results   |
| GET    | /api/student/results/:id       | Result detail + review   |
| DELETE | /api/student/account           | Delete account (cascade) |

---

## 📊 CSV Import Format for Questions

Create a `.csv` file with these headers:

```csv
type,text,option_a,option_b,option_c,option_d,correct_ans,marks,difficulty,tags,subject_id
mcq,What is Java?,A language,A coffee,A planet,A bird,a,2,easy,java,1
short,Explain OOP.,,,,,,5,medium,oop,1
```

---

## 🔐 Security Features

- **Tab Switch Detection** — `visibilitychange` event tracked server-side
- **Timer Auto-Submit** — Countdown enforced client + server
- **Question Randomization** — Per-student shuffle stored in `question_order` JSON
- **Answer Deduplication** — `ON DUPLICATE KEY UPDATE` prevents double saves
- **IP Logging** — Stored in `attempts.ip_address`
- **Rate Limiting** — 200 req/15min general; 20 req/15min on auth routes
- **Helmet** — HTTP security headers
- **JWT Expiry** — 7-day tokens with role claims
- **Data Isolation** — All teacher queries enforce `teacher_id = req.user.id`

---

## 📈 Exam State Machine

```
draft → upcoming → live → evaluation → published
```

| Status      | Description                            |
|-------------|----------------------------------------|
| draft       | Being created, not visible to students |
| upcoming    | Scheduled, visible to students         |
| live        | Active — students can join             |
| evaluation  | Closed — teacher grades subjective Qs  |
| published   | Results visible to students            |

---

## 🚀 Deployment Guide

### Frontend → Vercel

1. Push `frontend/` to a GitHub repo
2. Go to [vercel.com](https://vercel.com) → New Project → Import
3. Set **Root Directory** to `frontend`
4. Add environment variable:
   ```
   REACT_APP_API_URL=https://your-backend.onrender.com/api
   ```
5. Deploy — Vercel auto-builds React

### Backend → Render

1. Push `backend/` to GitHub
2. Go to [render.com](https://render.com) → New Web Service
3. Set **Root Directory** to `backend`
4. **Build Command:** `npm install`
5. **Start Command:** `node server.js`
6. Add environment variables (all from `.env`)
7. Deploy

### Database → PlanetScale or Railway MySQL

**Railway:**
1. New Project → Add MySQL plugin
2. Copy `DATABASE_URL` or individual credentials
3. Run schema: use the Railway CLI or paste SQL in MySQL GUI
4. Update Render env vars with Railway DB credentials

**PlanetScale:**
1. Create database at [planetscale.com](https://planetscale.com)
2. Create a branch → Connect → get credentials
3. Run schema (note: PlanetScale doesn't support foreign key checks — remove `FOREIGN KEY` lines or use single-db Railway)

---

## 🧪 Testing the Flow

1. **Admin** → Create Institution → Approve Teacher
2. **Teacher** → Create Class → Create Subject → Add Questions → Create Exam (Wizard) → Set status to `live`
3. **Student** → Enter Exam Code → Start Exam → Answer Questions → Submit
4. **Teacher** → Set status to `evaluation` → Grade subjective answers → Publish Results
5. **Student** → View Results

---

## ⚙️ Performance Notes

- MySQL connection pooling (20 connections)
- All foreign keys indexed
- Paginated student/question lists
- `ON DUPLICATE KEY UPDATE` for atomic answer saves
- Debounced auto-save in exam interface
- JSON `question_order` column avoids N+1 shuffles

---

## 📝 CSV Template Download

Save as `questions_template.csv`:
```
type,text,option_a,option_b,option_c,option_d,correct_ans,marks,difficulty,tags,subject_id
mcq,"Sample MCQ question?","Option A","Option B","Option C","Option D",a,2,medium,topic,1
short,"Sample short answer question",,,,,, 5,medium,topic,1
long,"Sample long answer/essay question",,,,,, 10,hard,topic,1
true_false,"Is this statement true?","True","False",,,a,1,easy,topic,1
```

---

## 🛡️ License

MIT — Use freely for educational purposes.
=======
# ExamFlow
A full-stack Online Examination System built using React, Node.js/Express, and MySQL with JWT authentication. Supports secure exam conduction, auto MCQ evaluation, subjective answer grading, tab-switch detection, and result management.
>>>>>>> 1a0cfb035dffe07c549406c6afc6d7e28e8e91e1
