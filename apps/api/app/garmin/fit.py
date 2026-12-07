"""Speed samples of the original activity file (a ZIP holding one FIT). Memory only."""

import io
import zipfile

from garmin_fit_sdk import Decoder, Stream

MAX_FIT_BYTES = 20 * 1024 * 1024


def _fit_bytes(archive: bytes) -> bytes | None:
    try:
        with zipfile.ZipFile(io.BytesIO(archive)) as files:
            member = next(
                (i for i in files.infolist() if i.filename.lower().endswith(".fit")), None
            )
            if member is None or member.file_size > MAX_FIT_BYTES:
                return None
            return files.read(member)
    except zipfile.BadZipFile:
        return None


def record_speeds(archive: bytes) -> list[float]:
    """Speed in m/s of every record that has one. Empty when the file cannot be fully read."""
    content = _fit_bytes(archive)
    if content is None:
        return []
    messages, errors = Decoder(Stream.from_byte_array(bytearray(content))).read()
    if errors:
        return []
    speeds = (r.get("enhanced_speed", r.get("speed")) for r in messages.get("record_mesgs", []))
    return [speed for speed in speeds if speed is not None]
