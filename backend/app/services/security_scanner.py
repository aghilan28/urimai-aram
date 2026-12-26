import os
import socket
import struct
import time
from collections import defaultdict, deque


def scan_bytes_for_malware(content: bytes, require_scanner: bool | None = None) -> tuple[str, str]:
    """
    ClamAV-compatible malware scanner abstraction.
    Returns (status, detail) where status is one of:
    'clean', 'infected', 'scan_error', 'scanner_unavailable'.
    Never claims 'clean' when ClamAV is unavailable.
    """
    if require_scanner is None:
        require_scanner = os.getenv("REQUIRE_MALWARE_SCAN", "false").lower() == "true"

    host = os.getenv("CLAMAV_HOST", "127.0.0.1")
    port = int(os.getenv("CLAMAV_PORT", "3310"))

    try:
        with socket.create_connection((host, port), timeout=1.5) as sock:
            sock.sendall(b"zINSTREAM\0")
            sock.sendall(struct.pack("!I", len(content)))
            sock.sendall(content)
            sock.sendall(struct.pack("!I", 0))
            resp = sock.recv(1024).decode("utf-8", errors="ignore").strip()
            if "OK" in resp and "FOUND" not in resp:
                return "clean", "ClamAV scan passed."
            if "FOUND" in resp:
                return "infected", f"Malware detected by ClamAV: {resp}"
            return "scan_error", f"Unexpected ClamAV response: {resp}"
    except OSError:
        if require_scanner:
            return "scanner_unavailable", "Malware scanner is required but unavailable."
        return "scanner_unavailable", "ClamAV daemon not running; file marked as not malware-scanned."


class UploadRateLimiter:
    def __init__(self, max_uploads: int = 20, window_seconds: int = 60) -> None:
        self.max_uploads = max_uploads
        self.window_seconds = window_seconds
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def check_and_record(self, user_id: str) -> tuple[bool, int]:
        now = time.monotonic()
        bucket = self._buckets[user_id]
        while bucket and now - bucket[0] > self.window_seconds:
            bucket.popleft()
        if len(bucket) >= self.max_uploads:
            retry_after = max(1, int(self.window_seconds - (now - bucket[0])))
            return False, retry_after
        bucket.append(now)
        return True, 0

    def reset(self) -> None:
        self._buckets.clear()


upload_rate_limiter = UploadRateLimiter()
