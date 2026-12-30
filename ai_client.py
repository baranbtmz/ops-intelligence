"""Shared OpenAI JSON requests with explicit budgets and output validation."""
import json
import logging
import os
import re
from openai import OpenAI

logger = logging.getLogger(__name__)


_EMAIL = re.compile(r"[\w.%+-]+@[\w-]+(?:\.[\w-]+)+")


def without_emails(text):
    """Text for the AI provider: an e-mail address never leaves OPS, whoever typed or sent it."""
    return _EMAIL.sub("[e-mail]", str(text or ""))


on_usage = None  # set by main.py: called with (feature, response) after every model call


def report_usage(feature, response):
    """Hand the provider's token counts to the cost record. Measuring must never break an answer."""
    if on_usage:
        try:
            on_usage(feature, response)
        except Exception:
            logger.warning("AI usage not recorded for %s", feature, exc_info=True)


def create_json_response(*, model, system, user, max_output_tokens=6000, client=None, feature="analysis"):
    client = client or OpenAI(timeout=float(os.getenv("OPENAI_TIMEOUT_SECONDS", "75")), max_retries=1)
    kwargs = {
        "model": model,
        "input": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        "text": {"format": {"type": "json_object"}},
        "max_output_tokens": max_output_tokens,
        "store": False,
    }
    if model.startswith(("gpt-6", "gpt-5", "o3", "o4")):
        kwargs["reasoning"] = {"effort": os.getenv("OPENAI_REASONING_EFFORT", "low")}
    response = client.responses.create(**kwargs)
    report_usage(feature, response)
    if response.status != "completed":
        raise ValueError("AI response did not complete within its output budget")
    parsed = json.loads(response.output_text)
    if not isinstance(parsed, dict):
        raise ValueError("AI response must be a JSON object")
    return parsed, response
