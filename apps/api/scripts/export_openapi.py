"""Writes the OpenAPI contract to the repository root without starting a server or DB."""

import json
import sys
from pathlib import Path

API_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(API_ROOT))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402


def main() -> None:
    # The contract includes the endpoints that only a local personal profile mounts.
    settings = Settings(app_env="local", enable_personal_profile=True)
    schema = create_app(settings).openapi()
    target = API_ROOT.parents[1] / "openapi.json"
    target.write_text(json.dumps(schema, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
