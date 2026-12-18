"""Export the FastAPI OpenAPI schema to openapi.json for frontend integration."""

import json
from pathlib import Path
from app.main import app


def export_openapi(output_path: str = "openapi.json") -> None:
    """Write the generated OpenAPI 3.x specification to disk."""
    schema = app.openapi()
    Path(output_path).write_text(json.dumps(schema, indent=2), encoding="utf-8")
    print(f"Exported OpenAPI schema to {output_path}")


if __name__ == "__main__":
    export_openapi()
