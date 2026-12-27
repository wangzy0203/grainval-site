<?php
declare(strict_types=1);

/**
 * GRAINVAL Inquiry Endpoint (Hostinger PHP 8.x)
 * - POST only (JSON or standard form-encoded); non-POST returns 405 + Allow: POST.
 * - Honeypot anti-spam field, file-locked IP rate limit (5 / 15 min), required contact validation (422),
 *   and CR/LF header-injection sanitization.
 * - Writes JSONL audit log outside webroot (dirname(__DIR__, 2) . '/grainval-inquiries.log') before mail(),
 *   falling back to a Require-all-denied _private directory if parent is unwritable.
 * - Dispatches UTF-8 email to sales@grainval.com with From: no-reply@grainval.com.
 */

header('Content-Type: application/json; charset=UTF-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function gv_respond(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function gv_clean_line(mixed $val, int $maxLen = 240): string {
    if (!is_string($val) && !is_numeric($val)) {
        return '';
    }
    $s = str_replace(["\r", "\n", "\0"], ' ', (string)$val);
    $s = trim(preg_replace('/\s+/u', ' ', $s) ?? $s);
    if (function_exists('mb_substr')) {
        return mb_substr($s, 0, $maxLen, 'UTF-8');
    }
    return substr($s, 0, $maxLen);
}

function gv_clean_multiline(mixed $val, int $maxLen = 2000): string {
    if (!is_string($val) && !is_numeric($val)) {
        return '';
    }
    $s = str_replace(["\r\n", "\r", "\0"], ["\n", "\n", ''], (string)$val);
    $s = trim($s);
    if (function_exists('mb_substr')) {
        return mb_substr($s, 0, $maxLen, 'UTF-8');
    }
    return substr($s, 0, $maxLen);
}

function gv_extract_safe_email(string $raw): string {
    $clean = str_replace(["\r", "\n", "\0", '<', '>', ',', ';'], ' ', $raw);
    if (preg_match('/[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}/i', $clean, $m)) {
        $candidate = trim($m[0]);
        if (filter_var($candidate, FILTER_VALIDATE_EMAIL) !== false && !preg_match('/[\r\n\0]/', $candidate)) {
            return $candidate;
        }
    }
    return '';
}

function gv_client_ip(): string {
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
    if (filter_var($ip, FILTER_VALIDATE_IP) === false) {
        return '0.0.0.0';
    }
    return $ip;
}

function gv_check_rate_limit(string $ip, int $maxAttempts = 5, int $windowSeconds = 900): bool {
    $envDir = getenv('GRAINVAL_RATE_DIR');
    $rateDir = (is_string($envDir) && $envDir !== '')
        ? $envDir
        : (dirname(__DIR__, 2) . '/.grainval-ratelimit');

    if (!is_dir($rateDir)) {
        @mkdir($rateDir, 0750, true);
    }
    if (!is_dir($rateDir) || !is_writable($rateDir)) {
        $rateDir = rtrim(sys_get_temp_dir(), '/\\') . '/grainval-ratelimit';
        if (!is_dir($rateDir)) {
            @mkdir($rateDir, 0750, true);
        }
    }
    if (!is_dir($rateDir) || !is_writable($rateDir)) {
        return true;
    }

    $file = $rateDir . '/' . hash('sha256', 'gv-ip-' . $ip) . '.json';
    $fh = @fopen($file, 'c+');
    if ($fh === false) {
        return true;
    }
    if (!flock($fh, LOCK_EX)) {
        fclose($fh);
        return true;
    }

    $now = time();
    $raw = stream_get_contents($fh);
    $timestamps = [];
    if (is_string($raw) && $raw !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            foreach ($decoded as $ts) {
                if (is_int($ts) && ($now - $ts) < $windowSeconds) {
                    $timestamps[] = $ts;
                }
            }
        }
    }

    if (count($timestamps) >= $maxAttempts) {
        flock($fh, LOCK_UN);
        fclose($fh);
        return false;
    }

    $timestamps[] = $now;
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($timestamps));
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
    return true;
}

