<?php
declare(strict_types=1);

// PHP 8.x. Persist the inquiry before attempting delivery.
header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
umask(0077);

function gv_respond(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function gv_messages(string $lang, string $id): array {
    $messages = [
        'ok' => 'Inquiry sent. Our engineering team has received your inquiry and will reply within 24–48 hours.',
        'missing' => 'Please enter a valid Email or a WhatsApp / Phone number so we can reply.',
        'fast' => 'Please wait a second and click Send again to confirm your request.',
        'rate' => 'Too many submissions from this connection. Please wait a few minutes or contact sales@grainval.com or WhatsApp +86 175 0399 6333.',
        'error' => 'We could not submit the form right now. Please email sales@grainval.com or message us on WhatsApp at +86 175 0399 6333.',
    ];
    if ($lang === 'ru') {
        $messages['ok'] = "Заявка принята (номер {$id}). Отдел продаж GRAINVAL ответит в течение 24–48 часов.";
        $messages['missing'] = 'Пожалуйста, укажите email или номер WhatsApp, чтобы мы могли направить расчёт.';
        $messages['error'] = 'Не удалось сохранить заявку на сервере. Отправьте данные через Email или WhatsApp.';
    } elseif ($lang === 'fr') {
        $messages['ok'] = "Demande enregistrée (référence {$id}). Notre équipe GRAINVAL répond sous 24 à 48 heures.";
        $messages['missing'] = 'Veuillez indiquer votre adresse e-mail ou votre numéro WhatsApp pour recevoir notre devis.';
        $messages['error'] = "Impossible d'enregistrer la demande pour le moment. Utilisez E-mail ou WhatsApp.";
    }
    return $messages;
}

function gv_string(mixed $value): string {
    return is_string($value) || is_int($value) ? (string)$value : '';
}

function gv_line(mixed $value, int $limit): string {
    $line = trim(preg_replace('/[\p{C}\s]+/u', ' ', gv_string($value)) ?? '');
    return preg_match('/^.{0,' . $limit . '}/u', $line, $match) ? $match[0] : '';
}

function gv_page_url(mixed $value, string $lang): string {
    $url = parse_url(gv_string($value));
    $host = strtolower($url['host'] ?? '');
    $path = $url['path'] ?? '/';
    if (in_array($host, ['grainval.com', 'www.grainval.com'], true)
        && preg_match('~^/[a-zA-Z0-9_./-]{0,399}$~D', $path)) {
        return 'https://grainval.com' . $path;
    }
    return 'https://grainval.com/' . ($lang === 'en' ? '' : $lang . '/') . 'contact/';
}

function gv_directory(string $dir): bool {
    return (is_dir($dir) || @mkdir($dir, 0700, true) || is_dir($dir)) && is_writable($dir);
}

function gv_private_dir(): ?string {
    $dir = dirname(__DIR__) . '/_private';
    if (!gv_directory($dir)) {
        return null;
    }
    $rules = "<IfModule mod_authz_core.c>\n Require all denied\n</IfModule>\n"
        . "<IfModule !mod_authz_core.c>\n Order allow,deny\n Deny from all\n</IfModule>\n";
    $file = $dir . '/.htaccess';
    if (!is_file($file)) {
        @file_put_contents($file, $rules, LOCK_EX);
    }
    // Never place logs under the document root without both access guards.
    return @file_get_contents($file) === $rules ? $dir : null;
}

function gv_append(string $file, array $record): bool {
    $json = json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    if ($json === false) {
        return false;
    }
    $line = $json . "\n";
    return @file_put_contents($file, $line, FILE_APPEND | LOCK_EX) === strlen($line);
}

function gv_log(array $record, bool $quarantine = false): bool {
    $primary = getenv('GRAINVAL_INQUIRY_LOG') ?: dirname(__DIR__, 2) . '/grainval-inquiries/inquiries.jsonl';
    $file = $quarantine ? dirname($primary) . '/quarantine.jsonl' : $primary;
    if (gv_directory(dirname($file)) && gv_append($file, $record)) {
        return true;
    }
    $dir = gv_private_dir();
    return $dir !== null && gv_append($dir . '/' . ($quarantine ? 'quarantine' : 'inquiries') . '.jsonl', $record);
}

function gv_quarantine(array $record, string $flag, array $failure): void {
    if (!gv_log($record + ['flag' => $flag], true)) {
        gv_respond(503, $failure);
    }
}

// Return seconds until a slot is available, 0 if admitted, null on storage failure.
function gv_retry_after(string $ip): ?int {
    $dir = getenv('GRAINVAL_RATE_DIR') ?: dirname(__DIR__, 2) . '/.grainval-ratelimit';
    if (!gv_directory($dir)) {
        $private = gv_private_dir();
        if ($private === null || !gv_directory($private . '/rate')) {
            return null;
        }
        $dir = $private . '/rate';
    }
    $file = $dir . '/' . hash('sha256', 'gv-ip-' . $ip) . '.json';
    $fp = @fopen($file, 'c+');
    if (!$fp) {
        return null;
    }
    try {
        if (!flock($fp, LOCK_EX)) {
            return null;
        }
        $now = (int)floor(microtime(true) * 1000);
        $raw = stream_get_contents($fp);
        $times = $raw === '' ? [] : json_decode((string)$raw, true);
        if (!is_array($times)) {
            return null;
        }
        // Previous files used seconds. Keep unexpired entries during the change.
        $times = array_map(static fn($t) => is_int($t) && $t < 10000000000 ? $t * 1000 : $t, $times);
        $times = array_values(array_filter($times, static fn($t) => is_int($t) && $t > $now - 300000));
        if (count($times) >= 5) {
            return (int)ceil((min($times) + 300000 - $now) / 1000);
        }
        $times[] = $now;
        $data = json_encode($times);
        if (!rewind($fp) || !ftruncate($fp, 0) || fwrite($fp, $data) !== strlen($data) || !fflush($fp)) {
            return null;
        }
        return 0;
    } finally {
        fclose($fp);
    }
}

// Encoded words stay below 75 bytes, without splitting a UTF-8 code point.
function gv_subject(string $plain): string {
    $words = [];
    $part = '';
    foreach (preg_split('//u', $plain, -1, PREG_SPLIT_NO_EMPTY) as $char) {
        if (strlen($part) + strlen($char) > 45) {
            $words[] = '=?UTF-8?B?' . base64_encode($part) . '?=';
            $part = '';
        }
        $part .= $char;
    }
    $words[] = '=?UTF-8?B?' . base64_encode($part) . '?=';
    return implode(' ', $words);
}

function gv_mail(string $plainSubject, string $body, string $id): bool {
    $to = 'sales@grainval.com';
    $subject = gv_subject($plainSubject);
    $headers = [
        'From: GRAINVAL Website <no-reply@grainval.com>',
        'Reply-To: GRAINVAL Website <no-reply@grainval.com>',
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
        'X-GRAINVAL-Inquiry-ID: ' . $id,
    ];
    if (getenv('GRAINVAL_MAIL_DRY_RUN') === '1') {
        $capture = getenv('GRAINVAL_MAIL_CAPTURE');
        return !$capture || gv_append($capture, [
            'to' => $to, 'subject_plain' => $plainSubject, 'subject_encoded' => $subject,
            'headers' => $headers, 'body' => $body,
        ]);
    }
    try {
        return @mail($to, $subject, $body, implode("\r\n", $headers));
    } catch (Throwable $e) {
        return false;
    }
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    header('Allow: POST');
    gv_respond(405, ['ok' => false, 'message' => 'Method not allowed. Use POST.']);
}
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 65536) {
    gv_respond(413, ['ok' => false, 'message' => 'Payload too large.']);
}
$input = $_POST;
if (str_contains(strtolower($_SERVER['CONTENT_TYPE'] ?? ''), 'application/json')) {
    $raw = (string)file_get_contents('php://input', false, null, 0, 65537);
    if (strlen($raw) > 65536) {
        gv_respond(413, ['ok' => false, 'message' => 'Payload too large.']);
    }
    $input = trim($raw) === '' ? [] : json_decode($raw, true);
    if (!is_array($input)) {
        gv_respond(400, ['ok' => false, 'message' => 'Invalid JSON payload.']);
    }
}

