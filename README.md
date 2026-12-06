# HealthCare+ | Health & Hygiene Awareness Platform (CEP 2.0)

HealthCare+ is a multilingual community health and hygiene education platform featuring:
- **Learning Centre** (`learning-centre.html`): 14 interactive video-guided lessons with progress tracking.
- **Hygiene Guides & Daily Checklist** (`hygiene.html`): 6 step-by-step hygiene modules and a daily habit tracker.
- **Medical Camps** (`medical-camps.html`): Searchable community medical camps with live user registration.
- **Patient & Doctor Accounts** (`login.html`, `patient-signup.html`, `doctor-signup.html`): Real `scrypt`-hashed account registration and login.
- **Admin Dashboard** (`admin.html`): Manage lesson videos, publish medical camps, and verify registered doctors.
- **Multilingual AI Health Assistant**: Supports English, Marathi (`मराठी`), and Hindi (`हिंदी`) with voice input/output.

## Run Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

## Deploy on Vercel
This project is pre-configured for **Vercel** via `vercel.json` and `/api/index.mjs`:
1. Push this project to a GitHub repository.
2. In [Vercel](https://vercel.com/new), click **Add New → Project** and import your GitHub repository.
3. Under **Environment Variables**, add:
   - `ADMIN_PASSWORD`: Your chosen password for `/admin.html`
   - `GEMINI_API_KEY` (or `GROQ_API_KEY` / `OPENAI_API_KEY`): For live AI assistant and full-page translation
4. Click **Deploy** (or run `npx vercel --prod` from the terminal).
