# Vunnam Hospitals

## Run locally

1. Install dependencies with `npm install` in `backend` and `frontend`.
2. Set `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `backend/.env`.
3. Run `npm run seed` in `backend` once to create the initial admin, departments, and doctor profiles.
4. Start the API with `npm start` in `backend`.
5. Start the website with `npm run dev` in `frontend`.

The API stores all records in `backend/data/hospital-data.xlsx`, with separate `Enquiries`, `Appointments`, `Departments`, `Doctors`, and `Admin Accounts` worksheets. On first startup, existing CSV records in `backend/data/` are imported into the workbook; those CSV files remain as backups. Set `DATA_DIRECTORY` in `backend/.env` to choose another local folder.

This workbook storage is intended for a single-user local setup, not concurrent or production hospital use. Close the workbook before submitting forms or making admin changes, and keep it private: it contains patient contact and appointment details. Make regular backups of the data folder.