$lang = strtolower(gv_string($input['page_lang'] ?? 'en'));
if (!in_array($lang, ['en','fr','ru'], true)) {
    $lang = 'en';
}
$ip = $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
$ip = filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
$id = 'GV-' . gmdate('Ymd') . '-' . strtoupper(bin2hex(random_bytes(6)));
$msg = gv_messages($lang, $id);
$received = gmdate('c');
$nowMs = (int)floor(microtime(true) * 1000);
$loaded = gv_string($input['form_loaded_at'] ?? '');
$elapsed = preg_match('/^[1-9]\d{12}$/D', $loaded) && (int)$loaded <= $nowMs ? $nowMs - (int)$loaded : null;

$email = trim(gv_string($input['email'] ?? ''));
$phone = trim(str_replace(["\u{00A0}", "\u{202F}"], ' ', gv_string($input['whatsapp'] ?? '')));
$name = gv_line($input['name'] ?? '', 220);
$product = gv_line($input['inferred_product'] ?? '', 160);
$url = gv_page_url($input['page_url'] ?? '', $lang);
$message = trim(str_replace(["\r\n", "\r", "\0"], ["\n", "\n", ''], gv_string($input['message'] ?? '')));
$hp = $input['website_hp'] ?? '';

$record = [
    'id' => $id, 'received_at' => $received, 'ip' => $ip,
    'name' => $name, 'email' => $email, 'whatsapp' => $phone, 'message' => $message,
    'page_lang' => $lang, 'page_url' => $url, 'inferred_product' => $product,
    'form_loaded_at' => $loaded, 'elapsed_ms' => $elapsed, 'website_hp' => $hp,
];
$quarantine = array_replace($record, array_intersect_key($input, array_flip([
    'name', 'email', 'whatsapp', 'message', 'page_lang', 'inferred_product', 'form_loaded_at', 'website_hp',
])));
$success = ['ok' => true, 'id' => $id, 'message' => $msg['ok']];
$failure = ['ok' => false, 'message' => $msg['error']];

