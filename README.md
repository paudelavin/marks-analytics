# Marks Based Analytics

A role-based web app for schools in Nepal. Teachers enter marks per question, and the
app turns them into diagnostic reports per student, section and class (CDC-aligned bands,
Bloom levels, chapters, demands and question types).

Roles: **superadmin** (platform), **school** (admin), **teacher** (school or independent),
**student**.

## Stack

| Part | Choice |
| --- | --- |
| App | Next.js 16 (App Router, server actions), React 19, TypeScript |
| Database | PostgreSQL, Prisma 7 (`prisma/schema.prisma`, migrations in `prisma/migrations`) |
| Login | Email + password (bcrypt hashes), database sessions in an httpOnly cookie |
| UI | Tailwind CSS 4 |
| Hosting | Vercel + Prisma Postgres (Singapore region) |

## Run it locally

Needs Node.js 22+, pnpm and PostgreSQL 16.

```bash
cp .env.example .env          # then set DATABASE_URL
pnpm install                  # also generates the Prisma client
pnpm db:migrate               # creates the tables
pnpm db:seed                  # master data + demo logins
pnpm dev                      # http://localhost:3000
```

Demo logins, created when `SEED_DEMO_ACCOUNTS="true"` (password `demo1234` unless you changed `SEED_DEMO_PASSWORD`; the superadmin uses `SEED_SUPERADMIN_PASSWORD`):

| Role | Email |
| --- | --- |
| Superadmin | superadmin@demo.np |
| School admin | school@demo.np |
| Teacher | teacher@demo.np |
| Student | student@demo.np |

## Deploying on Vercel

1. Import this repo as a new Vercel project (framework: Next.js; no settings to change).
2. In the project's **Storage** tab, connect a **Prisma Postgres** database. It adds `DATABASE_URL` and `DATABASE_URL_POOLED`.
3. In **Settings › Environment Variables**, add `SEED_SUPERADMIN_EMAIL` and `SEED_SUPERADMIN_PASSWORD` (10+ characters). Don't set `SEED_DEMO_ACCOUNTS` on the live site.
4. Deploy. The `vercel-build` script runs the migrations and the seed, then builds.
5. In **Settings › Domains**, add the subdomain (for example `marks.abeenpoudel.com.np`).

## Where things are

```
prisma/schema.prisma          all tables, with comments
prisma/seed.ts                master data from the prototype + demo accounts
src/proxy.ts                  sends visitors without a session to /login
src/lib/auth/                 sessions, password hashing, role guards
src/lib/master-data.ts        what blocks deleting master data
src/app/login/                login and logout
src/app/superadmin/           superadmin area (master data is live)
src/app/{school,teacher,student}/   role areas (placeholders until their phase)
```

## Rules the code enforces

- Every page and server action checks the user's role on the server.
- Passwords are stored only as hashes; nobody can read one back, only reset it.
- Master data in use (by subjects, sections, licences or exam questions) can't be deleted.
- When a licence expires or is cancelled, no data is deleted; only new exam work stops.

## Build phases

1. Foundation: database, login, roles, superadmin master data **(done)**
2. Accounts and licences: signup, licences, sections, students (form + Excel), teachers and assignments, superadmin account views **(done)**
3. Exams and marks entry
4. Reports and publishing
5. Dashboards and admin
6. Pilot and launch
