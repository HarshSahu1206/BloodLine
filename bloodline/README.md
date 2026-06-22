
# BloodLine

BloodLine is a web application for blood donation and campaign registration, built with Next.js 14, Tailwind CSS, shadcn/ui, and Supabase.

## Features

- **Donor Registration:** Users can register as blood donors.
- **Blood Bank Dashboard:** Real-time view of blood stock availability.
- **Campaign Registration:** Organizers can register and list blood donation drives.
- **Emergency Requests:** Urgent blood requests broadcast to donors (simulated).
- **Admin Panel:** Manage blood banks, stock, and donors.
- **Real-time Updates:** Powered by Supabase Realtime and PostgreSQL.

## Getting Started

1.  **Install dependencies:**
    ```bash
    npm install
    ```

2.  **Run the development server:**
    ```bash
    npm run dev
    ```

3.  **Open [http://localhost:3000](http://localhost:3000)** in your browser.

## Supabase Setup

- The project uses the Supabase configuration provided in `.env.example`.
- Ensure your Supabase project has the following tables: `users`, `donors`, `requests`, `campaigns`, `blood_banks`.

## Admin Access

- New users are registered with the `donor` role by default.
- To access the **Admin Panel** (`/admin`), your user email must match the `ADMIN_EMAIL` specified in `src/context/AuthContext.tsx`.
- In a production environment, you would manually update the user document in the `users` table to have `role: 'admin'`.

## Project Structure

- `src/app`: Application pages and layout (Next.js App Router).
- `src/components`: Reusable UI components and feature-specific forms.
- `src/lib`: Utilities, Supabase config, and Zod schemas.
- `src/context`: Authentication context provider.
