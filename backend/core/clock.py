"""
Time helpers.

datetime.utcnow() is deprecated since Python 3.12. utc_now() returns the same
naive-UTC value, so stored timestamps and comparisons keep working unchanged.
"""
from datetime import datetime, timezone


def utc_now() -> datetime:
    """Current UTC time as a naive datetime (drop-in for datetime.utcnow())."""
    return datetime.now(timezone.utc).replace(tzinfo=None)
