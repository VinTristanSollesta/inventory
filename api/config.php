<?php
declare(strict_types=1);

function respond(array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES);
    exit;
}

function database(): PDO
{
    static $connection;
    if ($connection instanceof PDO) {
        return $connection;
    }

    $host = server_env('DB_HOST', '127.0.0.1');
    $name = server_env('DB_NAME', 'adieduph_adi_inventory');
    $user = server_env('DB_USER', 'root');
    $password = server_env('DB_PASSWORD');
    $connection = new PDO(
        "mysql:host={$host};dbname={$name};charset=utf8mb4",
        $user,
        $password,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ],
    );
    return $connection;
}

function server_env(string $name, string $default = ''): string
{
    $value = getenv($name);
    if ($value === false || $value === '') {
        $value = $_SERVER[$name] ?? '';
    }
    if ($value === false || $value === '') {
        $value = local_server_config()[$name] ?? '';
    }
    return is_scalar($value) && (string) $value !== '' ? (string) $value : $default;
}

function local_server_config(): array
{
    static $config;
    if (is_array($config)) {
        return $config;
    }

    $path = __DIR__ . '/config.local.php';
    if (!is_file($path)) {
        $config = [];
        return $config;
    }

    $loadedConfig = require $path;
    if (!is_array($loadedConfig)) {
        throw new RuntimeException('api/config.local.php must return an array.');
    }
    $config = $loadedConfig;
    return $config;
}

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    session_name('it_inventory_session');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function request_body(): array
{
    $data = json_decode(file_get_contents('php://input'), true);
    if (!is_array($data)) {
        respond(['error' => 'Request body must be valid JSON.'], 400);
    }
    return $data;
}

function authenticated_user(): ?array
{
    if (empty($_SESSION['user_id'])) {
        return null;
    }
    $statement = database()->prepare(
        'SELECT id, name, email, role FROM users WHERE id = :id AND is_active = 1',
    );
    $statement->execute(['id' => $_SESSION['user_id']]);
    $user = $statement->fetch();
    if (!$user) {
        session_destroy();
        return null;
    }
    return $user;
}

function require_user(): array
{
    $user = authenticated_user();
    if (!$user) {
        respond(['error' => 'Sign in is required.'], 401);
    }
    return $user;
}

function require_csrf(): void
{
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (empty($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $token)) {
        respond(['error' => 'Your session token is missing or expired. Refresh and try again.'], 403);
    }
}

function require_write_access(array $user): void
{
    if (!in_array($user['role'], ['admin', 'staff'], true)) {
        respond(['error' => 'Your account does not have permission to change inventory.'], 403);
    }
}

function public_user(array $user, ?string $picture = null): array
{
    return [
        'id' => (int) $user['id'],
        'name' => $user['name'],
        'email' => $user['email'],
        'role' => $user['role'],
        'picture' => $picture,
    ];
}
