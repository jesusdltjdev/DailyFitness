from pydantic import BaseModel, ConfigDict


class StrictModel(BaseModel):
    """Base for every HTTP contract: unknown fields are rejected (RF-05)."""

    model_config = ConfigDict(extra="forbid")
