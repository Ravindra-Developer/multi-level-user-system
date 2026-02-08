# Multi-Level User Management System

A full-stack application for managing users in a hierarchical structure with wallet functionality, real-time updates, and robust security.

## 🚀 Getting Started

### Prerequisites
- **Docker** and **Docker Compose** must be installed and running on your machine.

### Installation & Running
1.  Open your terminal/command prompt.
2.  Navigate to the root directory of the project:
    ```bash
    cd c:\multi-level-user-system
    ```
    *(Or wherever you have cloned the repository)*

3.  **Important:** Ensure you have a valid `.env` file at the root level of the project.
    - This file should contain all necessary environment variables (MONGODB_URI, JWT_SECRET, etc.).

4.  Run the application using Docker Compose:
    ```bash
    docker compose up --build -d
    ```

5.  Wait for the containers to build and start. You can check the status with:
    ```bash
    docker ps
    ```

### Accessing the Application
- **Frontend (User/Admin Interface):** [http://localhost:4200](http://localhost:4200)
- **Backend API:** [http://localhost:3000](http://localhost:3000)
- **API Documentation (Swagger):** [http://localhost:3000/api-docs](http://localhost:3000/api-docs)

---

## ✨ Features

### 🛡️ Authentication & Security
- **Secure Login**: JWT-based authentication using HttpOnly cookies.
- **Bot Protection**: Integration with hCaptcha to prevent automated login attacks.
- **Role-Based Access**: Distinct portals for Administrators and Standard Users.

### 👥 User Management
- **Hierarchical Structure**: Infinite-depth n-ary tree structure for user relationships.
- **Interactive Tree View**: Visual representation of the user hierarchy (Frontend).
- **Admin Controls**: Create users, toggle active status, and view direct children.

### 💰 Wallet & Transactions
- **Balance Tracking**: Real-time balance updates.
- **Transfers**:
    - **Admin to User**: Deducts from Admin or Parent based on hierarchy depth.
    - **Transaction History**: Detailed logs of all credits and debits.

### ⚡ Real-Time Updates
- **Server-Sent Events (SSE)**: Instant notifications for balance changes and updates without refreshing the page.

### 📊 Admin Dashboard
- **System Overview**: Aggregate statistics on total users and system-wide balances.
- **User Lists**: Paginated and searchable list of all users.

---

## 🛠️ Tech Stack

### Frontend
- **Framework**: Angular 19
- **UI Library**: Angular Material
- **State/Async**: RxJS
- **Styling**: SCSS

### Backend
- **Runtime**: Node.js & Express
- **Language**: TypeScript
- **Database**: MongoDB (with Mongoose ODM)
- **Documentation**: Swagger / OpenAPI 3.0
- **Validation**: express-validator

### DevOps
- **Containerization**: Docker & Docker Compose
- **Environment**: Multi-stage builds for optimized production images.

---

## 📝 API Documentation
The API is fully documented using Swagger. Once the application is running, verify the endpoints at:
[http://localhost:3000/api-docs](http://localhost:3000/api-docs)

> **Note**: In production mode (Docker), the Swagger UI loads definitions from the compiled `dist` folder.