function gv_append_log(array $record): bool {
    $line = json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n";
    $envLog = getenv('GRAINVAL_INQUIRY_LOG');
    $primary = (is_string($envLog) && $envLog !== '')
        ? $envLog
        : (dirname(__DIR__, 2) . '/grainval-inquiries.log');

    $primaryDir = dirname($primary);
    if (is_dir($primaryDir) && is_writable($primaryDir)) {
        if (@file_put_contents($primary, $line, FILE_APPEND | LOCK_EX) !== false) {
            return true;
        }
    }

    // Fallback: protected _private directory inside site root with strict Require all denied
    $fallbackDir = dirname(__DIR__) . '/_private';
    if (!is_dir($fallbackDir)) {
        @mkdir($fallbackDir, 0750, true);
    }
    if (is_dir($fallbackDir) && is_writable($fallbackDir)) {
        $hta = $fallbackDir . '/.htaccess';
        if (!file_exists($hta)) {
            @file_put_contents(
                $hta,
                "<IfModule mod_authz_core.c>\n Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n Order allow,deny\n Deny from all\n</IfModule>\n",
                LOCK_EX
            );
        }
        $fallbackFile = $fallbackDir . '/grainval-inquiries.log';
        if (@file_put_contents($fallbackFile, $line, FILE_APPEND | LOCK_EX) !== false) {
            return true;
        }
    }
    return false;
}

function gv_messages(string $lang, string $id): array {
    if ($lang === 'ru') {
        return [
            'ok' => "Заявка принята (номер {$id}). Отдел продаж GRAINVAL ответит в течение 24–48 часов.",
            'missing' => 'Пожалуйста, укажите email или номер WhatsApp, чтобы мы могли направить расчёт.',
            'rate' => 'Слишком много отправок с этого подключения. Подождите 15 минут или напишите на sales@grainval.com.',
            'error' => 'Не удалось сохранить заявку на сервере. Отправьте данные через Email или WhatsApp.',
        ];
    }
    if ($lang === 'fr') {
        return [
            'ok' => "Demande enregistrée (référence {$id}). Notre équipe GRAINVAL répond sous 24 à 48 heures.",
            'missing' => 'Veuillez indiquer votre adresse e-mail ou votre numéro WhatsApp pour recevoir notre devis.',
            'rate' => 'Trop de demandes depuis cette connexion. Patientez 15 minutes ou écrivez à sales@grainval.com.',
            'error' => "Impossible d'enregistrer la demande pour le moment. Utilisez E-mail ou WhatsApp.",
        ];
    }
    return [
        'ok' => "Inquiry received (reference {$id}). Our GRAINVAL sales team responds within 24 to 48 hours.",
        'missing' => 'Please enter your email address or WhatsApp number so our team can reply.',
        'rate' => 'Too many submissions from this connection. Please wait 15 minutes or email sales@grainval.com.',
        'error' => 'Unable to store your inquiry right now. Please send via Email or WhatsApp.',
    ];
}

// 1. Enforce POST only
$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
if ($method !== 'POST') {
    header('Allow: POST');
    gv_respond(405, ['ok' => false, 'message' => 'Method not allowed. Use POST.']);
}

// 2. Parse JSON or form-encoded payload
$contentType = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
$input = [];
if (str_contains($contentType, 'application/json')) {
    $rawBody = (string)file_get_contents('php://input');
    if (strlen($rawBody) > 65536) {
        gv_respond(413, ['ok' => false, 'message' => 'Payload too large.']);
    }
    $decoded = json_decode($rawBody, true);
    if (!is_array($decoded)) {
        gv_respond(400, ['ok' => false, 'message' => 'Invalid JSON payload.']);
    }
    $input = $decoded;
} else {
    $input = $_POST;
    if (empty($input)) {
        $rawBody = (string)file_get_contents('php://input');
        if ($rawBody !== '' && strlen($rawBody) <= 65536) {
            $decoded = json_decode($rawBody, true);
            if (is_array($decoded)) {
                $input = $decoded;
            }
        }
    }
}

// 3. Honeypot anti-spam check
$hp = gv_clean_line($input['website_hp'] ?? $input['website'] ?? '', 120);
if ($hp !== '') {
    gv_respond(400, ['ok' => false, 'message' => 'Invalid submission.']);
}

// 4. Language & fields sanitization
$lang = strtolower(gv_clean_line($input['lang'] ?? 'en', 10));
if (!in_array($lang, ['en', 'ru', 'fr'], true)) {
    $lang = 'en';
}

$selection   = gv_clean_line($input['selection'] ?? '', 240);
$crop        = gv_clean_line($input['crop'] ?? '', 160);
$capacity    = gv_clean_line($input['capacity'] ?? '', 240);
$power       = gv_clean_line($input['power'] ?? '', 240);
$destination = gv_clean_line($input['destination'] ?? '', 240);
$name        = gv_clean_line($input['name'] ?? '', 240);
$reply       = gv_clean_line($input['reply'] ?? ($input['email'] ?? ($input['phone'] ?? '')), 240);
$notes       = gv_clean_multiline($input['notes'] ?? '', 2000);
$pageUrl     = gv_clean_line($input['page_url'] ?? '', 400);

