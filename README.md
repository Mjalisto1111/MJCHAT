# Realtime Chat App (WhatsApp-Style)

Full-stack chat project with:

- React + Tailwind CSS frontend
- Node.js + Express backend
- MongoDB database
- Socket.IO for real-time events

## Features Implemented

- Register and login with JWT authentication
- Admin approval flow (`pending -> approved/rejected/banned`)
- Friends system (search users, send requests, accept/reject)
- One-on-one chat with live message updates
- Typing indicator
- Online/last seen status
- Notifications for friend requests and new messages with unread count
- Mark single notification as read and mark all as read
- Profile picture support with in-app URL update
- Emoji picker in message composer
- Message delivery and read receipts
- Admin dashboard for user moderation
- Admin can delete users
- Users can remove friends

## Project Structure

```text
/client
  /src
    /pages
    /components
    /context
    /lib
/server
  /src
    /models
    /routes
    /controllers
    /socket
    /middleware
/database
```

## Setup

### 1) Start MongoDB

Run local MongoDB (default used in examples):

`mongodb://127.0.0.1:27017/realtime-chat`

### 2) Backend

```bash
cd server
copy .env.example .env
npm install
npm run dev
```

### 3) Frontend

```bash
cd client
copy .env.example .env
npm install
npm run dev
```

## Default Admin

Set these in `server/.env`:

- `ADMIN_USERNAME`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`

When the backend starts, it auto-creates this admin account if it does not exist.

## Deploy Publicly (Phone + Shareable Link)

To use this app on your phone and share it with others, deploy:

- MongoDB on MongoDB Atlas (cloud database)
- Backend on Render (or Railway)
- Frontend on Vercel (or Netlify)

### 1) Push Project to GitHub

From project root:

```bash
git init
git add .
git commit -m "Initial realtime chat app"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### 2) Create MongoDB Atlas Database

1. Create a free Atlas cluster.
2. Create a database user/password.
3. In Network Access, allow `0.0.0.0/0` (or restrict later).
4. Copy the connection string, for example:

```text
mongodb+srv://<db-user>:<db-pass>@<cluster-url>/realtime-chat?retryWrites=true&w=majority
```

### 3) Deploy Backend (Render)

1. Create a new Render Web Service from your GitHub repo.
2. Set service root directory to `server`.
3. Build command: `npm install`
4. Start command: `npm start`
5. Add environment variables:

- `MONGODB_URI` = your Atlas URI
- `JWT_SECRET` = strong random secret
- `CLIENT_URL` = your frontend domain (add after frontend deploy)
- `ADMIN_USERNAME` = admin
- `ADMIN_EMAIL` = your admin email
- `ADMIN_PASSWORD` = strong admin password

6. Deploy and verify health URL:

```text
https://<your-backend-domain>/api/health
```

### 4) Deploy Frontend (Vercel)

1. Import the same GitHub repo into Vercel.
2. Set root directory to `client`.
3. Build command: `npm run build`
4. Output directory: `dist`
5. Add environment variables:

- `VITE_API_URL` = `https://<your-backend-domain>/api`
- `VITE_SOCKET_URL` = `https://<your-backend-domain>`

6. Deploy and open your frontend URL.

### 5) Final CORS Update

After Vercel gives your frontend URL, set backend `CLIENT_URL` on Render to that exact URL and redeploy backend.

### 6) Use on Phone

Open the Vercel frontend URL on your phone browser and share that link with other people.

## Production Checklist

- Use strong secrets/passwords (do not keep defaults)
- Keep Atlas and service credentials private
- Do not commit real `.env` files
- Consider restricting Atlas IP rules after initial testing
