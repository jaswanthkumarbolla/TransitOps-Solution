# TransitOps

TransitOps is a modern, full-stack, real-time transportation operations and fleet management platform. It features complete fleet registry tracking, live interactive route dispatches, maintenance logging, fuel & expense audits, and executive ROI performance analytics.

The application is built with a high-fidelity React (Vite, Tailwind CSS, Lucide Icons, Leaflet Maps) frontend and an Express (Node.js, TypeScript) backend powered by a reliable SQLite database (`better-sqlite3`).

---

## Architecture Overview

TransitOps uses a unified **full-stack architecture**:
- **Backend (`server.ts`)**: Serves an API that communicates with a local SQLite database (`transitops.db`), handles JWT authentication, performs role-based authorization, and handles auto-seeding on boot.
- **Frontend (`src/`)**: A single-page application (SPA) designed with a clean, high-contrast visual theme (featuring real-time Leaflet tracking, smooth interactive cards, and responsive forms).
- **Database (`transitops.db`)**: Self-contained SQLite database file. The schema is initialized automatically using the structural definition in `schema.sql`.

---

## Quick Start (Local Setup)

### 1. Prerequisites
Ensure you have the following installed on your machine:
- **Node.js** (v18.0.0 or higher is recommended)
- **npm** (v9.0.0 or higher)

### 2. Install Dependencies
In the root directory of the project, run:
```bash
npm install
```

### 3. Create Environment Configuration
Create a `.env` file in the root directory by copying the example template:
```bash
cp .env.example .env
```

Open `.env` in your text editor and configure your secrets:
```env
# JWT Secret Key used for signing session tokens
JWT_SECRET=transitops_demo_secret_key_12345

# Base URL of the running application
APP_URL=http://localhost:3000
```

### 4. Running the App in Development Mode
Start the development server with hot module reloading and direct TypeScript execution:
```bash
npm run dev
```
The server will start running on **`http://localhost:3000`**. Open this address in your web browser to access the TransitOps Operator Console.

### 5. Access Credentials
On startup, the system automatically runs the idempotent seeder inside `server.ts` to create high-fidelity demo data. You can log in using any of the following operator presets (password is **`Demo@1234`** for all accounts):

- **Fleet Manager**: `fleetmanager@transitops.demo`
- **Driver / Dispatcher**: `driver@transitops.demo`
- **Safety Officer**: `safety@transitops.demo`
- **Financial Analyst**: `finance@transitops.demo`

---

## Building for Production

To compile and bundle the application into a self-contained production bundle, run:
```bash
npm run build
```

This execution executes two tasks:
1. Compiles the React frontend using **Vite**, optimizing and building static files into the `dist/` directory.
2. Bundles the Express backend TypeScript server (`server.ts`) into a single standalone CommonJS module (**`dist/server.cjs`**) using `esbuild`.

To start the production server:
```bash
npm run start
```

The production server will run on port `3000`. It will serve the API endpoints and host the compiled frontend static files seamlessly.

---

## Deployment Guide

### Option 1: Deploy to Vercel (or Render, Heroku, Railway)
Because the application uses a local SQLite database file, standard stateless cloud providers (such as Vercel) will have an ephemeral filesystem (the SQLite database resets when the server restarts). For permanent production state, you can deploy to:
- **Railway**, **Render**, or **Fly.io** with a **Persistent Volume Mounted** (mounted to host the `transitops.db` file).
- Or, modify `server.ts` to connect to a cloud relational database (such as PostgreSQL) if scaling horizontally.

#### Deployment Steps on Render / Railway:
1. Push your code to your GitHub repository.
2. Link your repository to the hosting provider.
3. Configure the **Build Command**:
   ```bash
   npm run build
   ```
4. Configure the **Start Command**:
   ```bash
   npm run start
   ```
5. Add the required **Environment Variables** in the provider's dashboard:
   - `JWT_SECRET`: A secure custom string.
   - `NODE_ENV`: `production`

---

## Troubleshooting & FAQ

#### Missing Database File (`transitops.db`)
On first start, the application checks if `transitops.db` exists. If not, it creates the file, executes the structure in `schema.sql`, and seeds it with demo data. Ensure your server process has write permissions in the root directory.

#### Leaflet Map Tiles Are Black / Blank
Ensure you have an active internet connection. The map fetches open-source raster tiles directly from `basemaps.cartocdn.com` at runtime.

#### Port 3000 is Already in Use
If port `3000` is occupied by another process, you can free the port or change the `PORT` constant in `server.ts` to another value (e.g. `8080`) before running.
