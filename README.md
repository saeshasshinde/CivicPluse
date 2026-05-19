# CivicPluse

## Running the Project Locally

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn
- Database server configured with credentials

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure database credentials:
   - Create a `.env` file in the `backend/` directory
   - Add your database password and other configuration:
     ```
     DB_HOST=localhost
     DB_PORT=5432
     DB_USER=your_db_user
     DB_PASSWORD=your_db_password
     DB_NAME=your_db_name
     ```

4. Start the backend server:
   ```bash
   npm start
   ```
   The backend will run on the configured port (default: port 5000)

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies (if applicable):
   ```bash
   npm install
   ```

3. Start the frontend:
   - For a simple local server, you can use:
     ```bash
     npx http-server
     ```
     or open `index.html` directly in your browser

   - If using a development server:
     ```bash
     npm start
     ```

4. Access the frontend in your browser:
   - Local file: `file:///path/to/frontend/index.html`
   - Or via server (typically on port 3000 or 8080)

### Running Both Simultaneously

To run both backend and frontend concurrently:

1. Open two terminal windows
2. In the first terminal, start the backend:
   ```bash
   cd backend && npm start
   ```
3. In the second terminal, start the frontend:
   ```bash
   cd frontend && npm start
   ```

Ensure the backend is running before accessing the frontend, and configure the frontend to connect to the correct backend port.