# MITS Office Inventory

Inventory management app built with React, Vite, Material UI, PHP, and MySQL/MariaDB. It tracks products and approved user accounts. Google sign-in is restricted to verified `@adi.edu.ph` accounts that an administrator has pre-approved.

## Requirements

- Node.js and npm
- PHP 8.1+ with the `curl` and `pdo_mysql` extensions enabled
- Apache/MySQL locally (XAMPP) or cPanel hosting with PHP and MySQL/MariaDB
- A Google OAuth 2.0 Web application client ID

## Database setup

1. Create a database and database user. In cPanel, use **MySQL Database Wizard**; cPanel prefixes the database and username, so use the full names it displays. Grant the user privileges on the database.
2. Select that database in phpMyAdmin, then import [`api/schema.sql`](./api/schema.sql). The schema creates tables in the selected database and does not create or select a database itself.
3. If upgrading an installation that already has a `products` table, import [`api/migrate_categories.sql`](./api/migrate_categories.sql) once after importing the updated schema. It assigns existing products to **Uncategorized**. Do not run this migration on a fresh database.
4. For that existing installation, import [`api/migrate_units.sql`](./api/migrate_units.sql) once after the category migration. It assigns existing products the **pc** unit and recalculates stock status using the 0/less-than-5 rules. Do not run this migration on a fresh database.
5. If that installation also has the old `equipments` and `materials` tables, import [`api/migrate_products.sql`](./api/migrate_products.sql) once after the category and unit migrations. It copies those records into `products` and keeps the original tables as a backup.
6. Import [`api/migrate_assignments.sql`](./api/migrate_assignments.sql) once to enable product assignments and activity history on an existing installation. It creates the assignment and log tables without changing existing stock.
7. Configure the PHP API's database and Google client ID settings. For local XAMPP, you can set server environment variables in Apache:

   ```apache
   SetEnv DB_HOST "127.0.0.1"
   SetEnv DB_NAME "adieduph_adi_inventory"
   SetEnv DB_USER "root"
   SetEnv DB_PASSWORD "your-local-password"
   SetEnv GOOGLE_CLIENT_ID "your-google-oauth-client-id.apps.googleusercontent.com"
   ```

   For cPanel, either configure these values as server environment variables if your host supports that, or create `api/config.local.php` after uploading the app:

   ```php
   <?php
   return [
       'DB_HOST' => 'localhost',
       'DB_NAME' => 'cpaneluser_adieduph_adi_inventory',
       'DB_USER' => 'cpaneluser_inventoryuser',
       'DB_PASSWORD' => 'replace-with-a-strong-password',
       'GOOGLE_CLIENT_ID' => 'your-google-oauth-client-id.apps.googleusercontent.com',
   ];
   ```

   Replace the example cPanel-prefixed names with the exact database and user names from cPanel. The API reads this file server-side; direct web access is denied by `api/.htaccess`, and Git ignores it. Never add database credentials to `VITE_` variables or upload the frontend `.env` file. The reference variable names are also listed in [`.env.example`](./.env.example).

8. Bootstrap the first administrator in phpMyAdmin's SQL tab. Replace the sample address with the administrator's real ADI Google account:

   ```sql
   INSERT INTO users (name, email, role)
   VALUES ('Inventory Administrator', 'admin@adi.edu.ph', 'admin');
   ```

   Administrators can approve additional users from the Users page. Their email must already exist in `users` before they can sign in. After signing in, create categories from the Categories page before adding products. The **pc** unit is available by default; administrators can add other units in Units of measure.

## Google OAuth setup

1. In Google Cloud Console, configure the OAuth consent screen for your organization and create an OAuth client ID of type **Web application**.
2. Add the JavaScript origins where this app will run, such as `http://localhost:5173` for Vite and `https://inventory.example.com` for production. An origin is only scheme, host, and optional port; it has no path.
3. Set the same client ID in the Vite build environment and the PHP server configuration. The backend verifies the ID token with Google, checks the audience, issuer, expiration, verified email and `hd=adi.edu.ph`, and only then looks up the approved account.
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

## Deploy to cPanel

1. Use cPanel's **MySQL Database Wizard** to create the database and a dedicated database user. Use the full cPanel-prefixed names in `api/config.local.php`; grant only this database's required privileges.
2. Build the frontend locally for its final public URL. Production builds default to `/inventory/`, matching `https://adi.edu.ph/inventory/`:

   ```powershell
   npm ci
   npm run build
   ```

   If deploying at a different path, override the base path (use `/` for the domain root):

   ```powershell
   npm run build -- --base=/your-subfolder/
   ```

   Set `VITE_GOOGLE_CLIENT_ID` in the local build environment before building. If needed, set `VITE_API_BASE_URL` to the final API path (for example `/inventory/api/index.php` for the subfolder deployment).
3. In cPanel File Manager, upload the **contents** of `dist` to the chosen document root. Upload the project's `api` directory beside `index.html`, then create `api/config.local.php` with the server credentials shown above. Do not upload `.env`, `node_modules`, or your local source tree.
4. In phpMyAdmin, select the cPanel-prefixed database and import `api/schema.sql`. For an existing installation, run `api/migrate_categories.sql` if its products table predates categories, then run `api/migrate_units.sql` once. If the old `equipments` and `materials` tables also exist, run `api/migrate_products.sql` afterward. Run `api/migrate_assignments.sql` once to enable product assignments and history. Then add the first admin user. Ensure cPanel is using PHP 8.1+ and the `curl` and `pdo_mysql` extensions are enabled.
5. Enable HTTPS for the domain. In Google Cloud Console, add the final site origin (for example `https://example.com`) to the OAuth client's **Authorized JavaScript origins**.

The PHP API and frontend should share the same origin so the session cookie works. Keep the production `api/config.local.php` private; it is excluded from Git and blocked from direct HTTP access.

## Inventory and permissions

- **Products:** date, product name, required category, unit of measure, inventory in/out status, quantity, automatic stock status, product condition, and location.
- **Assignments:** staff and administrators can assign available quantities to a named location/office and return all or part of an assignment. The product quantity tracks available stock; active assignments track units held at each destination. Assignment and return actions record the actor, quantity, location, time, and optional notes in Activity log.
- **Activity log:** signed-in users can review the assignment and return history for backtracking.
- **Categories:** administrators create and manage product categories. Categories assigned to products cannot be deleted until those products are reassigned.
- **Units of measure:** administrators manage the unit options. Units assigned to products cannot be deleted until those products are reassigned.
- **Stock warnings:** quantity 0 is out of stock; quantities 1–4 are low stock; 5 or more are in stock. The dashboard warns about low/out-of-stock products, and saving one shows a notification.
- **Monthly reports:** viewers/property custodians and other signed-in users can filter product records by month and export CSV or Excel workbooks.
- **Users:** pre-approved ADI email addresses and `admin`, `staff`, or `viewer` roles.
- **Admin:** manage products, categories, units, and approved users.
- **Staff:** manage products.
- **Viewer:** view inventory without editing.

The API uses PHP sessions with HttpOnly/SameSite cookies, CSRF-token checks for changes, prepared SQL statements, server-side role checks, and Google ID-token verification. Google login is not an email/password login and does not auto-provision accounts.