if ($hp !== '') {
    gv_quarantine($quarantine, 'honeypot', $failure);
    gv_respond(200, $success);
}

// Reject malformed supplied contacts even when the other contact is usable.
$valid = $email !== '' || $phone !== '';
foreach (['email', 'whatsapp'] as $key) {
    $value = $input[$key] ?? '';
    if (!is_string($value) || preg_match('/[\r\n\0]/', $value)) {
        $valid = false;
    }
}
if ($email !== '' && (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)
    || !preg_match('/^[^"\s@]+@[A-Za-z0-9.-]+$/D', $email))) {
    $valid = false;
}
if ($phone !== '' && (strlen($phone) > 64 || !preg_match('~^\+?[0-9 ()./-]+$~D', $phone)
    || strlen(preg_replace('/\D/', '', $phone)) < 6)) {
    $valid = false;
}
if (!$valid) {
    gv_respond(422, ['ok' => false, 'code' => 'validation_error', 'message' => $msg['missing']]);
}

if ($elapsed === null || $elapsed < 2000) {
    gv_quarantine($quarantine, 'fast_submit', $failure);
    gv_respond(422, [
        'ok' => false, 'code' => 'fast_submit', 'message' => $msg['fast'], 'server_time_ms' => $nowMs,
    ]);
}

$retry = gv_retry_after($ip);
if ($retry === null) {
    gv_quarantine($quarantine, 'rate_storage', $failure);
    gv_respond(503, $failure);
}
if ($retry > 0) {
    gv_quarantine($quarantine, 'rate_limit', $failure);
    header('Retry-After: ' . $retry);
    gv_respond(429, ['ok' => false, 'code' => 'rate_limit', 'message' => $msg['rate']]);
}

if (!gv_log($record)) {
    gv_respond(503, $failure);
}

// Bound the header even for multibyte model names and long addresses.
$subjectProduct = $product !== '' ? $product : 'General';
while (strlen($subjectProduct) > 300) {
    $subjectProduct = preg_replace('/.$/u', '', $subjectProduct);
}
$plainSubject = '[GRAINVAL Inquiry] ' . $subjectProduct . ' — ' . ($email !== '' ? $email : $phone);
$body = implode("\n", [
    'Note: Reply directly to Buyer Email or WhatsApp below (do not reply to no-reply@grainval.com).',
    '',
    'Buyer Email: ' . ($email !== '' ? $email : '(not provided)'),
    'WhatsApp / Phone: ' . ($phone !== '' ? $phone : '(not provided)'),
    'Buyer Name: ' . ($name !== '' ? $name : '(not provided)'),
    "Language / Page URL: $lang | $url",
    'Product / Model (Page Context): ' . ($product !== '' ? $product : 'General (verify with buyer)'),
    'Inquiry ID: ' . $id,
    'Submitted (UTC): ' . $received,
    '',
    'Message:',
    $message !== '' ? $message : '(empty)',
    '',
]);
$accepted = gv_mail($plainSubject, $body, $id);
if (!gv_log(['id' => $id, 'mail_accepted' => $accepted, 'recorded_at' => gmdate('c')])) {
    error_log('GRAINVAL ' . $id . ' mail_accepted=' . (int)$accepted);
}
gv_respond(200, $success);
