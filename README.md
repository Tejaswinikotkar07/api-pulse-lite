# API Pulse Lite

API Pulse Lite is a full-stack MERN API health monitoring dashboard that lets developers register HTTP/HTTPS endpoints, run on-demand availability checks with bounded timeouts, measure response latency in milliseconds, view `Healthy` / `Failed` / `Pending` status, and persist check history in MongoDB Atlas.

## Features and Functionality

- Register HTTP/HTTPS API endpoints with duplicate URL detection (`HTTP 409`) and input validation (`HTTP 400`).
- Run on-demand availability checks with `AbortSignal.timeout` and classify `2xx`/`3xx` responses as `Healthy` and `4xx`/`5xx`, timeout, or network failures as `Failed`.
- Measure and display response time in milliseconds (`ms`) using `performance.now()`.
- Display live summary counts (`Total`, `Healthy`, `Failed`, `Pending`) and color-coded status badges.
- Persist monitoring history in MongoDB Atlas (`CheckHistory`) and automatically refresh open history panels after each check.
- Delete registered endpoints along with their associated check history.

## Technologies Used

- **Frontend:** React.js (Vite)
- **Backend:** Node.js, Express.js (native `fetch`, `AbortSignal.timeout`, `node:perf_hooks`)
- **Database:** MongoDB Atlas (Mongoose)
- **AI Development Tool:** CodeZero VS Code Extension (`frigga.code0`)

## Application Architecture

- `client/src/App.jsx` & `client/src/index.css`: React UI with Vite `/api` proxy forwarding requests to `http://localhost:5000`.
- `server/src/server.js`: Express API serving `/api/endpoints`, `/api/endpoints/:id/check`, `/api/endpoints/:id/history`, `DELETE /api/endpoints/:id`, plus built-in test targets (`/api/demo/ok` and `/api/demo/fail`).
- **MongoDB Collections:** `endpoints` (latest status, status code, response time, error, timestamp) and `checkhistories` (per-check audit log indexed by `endpoint`).

## Setup and Installation

1. Clone the repository:
   ```bash
   git clone https://github.com
   cd api-pulse-lite


