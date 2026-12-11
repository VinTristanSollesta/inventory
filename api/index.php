<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';
start_session();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$resource = trim((string) ($_GET['resource'] ?? ''), '/');

try {
    if ($resource === 'auth/me' && $method === 'GET') {
        $user = authenticated_user();
        respond([
            'user' => $user ? public_user($user, $_SESSION['user_picture'] ?? null) : null,
            'csrfToken' => $user ? ($_SESSION['csrf_token'] ?? null) : null,
        ]);
    }

    if ($resource === 'auth/google' && $method === 'POST') {
        $clientId = server_env('GOOGLE_CLIENT_ID');
        if (!$clientId) {
            respond(['error' => 'Google sign-in is not configured on the server.'], 503);
        }
        $credential = request_body()['credential'] ?? '';
        if (!is_string($credential) || $credential === '') {
            respond(['error' => 'A Google credential is required.'], 400);
        }

        $verification = curl_init(
            'https://oauth2.googleapis.com/tokeninfo?id_token=' . rawurlencode($credential),
        );
        curl_setopt_array($verification, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 10,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);
        $responseBody = curl_exec($verification);
        $responseStatus = (int) curl_getinfo($verification, CURLINFO_RESPONSE_CODE);
        $curlError = curl_error($verification);
        curl_close($verification);
        $claims = is_string($responseBody) ? json_decode($responseBody, true) : null;
        if ($curlError !== '' || $responseStatus !== 200 || !is_array($claims)) {
            error_log('Google ID token verification failed: ' . ($curlError ?: 'invalid token response'));
            respond(['error' => 'Google sign-in could not be verified. Please try again.'], 401);
        }

        $email = strtolower((string) ($claims['email'] ?? ''));
        $expiresAt = filter_var($claims['exp'] ?? null, FILTER_VALIDATE_INT);
        $issuerValid = in_array($claims['iss'] ?? '', [
            'accounts.google.com',
            'https://accounts.google.com',
        ], true);
        $emailVerified = in_array($claims['email_verified'] ?? false, [true, 'true', 1, '1'], true);
        if (($claims['aud'] ?? '') !== $clientId) {
            respond([
                'error' => 'Google client configuration mismatch. The frontend and PHP API must use the same OAuth client ID.',
            ], 503);
        }
        if (
            !$issuerValid
            || !$expiresAt
            || $expiresAt <= time()
        ) {
            respond(['error' => 'Google sign-in could not be verified. Please try again.'], 401);
        }
        if (!$emailVerified) {
            respond(['error' => 'Your Google account must have a verified email address.'], 403);
        }
        if (($claims['hd'] ?? '') !== 'adi.edu.ph' || !str_ends_with($email, '@adi.edu.ph')) {
            respond(['error' => 'Sign in with a Google Workspace account managed by adi.edu.ph.'], 403);
        }

        $db = database();
        $lookup = $db->prepare(
            'SELECT id, name, email, role, google_sub FROM users
             WHERE LOWER(email) = :email AND is_active = 1 LIMIT 1',
        );
        $lookup->execute(['email' => $email]);
        $user = $lookup->fetch();
        if (!$user) {
            respond(['error' => 'This email has not been approved for inventory access. Contact an administrator.'], 403);
        }

        $googleSubject = (string) ($claims['sub'] ?? '');
        if ($googleSubject === '' || ($user['google_sub'] !== null && $user['google_sub'] !== $googleSubject)) {
            respond(['error' => 'This Google account could not be matched to its approved user record.'], 403);
        }
        $linkAccount = $db->prepare(
            'UPDATE users SET google_sub = :google_sub
             WHERE id = :id AND (google_sub IS NULL OR google_sub = :same_sub)',
        );
        $linkAccount->execute([
            'google_sub' => $googleSubject,
            'id' => $user['id'],
            'same_sub' => $googleSubject,
        ]);

        $profileName = trim((string) ($claims['name'] ?? ''));
        if ($profileName !== '') {
            $updateName = $db->prepare('UPDATE users SET name = :name WHERE id = :id');
            $updateName->execute(['name' => $profileName, 'id' => $user['id']]);
            $user['name'] = $profileName;
        }

        $picture = (string) ($claims['picture'] ?? '');
        $pictureHost = parse_url($picture, PHP_URL_HOST);
        if (
            parse_url($picture, PHP_URL_SCHEME) !== 'https'
            || !is_string($pictureHost)
            || ($pictureHost !== 'googleusercontent.com' && !str_ends_with($pictureHost, '.googleusercontent.com'))
        ) {
            $picture = '';
        }

        session_regenerate_id(true);
        $_SESSION['user_id'] = (int) $user['id'];
        $_SESSION['user_picture'] = $picture;
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        respond([
            'user' => public_user($user, $picture),
            'csrfToken' => $_SESSION['csrf_token'],
        ]);
    }

    if ($resource === 'auth/logout' && $method === 'POST') {
        require_user();
        require_csrf();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires' => time() - 42000,
                'path' => $params['path'],
                'domain' => $params['domain'],
                'secure' => $params['secure'],
                'httponly' => $params['httponly'],
                'samesite' => 'Lax',
            ]);
        }
        session_destroy();
        respond(['ok' => true]);
    }

    $user = require_user();
    $resourceParts = explode('/', $resource, 2);
    $collection = $resourceParts[0];
    $recordId = isset($resourceParts[1]) && ctype_digit($resourceParts[1])
        ? (int) $resourceParts[1]
        : null;
    $fieldsByCollection = [
        'products' => [
            'date', 'product_name', 'category_id', 'inventory_status', 'quantity',
            'stock_status', 'product_condition', 'location',
        ],
        'categories' => ['name'],
        'users' => ['name', 'email', 'role'],
    ];
    $requiredFields = [
        'products' => [
            'date', 'product_name', 'category_id', 'inventory_status', 'quantity',
            'stock_status', 'product_condition',
        ],
        'categories' => ['name'],
        'users' => ['name', 'email', 'role'],
    ];
    if (!isset($fieldsByCollection[$collection]) || ($resourceParts[1] ?? '') !== '' && $recordId === null) {
        respond(['error' => 'The requested inventory resource was not found.'], 404);
    }
    if ($collection === 'users' && $user['role'] !== 'admin') {
        respond(['error' => 'Only administrators can view or manage approved users.'], 403);
    }
    if ($collection === 'categories' && $method !== 'GET' && $user['role'] !== 'admin') {
        respond(['error' => 'Only administrators can manage product categories.'], 403);
    }

    $table = $collection;
    if ($method === 'GET' && $recordId === null) {
        $query = match ($collection) {
            'products' => 'SELECT p.*, c.name AS category_name
                FROM products p
                INNER JOIN categories c ON c.id = p.category_id
                ORDER BY p.id DESC',
            'categories' => 'SELECT * FROM categories ORDER BY name ASC',
            default => "SELECT * FROM {$table} ORDER BY id DESC",
        };
        $statement = database()->query($query);
        $rows = $statement->fetchAll();
        if ($collection === 'users') {
            $rows = array_map(static fn (array $row): array => [
                'id' => (int) $row['id'],
                'name' => $row['name'],
                'email' => $row['email'],
                'role' => $row['role'],
                'is_active' => (bool) $row['is_active'],
            ], $rows);
        } elseif ($collection === 'categories') {
            $rows = array_map(static fn (array $row): array => [
                'id' => (int) $row['id'],
                'name' => $row['name'],
            ], $rows);
        } else {
            $rows = array_map(static function (array $row): array {
                foreach (['id', 'category_id', 'quantity'] as $key) {
                    if (array_key_exists($key, $row) && $row[$key] !== null) {
                        $row[$key] = (int) $row[$key];
                    }
                }
                return $row;
            }, $rows);
        }
        respond(['data' => $rows]);
    }

    if ($method === 'GET' && $recordId !== null) {
        $query = $collection === 'products'
            ? 'SELECT p.*, c.name AS category_name
                FROM products p
                INNER JOIN categories c ON c.id = p.category_id
                WHERE p.id = :id'
            : "SELECT * FROM {$table} WHERE id = :id";
        $statement = database()->prepare($query);
        $statement->execute(['id' => $recordId]);
        $row = $statement->fetch();
        if (!$row) {
            respond(['error' => 'Record not found.'], 404);
        }
        foreach (['id', 'category_id', 'quantity'] as $key) {
            if (array_key_exists($key, $row) && $row[$key] !== null) {
                $row[$key] = (int) $row[$key];
            }
        }
        respond(['data' => $row]);
    }

    require_write_access($user);
    require_csrf();
    if ($method === 'DELETE' && $recordId !== null) {
        if ($collection === 'categories') {
            $usage = database()->prepare(
                'SELECT COUNT(*) FROM products WHERE category_id = :category_id',
            );
            $usage->execute(['category_id' => $recordId]);
            if ((int) $usage->fetchColumn() > 0) {
                respond(['error' => 'Move the products in this category before deleting it.'], 409);
            }
        }
        if ($collection === 'users' && $recordId === (int) $user['id']) {
            respond(['error' => 'You cannot remove your own account.'], 409);
        }
        if ($collection === 'users') {
            $target = database()->prepare('SELECT role FROM users WHERE id = :id');
            $target->execute(['id' => $recordId]);
            if ($target->fetchColumn() === 'admin') {
                $admins = (int) database()->query(
                    "SELECT COUNT(*) FROM users WHERE role = 'admin' AND is_active = 1",
                )->fetchColumn();
                if ($admins <= 1) {
                    respond(['error' => 'The last active administrator cannot be removed.'], 409);
                }
            }
        }
        $statement = database()->prepare("DELETE FROM {$table} WHERE id = :id");
        $statement->execute(['id' => $recordId]);
        if (!$statement->rowCount()) {
            respond(['error' => 'Record not found.'], 404);
        }
        respond(['ok' => true]);
    }

    if (!in_array($method, ['POST', 'PUT'], true) || ($method === 'POST' && $recordId !== null)) {
        respond(['error' => 'The requested operation is not supported.'], 405);
    }

    $input = request_body();
    $id = $method === 'PUT' ? (int) ($input['id'] ?? $recordId ?? 0) : 0;
    if ($method === 'PUT' && $id <= 0) {
        respond(['error' => 'A record ID is required for updates.'], 400);
    }
    $values = [];
    foreach ($fieldsByCollection[$collection] as $field) {
        if (!array_key_exists($field, $input)) {
            if ($method === 'PUT' || in_array($field, $requiredFields[$collection], true)) {
                respond(['error' => "Missing required field: {$field}."], 422);
            }
            continue;
        }
        $value = $input[$field];
        if (is_string($value)) {
            $value = trim($value);
        }
        if ($field === 'email') {
            $value = strtolower((string) $value);
            if (!filter_var($value, FILTER_VALIDATE_EMAIL) || !str_ends_with($value, '@adi.edu.ph')) {
                respond(['error' => 'User emails must be valid @adi.edu.ph addresses.'], 422);
            }
        }
        if ($field === 'date') {
            if (
                !is_string($value)
                || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)
                || !checkdate(
                    (int) substr($value, 5, 2),
                    (int) substr($value, 8, 2),
                    (int) substr($value, 0, 4),
                )
            ) {
                respond(['error' => 'Date must be a valid calendar date.'], 422);
            }
        }
        if ($field === 'quantity') {
            if ($value === '' || $value === null) {
                respond(['error' => 'quantity must be a non-negative whole number.'], 422);
            } else {
                $value = filter_var($value, FILTER_VALIDATE_INT);
                if ($value === false || $value < 0) {
                    respond(['error' => 'quantity must be a non-negative whole number.'], 422);
                }
            }
        }
        if ($field === 'category_id') {
            $value = filter_var($value, FILTER_VALIDATE_INT);
            if ($value === false || $value <= 0) {
                respond(['error' => 'Select a valid product category.'], 422);
            }
        }
        if (is_string($value) && $value === '') {
            $value = null;
        }
        if ($value === null && in_array($field, [
            'date', 'product_name', 'category_id', 'inventory_status', 'quantity',
            'stock_status', 'product_condition', 'name', 'email', 'role',
        ], true)) {
            respond(['error' => "{$field} is required."], 422);
        }
        if ($field === 'inventory_status' && !in_array($value, ['in', 'out'], true)) {
            respond(['error' => 'Inventory status must be in or out.'], 422);
        }
        if ($field === 'stock_status' && !in_array($value, ['in_stock', 'low_stock', 'out_of_stock'], true)) {
            respond(['error' => 'Stock status must be in stock, low stock, or out of stock.'], 422);
        }
        if ($field === 'product_condition' && !in_array($value, ['new', 'good', 'fair', 'poor', 'damaged'], true)) {
            respond(['error' => 'Product condition must be new, good, fair, poor, or damaged.'], 422);
        }
        if ($field === 'role' && !in_array($value, ['admin', 'staff', 'viewer'], true)) {
            respond(['error' => 'Role must be admin, staff, or viewer.'], 422);
        }
        $values[$field] = $value;
    }

    if ($collection === 'products') {
        $category = database()->prepare('SELECT id FROM categories WHERE id = :id');
        $category->execute(['id' => $values['category_id']]);
        if (!$category->fetchColumn()) {
            respond(['error' => 'The selected product category does not exist.'], 422);
        }
    }

    if ($method === 'POST') {
        $columns = array_keys($values);
        $placeholders = array_map(static fn (string $field): string => ':' . $field, $columns);
        $sql = sprintf(
            'INSERT INTO %s (%s) VALUES (%s)',
            $table,
            implode(', ', $columns),
            implode(', ', $placeholders),
        );
        $statement = database()->prepare($sql);
        $statement->execute($values);
        respond(['id' => (int) database()->lastInsertId()], 201);
    }

    if ($collection === 'users' && $id === (int) $user['id'] && ($values['role'] ?? '') !== 'admin') {
        respond(['error' => 'You cannot remove your own administrator role.'], 409);
    }
    if ($collection === 'users' && array_key_exists('email', $values)) {
        $target = database()->prepare('SELECT google_sub, email FROM users WHERE id = :id');
        $target->execute(['id' => $id]);
        $existingUser = $target->fetch();
        if (!$existingUser) {
            respond(['error' => 'Record not found.'], 404);
        }
        if (
            $existingUser['google_sub'] !== null
            && strcasecmp($existingUser['email'], (string) $values['email']) !== 0
        ) {
            respond(['error' => 'An account linked to Google cannot have its email changed. Remove and re-invite the user instead.'], 409);
        }
    }
    if ($collection === 'users' && ($values['role'] ?? '') !== 'admin') {
        $target = database()->prepare('SELECT role FROM users WHERE id = :id');
        $target->execute(['id' => $id]);
        if ($target->fetchColumn() === 'admin') {
            $admins = (int) database()->query(
                "SELECT COUNT(*) FROM users WHERE role = 'admin' AND is_active = 1",
            )->fetchColumn();
            if ($admins <= 1) {
                respond(['error' => 'The last active administrator cannot be demoted.'], 409);
            }
        }
    }
    $assignments = array_map(static fn (string $field): string => "{$field} = :{$field}", array_keys($values));
    $values['id'] = $id;
    $statement = database()->prepare(
        sprintf('UPDATE %s SET %s WHERE id = :id', $table, implode(', ', $assignments)),
    );
    $statement->execute($values);
    if (!$statement->rowCount()) {
        $exists = database()->prepare("SELECT id FROM {$table} WHERE id = :id");
        $exists->execute(['id' => $id]);
        if (!$exists->fetchColumn()) {
            respond(['error' => 'Record not found.'], 404);
        }
    }
    respond(['ok' => true]);
} catch (PDOException $error) {
    error_log('Inventory API database error: ' . $error->getMessage());
    if (str_starts_with((string) $error->getCode(), '23')) {
        respond(['error' => 'A record with the same unique value already exists, or a related record is invalid.'], 409);
    }
    respond(['error' => 'The database request could not be completed. Check the server configuration and try again.'], 500);
} catch (Throwable $error) {
    error_log('Inventory API error: ' . $error->getMessage());
    respond(['error' => 'The server could not complete this request.'], 500);
}
