# GSE Backend Assessment

Backend API built using Node.js, Express, Prisma, and SQLite.

## Tech Stack

- Node.js
- Express
- Prisma ORM
- SQLite
- Docker

---

## Project Structure

```
controllers/    -> API logic
prisma/         -> Database schema
app.js          -> Application entry point
```

---

## Running the Project Locally

### Install dependencies

```
npm install
```

### Setup database

```
npx prisma db push
```

### Start server

```
node app.js
```

Server runs on:

```
http://localhost:3000
```

---

## Running with Docker

Build container:

```
docker compose build
```

Run container:

```
docker compose up
```

API will be available at:

```
http://localhost:3000
```

---

## Prisma Studio

To view database:

```
npx prisma studio
```

Open:

```
http://localhost:5555
```

---

## API Endpoints

Example:

```
POST /api/resolve_contact
```

---

## Environment Variables

Create `.env` file:

```
DATABASE_URL="file:./prisma/dev.db"
```

---

## Author

Pooja Sharma