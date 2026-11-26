# EDL Tender Management System (WPS II)

Official Tender Management System developed for **Electricity Distribution Lanka (Private) Limited (EDL) - Western Province South II (WPS II)**.

---

## 📌 Project Overview
The EDL Tender Management System is a role-based web application that streamlines the lifecycle of government and corporate tenders—from registration, opening sheet generation, bid bond tracking, Bid Evaluation Committee (BEC/TEC) appointment letters, to award evaluation and status monitoring.

### Key Capabilities:
- **Tender Lifecycle Tracking**: Creation, publication, opening, evaluation, awarding, and archiving.
- **Tender Opening Sheets**: Dynamic generation and live A4 preview for 7 standardized procurement categories (Building Rental, Vehicle Hiring, Security Services, Janitorial Services, Material Supply, Lot-wise Bids, and Poles Supply).
- **Official Letter Generation**: Automated, pixel-accurate generation of BEC Appointment Letters and Bid Bond / Performance Bond Extension Letters with Word (`.docx`) and PDF exports.
- **Bid Bond & Financial Security**: Per-bidder tracking of bid bonds, validity periods, bank/PIV references, and renewal alerts.
- **Role-Based Access Control (RBAC)**: Defined roles including Clerk 1, Clerk 2, Clerk 3, Engineers, Accountants, DGM/CE, and Super Admin.

---

## 🛠 Tech Stack

### Frontend
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS & Lucide Icons
- **Routing**: React Router v6
- **Exports**: Client-side document triggers & canvas rendering

### Backend
- **Runtime**: Node.js (v18+ recommended)
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Document Processing**: `docx` library & custom PDF generators
- **Authentication**: JWT (JSON Web Tokens) & `bcryptjs`
- **Email Delivery**: Nodemailer (SMTP) with database-level credential encryption (AES-256-GCM)

---

## 📁 Repository Structure

```
├── backend/
│   ├── migrations/              # Database scripts and schema migrations
│   ├── src/
│   │   ├── config/              # Database and application configuration
│   │   ├── controllers/         # API business logic controllers
│   │   ├── middleware/          # Authentication & error handling middleware
│   │   ├── models/              # Mongoose data schemas (Record, User, OpeningSheet, etc.)
│   │   ├── routes/              # Express API route endpoints
│   │   ├── services/            # Mail, encryption, and notification services
│   │   └── utils/               # DOCX and PDF document generators
│   ├── uploads/                 # Upload directory for tender attachments (.gitkeep)
│   ├── .env.example             # Backend environment variable template
│   └── package.json
├── frontend/
│   ├── public/                  # Public assets, static documents, and DOCX templates
│   ├── src/
│   │   ├── assets/              # Branding logos, background graphics
│   │   ├── components/          # Reusable UI cards, tables, modals, and sheets
│   │   ├── config/              # Procurement mapping & categories configuration
│   │   ├── context/             # Auth and application state providers
│   │   ├── pages/               # Role-based dashboard and workflow views
│   │   └── utils/               # Fetch wrappers and formatters
│   ├── .env.example             # Frontend environment variable template
│   └── package.json
├── .gitignore                   # Repository ignore rules
├── .env.example                 # Root environment template
└── README.md
```

---

## ⚙️ Setup & Installation

### Prerequisites
- [Node.js](https://nodejs.org/) (version 18 or higher)
- [MongoDB Community Server](https://www.mongodb.com/try/download/community) (running on `mongodb://127.0.0.1:27017`)
- npm or pnpm

### 1. Clone the Repository
```bash
git clone https://github.com/ITCEBWPS2/EDL_Tender_Management_System.git
cd EDL_Tender_Management_System
```

### 2. Backend Configuration & Setup
Navigate to the backend directory:
```bash
cd backend
npm install
```

Create `.env` from `.env.example`:
```bash
cp .env.example .env
```
Configure your `.env` values (MongoDB URI, JWT secret, and encryption keys).

Start the backend development server:
```bash
npm run dev
# Server will start on http://localhost:5010
```

### 3. Frontend Configuration & Setup
In a new terminal window:
```bash
cd frontend
npm install
```

Create `.env` from `.env.example`:
```bash
cp .env.example .env
```

Start the frontend development server:
```bash
npm run dev
# App will be accessible at http://localhost:5173
```

---

## 🔒 Security & Environment Variables

> [!IMPORTANT]
> **NEVER commit `.env` files into source control.**
> All real secrets (database passwords, encryption keys, SMTP credentials, and JWT secrets) must stay on the deployment server or local development machine inside git-ignored `.env` files.
