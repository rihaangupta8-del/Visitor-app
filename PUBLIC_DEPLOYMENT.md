# Publish DG Pass

The project is configured as one public Node service. Express serves the React
production build and all API, QR, approval, checkout, and employee routes from
the same HTTPS domain.

## 1. Rotate secrets

Before publishing, replace the MongoDB password, Twilio auth token, Gmail app
password, admin password, and admin token secret. Never commit `server/.env`.

## 2. Push the project to GitHub

Create a private GitHub repository and upload the full project. The included
`.gitignore` excludes local secrets, generated builds, dependencies, and backup
JSON files.

## 3. Create the Render service

In Render:

1. Select **New > Blueprint**.
2. Connect the GitHub repository.
3. Render will read `render.yaml`.
4. Enter each secret environment variable requested by Render.

Required values:

- `MONGO_URI`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_FROM_NUMBER`
- `TWILIO_DEFAULT_EMPLOYEE_PHONE`
- `EMAIL_USER`
- `EMAIL_PASS`

Render automatically generates `ADMIN_TOKEN_SECRET`.

## 4. Configure MongoDB Atlas

Allow the deployed Render service to connect in Atlas **Network Access**.
For initial testing, `0.0.0.0/0` permits access from anywhere, but production
should use restricted outbound IP ranges or a dedicated outbound IP.

## 5. Use the public URL

After deployment, Render provides an address similar to:

`https://dg-pass.onrender.com`

Open that URL and sign in. Every generated company visitor QR, approval link,
checkout QR, employee login, and early-access link will use the permanent HTTPS
domain automatically.