$msgs = gv_messages($lang, '');

// 5. Required contact validation (422)
if ($reply === '' || strlen($reply) < 3) {
    gv_respond(422, ['ok' => false, 'message' => $msgs['missing']]);
}

// 6. File-locked IP rate limiting (5 requests per 15 minutes -> 429)
$ip = gv_client_ip();
if (!gv_check_rate_limit($ip, 5, 900)) {
    header('Retry-After: 900');
    gv_respond(429, ['ok' => false, 'message' => $msgs['rate']]);
}

// 7. Build record & write outside-webroot JSONL log BEFORE mail()
$id = 'GV-' . gmdate('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
$receivedAt = gmdate('c');
$record = [
    'id'          => $id,
    'received_at' => $receivedAt,
    'lang'        => $lang,
    'ip'          => $ip,
    'page_url'    => $pageUrl,
    'selection'   => $selection,
    'crop'        => $crop,
    'capacity'    => $capacity,
    'power'       => $power,
    'destination' => $destination,
    'name'        => $name,
    'reply'       => $reply,
    'notes'       => $notes,
];

$logged = gv_append_log($record);

// 8. Build UTF-8 email to sales@grainval.com (header-injection safe)
$subjectParts = ['GRAINVAL Inquiry', strtoupper($lang), $id];
if ($selection !== '') {
    $subjectParts[] = $selection;
}
$plainSubject = gv_clean_line(implode(' | ', $subjectParts), 200);
$encodedSubject = '=?UTF-8?B?' . base64_encode($plainSubject) . '?=';

$bodyLines = [
    "GRAINVAL Website Inquiry",
    "Reference ID: {$id}",
    "Received (UTC): {$receivedAt}",
    "Language: " . strtoupper($lang),
    "Source Page: " . ($pageUrl !== '' ? $pageUrl : 'https://grainval.com/contact/'),
    "Client IP: {$ip}",
    str_repeat('-', 48),
    "Selected Machine / Solution: " . ($selection !== '' ? $selection : '-'),
    "Raw Crop: " . ($crop !== '' ? $crop : '-'),
    "Target Capacity: " . ($capacity !== '' ? $capacity : '-'),
    "Power Standard: " . ($power !== '' ? $power : '-'),
    "Destination Country / Port: " . ($destination !== '' ? $destination : '-'),
    "Contact Name: " . ($name !== '' ? $name : '-'),
    "Email / WhatsApp: {$reply}",
    str_repeat('-', 48),
    "Project Notes:",
    ($notes !== '' ? $notes : '-'),
];
$mailBody = implode("\n", $bodyLines) . "\n";

$headers = [
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'From: GRAINVAL Website <no-reply@grainval.com>',
    'X-GRAINVAL-Inquiry-ID: ' . gv_clean_line($id, 64),
];
$visitorEmail = gv_extract_safe_email($reply);
if ($visitorEmail !== '') {
    $headers[] = 'Reply-To: ' . $visitorEmail;
}
$headerStr = implode("\r\n", $headers);

$dryRun = getenv('GRAINVAL_MAIL_DRY_RUN') === '1';
if ($dryRun) {
    $mailed = true;
    $capturePath = getenv('GRAINVAL_MAIL_CAPTURE');
    if (is_string($capturePath) && $capturePath !== '') {
        @file_put_contents(
            $capturePath,
            json_encode([
                'to' => 'sales@grainval.com',
                'subject_plain' => $plainSubject,
                'subject_encoded' => $encodedSubject,
                'headers' => $headers,
                'body' => $mailBody,
            ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . "\n",
            FILE_APPEND | LOCK_EX
        );
    }
} else {
    $mailed = @mail('sales@grainval.com', $encodedSubject, $mailBody, $headerStr);
}

$finalMsgs = gv_messages($lang, $id);
if (!$logged && !$mailed) {
    gv_respond(500, [
        'ok' => false,
        'id' => $id,
        'logged' => false,
        'mailed' => false,
        'message' => $finalMsgs['error'],
    ]);
}

gv_respond(200, [
    'ok' => true,
    'id' => $id,
    'logged' => $logged,
    'mailed' => (bool)$mailed,
    'message' => $finalMsgs['ok'],
]);
