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
    if ($resource === 'assignments' && $method === 'GET') {
        $rows = database()->query(
            'SELECT a.id, a.product_id, p.product_name, a.location, a.quantity,
                    a.notes, a.created_at, u.name AS assigned_by
             FROM product_assignments a
             INNER JOIN products p ON p.id = a.product_id
             LEFT JOIN users u ON u.id = a.assigned_by
             WHERE a.quantity > 0
             ORDER BY a.created_at DESC, a.id DESC',
        )->fetchAll();
        $rows = array_map(static function (array $row): array {
            foreach (['id', 'product_id', 'quantity'] as $key) {
                $row[$key] = (int) $row[$key];
            }
            $row['assigned_by'] ??= 'Removed user';
            return $row;
        }, $rows);
        respond(['data' => $rows]);
    }

    if ($resource === 'logs' && $method === 'GET') {
        $rows = database()->query(
            'SELECT id, product_id, product_name, action, quantity, location,
                    notes, actor_name, created_at
             FROM inventory_logs
             ORDER BY created_at DESC, id DESC',
        )->fetchAll();
        $rows = array_map(static function (array $row): array {
            $row['id'] = (int) $row['id'];
            $row['product_id'] = $row['product_id'] === null ? null : (int) $row['product_id'];
            $row['quantity'] = (int) $row['quantity'];
            return $row;
        }, $rows);
        respond(['data' => $rows]);
    }

    $returnMatch = [];
    $isAssignmentReturn = preg_match(
        '/^assignments\/([1-9]\d*)\/return$/D',
        $resource,
        $returnMatch,
    ) === 1;
    if (
        ($resource === 'assignments' && $method === 'POST')
        || ($isAssignmentReturn && $method === 'POST')
    ) {
        require_write_access($user);
        require_csrf();
        $input = request_body();
        $quantity = filter_var($input['quantity'] ?? null, FILTER_VALIDATE_INT);
        if ($quantity === false || $quantity <= 0) {
            respond(['error' => 'Quantity must be a positive whole number.'], 422);
        }
        $notes = $input['notes'] ?? null;
        if ($notes !== null && !is_string($notes)) {
            respond(['error' => 'Notes must be text.'], 422);
        }
        $notes = is_string($notes) ? trim($notes) : null;
        if ($notes === '') {
            $notes = null;
        }
        if ($notes !== null && preg_match('/^.{0,1000}$/us', $notes) !== 1) {
            respond(['error' => 'Notes must be 1000 characters or fewer.'], 422);
        }

        $db = database();
        $db->beginTransaction();
        if ($resource === 'assignments') {
            $productId = filter_var($input['product_id'] ?? null, FILTER_VALIDATE_INT);
            $locationInput = $input['location'] ?? '';
            if (!is_string($locationInput)) {
                $db->rollBack();
                respond(['error' => 'Location must be text.'], 422);
            }
            $location = trim($locationInput);
            if ($productId === false || $productId <= 0) {
                $db->rollBack();
                respond(['error' => 'Select a valid product.'], 422);
            }
            if ($location === '' || preg_match('/^.{1,160}$/us', $location) !== 1) {
                $db->rollBack();
                respond(['error' => 'Location is required and must be 160 characters or fewer.'], 422);
            }

            $productQuery = $db->prepare(
                'SELECT product_name, quantity FROM products WHERE id = :id FOR UPDATE',
            );
            $productQuery->execute(['id' => $productId]);
            $product = $productQuery->fetch();
            if (!$product) {
                $db->rollBack();
                respond(['error' => 'Product not found.'], 404);
            }
            $available = (int) $product['quantity'];
            if ($quantity > $available) {
                $db->rollBack();
                respond([
                    'error' => "Only {$available} units are available to assign.",
                ], 409);
            }

            $assignment = $db->prepare(
                'INSERT INTO product_assignments
                    (product_id, location, quantity, notes, assigned_by)
                 VALUES (:product_id, :location, :quantity, :notes, :assigned_by)',
            );
            $assignment->execute([
                'product_id' => $productId,
                'location' => $location,
                'quantity' => $quantity,
                'notes' => $notes,
                'assigned_by' => $user['id'],
            ]);
            $assignmentId = (int) $db->lastInsertId();
            $stockStatus = $available - $quantity === 0
                ? 'out_of_stock'
                : ($available - $quantity < 5 ? 'low_stock' : 'in_stock');
            $updateProduct = $db->prepare(
                'UPDATE products SET quantity = :quantity, stock_status = :stock_status WHERE id = :id',
            );
            $updateProduct->execute([
                'quantity' => $available - $quantity,
                'stock_status' => $stockStatus,
                'id' => $productId,
            ]);
            $log = $db->prepare(
                'INSERT INTO inventory_logs
                    (product_id, product_name, action, quantity, location, notes, actor_id, actor_name)
                 VALUES (:product_id, :product_name, "assigned", :quantity, :location, :notes, :actor_id, :actor_name)',
            );
            $log->execute([
                'product_id' => $productId,
                'product_name' => $product['product_name'],
                'quantity' => $quantity,
                'location' => $location,
                'notes' => $notes,
                'actor_id' => $user['id'],
                'actor_name' => $user['name'],
            ]);
            $db->commit();
            respond([
                'ok' => true,
                'id' => $assignmentId,
                'available_quantity' => $available - $quantity,
                'stock_status' => $stockStatus,
            ], 201);
        }

        $assignmentId = (int) $returnMatch[1];
        $assignmentQuery = $db->prepare(
            'SELECT a.product_id, a.location, a.quantity, p.product_name
             FROM product_assignments a
             INNER JOIN products p ON p.id = a.product_id
             WHERE a.id = :id
             FOR UPDATE',
        );
        $assignmentQuery->execute(['id' => $assignmentId]);
        $assignment = $assignmentQuery->fetch();
        if (!$assignment) {
            $db->rollBack();
            respond(['error' => 'Active assignment not found.'], 404);
        }
        $assignedQuantity = (int) $assignment['quantity'];
        if ($quantity > $assignedQuantity) {
            $db->rollBack();
            respond([
                'error' => "Only {$assignedQuantity} units are currently assigned.",
            ], 409);
        }

        $productQuery = $db->prepare(
            'SELECT quantity FROM products WHERE id = :id FOR UPDATE',
        );
        $productQuery->execute(['id' => $assignment['product_id']]);
        $product = $productQuery->fetch();
        if (!$product) {
            $db->rollBack();
            respond(['error' => 'The assigned product no longer exists.'], 409);
        }

        $remainingAssigned = $assignedQuantity - $quantity;
        if ($remainingAssigned === 0) {
            $updateAssignment = $db->prepare('DELETE FROM product_assignments WHERE id = :id');
            $updateAssignment->execute(['id' => $assignmentId]);
        } else {
            $updateAssignment = $db->prepare(
                'UPDATE product_assignments SET quantity = :quantity WHERE id = :id',
            );
            $updateAssignment->execute([
                'quantity' => $remainingAssigned,
                'id' => $assignmentId,
            ]);
        }
        $available = (int) $product['quantity'] + $quantity;
        $stockStatus = $available === 0
            ? 'out_of_stock'
            : ($available < 5 ? 'low_stock' : 'in_stock');
        $updateProduct = $db->prepare(
            'UPDATE products SET quantity = :quantity, stock_status = :stock_status WHERE id = :id',
        );
        $updateProduct->execute([
            'quantity' => $available,
            'stock_status' => $stockStatus,
            'id' => $assignment['product_id'],
        ]);
        $log = $db->prepare(
            'INSERT INTO inventory_logs
                (product_id, product_name, action, quantity, location, notes, actor_id, actor_name)
             VALUES (:product_id, :product_name, "returned", :quantity, :location, :notes, :actor_id, :actor_name)',
        );
        $log->execute([
            'product_id' => $assignment['product_id'],
            'product_name' => $assignment['product_name'],
            'quantity' => $quantity,
            'location' => $assignment['location'],
            'notes' => $notes,
            'actor_id' => $user['id'],
            'actor_name' => $user['name'],
        ]);
        $db->commit();
        respond([
            'ok' => true,
            'available_quantity' => $available,
            'stock_status' => $stockStatus,
        ]);
    }

    $resourceParts = explode('/', $resource, 2);
    $collection = $resourceParts[0];
    $recordId = isset($resourceParts[1]) && ctype_digit($resourceParts[1])
        ? (int) $resourceParts[1]
        : null;
    $fieldsByCollection = [
        'products' => [
            'date', 'product_name', 'category_id', 'unit_id', 'inventory_status',
            'quantity', 'product_condition', 'location',
        ],
        'categories' => ['name'],
        'units' => ['name'],
        'users' => ['name', 'email', 'role'],
    ];
    $requiredFields = [
        'products' => [
            'date', 'product_name', 'category_id', 'unit_id', 'inventory_status',
            'quantity', 'product_condition',
        ],
        'categories' => ['name'],
        'units' => ['name'],
        'users' => ['name', 'email', 'role'],
    ];
    if (!isset($fieldsByCollection[$collection]) || ($resourceParts[1] ?? '') !== '' && $recordId === null) {
        respond(['error' => 'The requested inventory resource was not found.'], 404);
    }
    if ($collection === 'users' && $user['role'] !== 'admin') {
        respond(['error' => 'Only administrators can view or manage approved users.'], 403);
    }
    if (in_array($collection, ['categories', 'units'], true) && $method !== 'GET' && $user['role'] !== 'admin') {
        respond(['error' => 'Only administrators can manage product categories and units.'], 403);
    }

    $table = $collection === 'units' ? 'units_of_measure' : $collection;
    if ($method === 'GET' && $recordId === null) {
        $query = match ($collection) {
            'products' => 'SELECT p.*, c.name AS category_name, u.name AS unit_name,
                    COALESCE((SELECT SUM(a.quantity) FROM product_assignments a
                        WHERE a.product_id = p.id), 0) AS assigned_quantity,
                    p.quantity + COALESCE((SELECT SUM(a.quantity) FROM product_assignments a
                        WHERE a.product_id = p.id), 0) AS total_quantity
                FROM products p
                INNER JOIN categories c ON c.id = p.category_id
                INNER JOIN units_of_measure u ON u.id = p.unit_id
                ORDER BY p.id DESC',
            'categories' => 'SELECT * FROM categories ORDER BY name ASC',
            'units' => 'SELECT * FROM units_of_measure ORDER BY name ASC',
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
        } elseif (in_array($collection, ['categories', 'units'], true)) {
            $rows = array_map(static fn (array $row): array => [
                'id' => (int) $row['id'],
                'name' => $row['name'],
            ], $rows);
        } else {
            $rows = array_map(static function (array $row): array {
                foreach (['id', 'category_id', 'unit_id', 'quantity', 'assigned_quantity', 'total_quantity'] as $key) {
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
            ? 'SELECT p.*, c.name AS category_name, u.name AS unit_name,
                    COALESCE((SELECT SUM(a.quantity) FROM product_assignments a
                        WHERE a.product_id = p.id), 0) AS assigned_quantity,
                    p.quantity + COALESCE((SELECT SUM(a.quantity) FROM product_assignments a
                        WHERE a.product_id = p.id), 0) AS total_quantity
                FROM products p
                INNER JOIN categories c ON c.id = p.category_id
                INNER JOIN units_of_measure u ON u.id = p.unit_id
                WHERE p.id = :id'
            : "SELECT * FROM {$table} WHERE id = :id";
        $statement = database()->prepare($query);
        $statement->execute(['id' => $recordId]);
        $row = $statement->fetch();
        if (!$row) {
            respond(['error' => 'Record not found.'], 404);
        }
        foreach (['id', 'category_id', 'unit_id', 'quantity', 'assigned_quantity', 'total_quantity'] as $key) {
            if (array_key_exists($key, $row) && $row[$key] !== null) {
                $row[$key] = (int) $row[$key];
            }
        }
        respond(['data' => $row]);
    }

    require_write_access($user);
    require_csrf();
    if ($method === 'DELETE' && $recordId !== null) {
        if ($collection === 'products') {
            $assignments = database()->prepare(
                'SELECT COUNT(*) FROM product_assignments
                 WHERE product_id = :product_id AND quantity > 0',
            );
            $assignments->execute(['product_id' => $recordId]);
            if ((int) $assignments->fetchColumn() > 0) {
                respond([
                    'error' => 'Return all assigned units before deleting this product.',
                ], 409);
            }
        }
        if (in_array($collection, ['categories', 'units'], true)) {
            $foreignKey = $collection === 'categories' ? 'category_id' : 'unit_id';
            $usage = database()->prepare(
                "SELECT COUNT(*) FROM products WHERE {$foreignKey} = :related_id",
            );
            $usage->execute(['related_id' => $recordId]);
            if ((int) $usage->fetchColumn() > 0) {
                respond([
                    'error' => $collection === 'categories'
                        ? 'Move the products in this category before deleting it.'
                        : 'Change the units on products before deleting this unit.',
                ], 409);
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
        if (in_array($field, ['category_id', 'unit_id'], true)) {
            $value = filter_var($value, FILTER_VALIDATE_INT);
            if ($value === false || $value <= 0) {
                respond([
                    'error' => $field === 'category_id'
                        ? 'Select a valid product category.'
                        : 'Select a valid unit of measure.',
                ], 422);
            }
        }
        if (is_string($value) && $value === '') {
            $value = null;
        }
        if ($value === null && in_array($field, [
            'date', 'product_name', 'category_id', 'unit_id', 'inventory_status',
            'quantity', 'product_condition', 'name', 'email', 'role',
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
        $unit = database()->prepare('SELECT id FROM units_of_measure WHERE id = :id');
        $unit->execute(['id' => $values['unit_id']]);
        if (!$unit->fetchColumn()) {
            respond(['error' => 'The selected unit of measure does not exist.'], 422);
        }
        $values['stock_status'] = $values['quantity'] === 0
            ? 'out_of_stock'
            : ($values['quantity'] < 5 ? 'low_stock' : 'in_stock');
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
        if ($collection === 'products') {
            respond([
                'id' => (int) database()->lastInsertId(),
                'stock_status' => $values['stock_status'],
            ], 201);
        }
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
    if ($collection === 'products') {
        respond(['ok' => true, 'stock_status' => $values['stock_status']]);
    }
    respond(['ok' => true]);
} catch (PDOException $error) {
    if (isset($db) && $db instanceof PDO && $db->inTransaction()) {
        $db->rollBack();
    }
    error_log('Inventory API database error: ' . $error->getMessage());
    if (str_starts_with((string) $error->getCode(), '23')) {
        respond(['error' => 'A record with the same unique value already exists, or a related record is invalid.'], 409);
    }
    respond(['error' => 'The database request could not be completed. Check the server configuration and try again.'], 500);
} catch (Throwable $error) {
    if (isset($db) && $db instanceof PDO && $db->inTransaction()) {
        $db->rollBack();
    }
    error_log('Inventory API error: ' . $error->getMessage());
    respond(['error' => 'The server could not complete this request.'], 500);
}
