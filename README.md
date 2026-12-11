# MITS Office Inventory

Inventory management app built with React, Vite, Material UI, PHP, and MySQL/MariaDB. It tracks products and approved user accounts. Google sign-in is restricted to verified `@adi.edu.ph` accounts that an administrator has pre-approved.

## Requirements

- Node.js and npm
- XAMPP with Apache, PHP 8+, MySQL, and PHP's `curl` and `pdo_mysql` extensions enabled
- A Google OAuth 2.0 Web application client ID

## Database setup

1. Start Apache and MySQL in the XAMPP Control Panel.
2. Open phpMyAdmin and import [`api/schema.sql`](./api/schema.sql). This creates the `adieduph_adi_inventory` database and its users and products tables.
3. If upgrading an installation that already has `equipments` and `materials` tables, import [`api/migrate_products.sql`](./api/migrate_products.sql) once after importing the updated schema. It copies those records into `products` and keeps the original tables as a backup.
4. Configure the PHP API's database environment variables in Apache's configuration (do not put server secrets in the Vite `.env` file):

   ```apache
   SetEnv DB_HOST "127.0.0.1"
   SetEnv DB_NAME "adieduph_adi_inventory"
   SetEnv DB_USER "root"
   SetEnv DB_PASSWORD ""
   SetEnv GOOGLE_CLIENT_ID "your-google-oauth-client-id.apps.googleusercontent.com"
   ```

   For a production deployment, use a dedicated database account with only the permissions this application needs and set a strong password.

5. Bootstrap the first administrator in phpMyAdmin's SQL tab. Replace the sample address with the administrator's real ADI Google account:

   ```sql
   INSERT INTO users (name, email, role)
   VALUES ('Inventory Administrator', 'admin@adi.edu.ph', 'admin');
   ```

   Administrators can approve additional users from the Users page. Their email must already exist in `users` before they can sign in.

## Google OAuth setup

1. In Google Cloud Console, configure the OAuth consent screen for your organization and create an OAuth client ID of type **Web application**.
2. Add the JavaScript origins where this app will run, such as `http://localhost:5173` for Vite and `http://localhost` for XAMPP.
3. Set the same client ID in the Vite environment and the Apache environment. The backend verifies the ID token with Google, checks the audience, issuer, expiration, verified email and `hd=adi.edu.ph`, and only then looks up the approved account.
4. Google Workspace must include `adi.edu.ph` as the account's hosted domain. Accounts must be added by an administrator before first sign-in.

## Run locally

From the project directory:

```powershell
Copy-Item .env.example .env
# Edit .env and set VITE_GOOGLE_CLIENT_ID to the OAuth client ID.
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). The Vite development proxy forwards `/api` requests to the XAMPP API at `http://localhost/inventory/api`. Keep the XAMPP Apache and MySQL services running while using the app.

For production, build the frontend with `npm run build` and serve the generated `dist` assets from the same origin as the PHP API. Configure `VITE_API_BASE_URL` at build time if the API is not at `api/index.php` relative to the app's base URL. Use HTTPS in production so the session cookie is secure.

## Inventory and permissions

- **Products:** date, product name, inventory in/out status, quantity, stock status, product condition, and location.
- **Monthly reports:** viewers/property custodians and other signed-in users can filter product records by month and export CSV or Excel workbooks.
- **Users:** pre-approved ADI email addresses and `admin`, `staff`, or `viewer` roles.
- **Admin:** manage products and approved users.
- **Staff:** manage products.
- **Viewer:** view inventory without editing.

The API uses PHP sessions with HttpOnly/SameSite cookies, CSRF-token checks for changes, prepared SQL statements, server-side role checks, and Google ID-token verification. Google login is not an email/password login and does not auto-provision accounts.
