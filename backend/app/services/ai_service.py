"""Ollama local LLM integration with structured validation and graceful fallback."""

import json
import re
from typing import Any, Dict, List, Optional
import httpx

from app.core.config import get_settings
from app.schemas.schemas import (
    AIStatusOut,
    CodeReviewFinding,
    CodeReviewOut,
    DebugAssistantOut,
)

ADVISORY_DISCLAIMER = (
    "AI-generated reviews and debugging suggestions are advisory only and do not "
    "guarantee correctness, security, or production readiness. Always verify with tests."
)


async def check_ollama_status() -> AIStatusOut:
    """Check whether local Ollama is reachable and list installed models."""
    settings = get_settings()
    url = f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/tags"
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()
            models = [m.get("name") for m in data.get("models", []) if m.get("name")]
            return AIStatusOut(
                available=True,
                base_url=settings.OLLAMA_BASE_URL,
                models=models,
                default_model=models[0] if models else settings.OLLAMA_DEFAULT_MODEL,
                message=(
                    f"Ollama is online with {len(models)} installed model(s)."
                    if models
                    else "Ollama is online, but no models are currently pulled."
                ),
            )
    except Exception as exc:
        return AIStatusOut(
            available=False,
            base_url=settings.OLLAMA_BASE_URL,
            models=[],
            default_model=settings.OLLAMA_DEFAULT_MODEL,
            message=f"Ollama is unavailable ({type(exc).__name__}). Heuristic fallback is active.",
        )


def _extract_json_block(raw_text: str) -> Dict[str, Any]:
    """Extract and parse JSON object from LLM text, stripping markdown fences if present."""
    cleaned = raw_text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    return json.loads(cleaned)


def _heuristic_code_review(language: str, code: str, reason: str) -> CodeReviewOut:
    """Deterministic static heuristic fallback when Ollama is offline or returns invalid output."""
    findings: List[CodeReviewFinding] = []
    suggestions: List[str] = []

    if re.search(r"(SELECT|INSERT|UPDATE|DELETE).*(f\"|'|\" \+|%s|\+\s*[a-zA-Z_])", code, re.IGNORECASE):
        findings.append(
            CodeReviewFinding(
                title="Potential SQL Injection Risk",
                category="security",
                severity="critical",
                explanation="SQL query appears to concatenate or interpolate variables directly.",
                suggestion="Use parameterized queries or ORM bound parameters.",
            )
        )
        suggestions.append("Replace string-interpolated SQL with parameterized bindings.")

    if re.search(r"\b(eval|exec)\s*\(", code):
        findings.append(
            CodeReviewFinding(
                title="Unsafe Dynamic Code Execution",
                category="security",
                severity="high",
                explanation="Using eval() or exec() on untrusted input enables arbitrary code execution.",
                suggestion="Replace with safe parsing (e.g., json.loads or ast.literal_eval).",
            )
        )

    if language == "typescript" and re.search(r":\s*any\b", code):
        findings.append(
            CodeReviewFinding(
                title="Weak TypeScript Typing (any)",
                category="maintainability",
                severity="moderate",
                explanation="Using 'any' disables static type checking and hides runtime bugs.",
                suggestion="Define an explicit interface, union, or 'unknown' with type guards.",
            )
        )
        suggestions.append("Replace 'any' annotations with strict domain types.")

    if language == "javascript" and re.search(r"=\s*res\.json\(\)", code):
        findings.append(
            CodeReviewFinding(
                title="Missing await on Promise",
                category="bug",
                severity="major",
                explanation="res.json() returns a Promise; without await, data will be a Promise object.",
                suggestion="Use 'const data = await res.json();' and check 'res.ok' first.",
            )
        )

    if re.search(r"except\s*:", code):
        findings.append(
            CodeReviewFinding(
                title="Bare except Clause",
                category="best_practices",
                severity="moderate",
                explanation="Catching all exceptions indiscriminately masks KeyboardInterrupt and logic bugs.",
                suggestion="Catch specific exception types and log the error context.",
            )
        )

    if not findings:
        findings.append(
            CodeReviewFinding(
                title="Add Unit Tests & Input Validation",
                category="best_practices",
                severity="minor",
                explanation="No critical heuristic anti-patterns detected; verify edge cases with tests.",
                suggestion="Add boundary checks, docstrings, and unit tests for null/empty inputs.",
            )
        )

    if not suggestions:
        suggestions.append("Ensure all external inputs are validated and covered by automated tests.")

    score = max(40, 92 - len(findings) * 14)

    return CodeReviewOut(
        overall_assessment=(
            f"Fallback static analysis for {language} ({reason}). "
            f"Detected {len(findings)} item(s) to review."
        ),
        quality_score=score,
        issues=findings,
        suggested_improvements=suggestions,
        improved_code=code,
        model_used="heuristic-fallback",
        is_fallback=True,
        disclaimer=ADVISORY_DISCLAIMER,
    )


def _heuristic_debug_assistant(
    language: str, error_message: str, stack_trace: str, code_snippet: str, reason: str
) -> DebugAssistantOut:
    """Deterministic debugging fallback when Ollama is unavailable."""
    causes = ["Unexpected null/None value or missing key in data flow."]
    steps = [
        "Inspect the exact line number highlighted in the stack trace.",
        "Log or assert the input types and values immediately before the failing operation.",
    ]
    fixes = ["Add explicit null/boundary guards before accessing attributes or indices."]

    if "NoneType" in error_message or "null" in error_message.lower():
        causes.insert(0, "A database query or function returned None/null when an object was expected.")
        fixes.insert(0, "Check 'if row is None:' before indexing or dereferencing.")
    elif "KeyError" in error_message or "undefined" in error_message.lower():
        causes.insert(0, "Attempted to access a dictionary key or property that does not exist.")
        fixes.insert(0, "Use safe accessors like dict.get() or optional chaining (?.).")
    elif "SyntaxError" in error_message:
        causes.insert(0, "Invalid syntax such as a missing bracket, colon, or quote.")
        fixes.insert(0, "Run a linter/formatter on the affected file to pinpoint the token.")

    return DebugAssistantOut(
        error_explanation=f"Fallback diagnosis ({reason}) for {language}: {error_message}",
        likely_causes=causes,
        debugging_steps=steps,
        possible_fixes=fixes,
        corrected_code=code_snippet or "# Add null/type guards around the failing statement",
        model_used="heuristic-fallback",
        is_fallback=True,
        disclaimer=ADVISORY_DISCLAIMER,
    )


async def _resolve_model(requested_model: Optional[str]) -> str:
    """Use requested model if provided, otherwise prefer an installed Ollama model."""
    settings = get_settings()
    if requested_model:
        return requested_model
    status = await check_ollama_status()
    if status.available and status.models:
        if settings.OLLAMA_DEFAULT_MODEL in status.models:
            return settings.OLLAMA_DEFAULT_MODEL
        return status.models[0]
    return settings.OLLAMA_DEFAULT_MODEL


async def run_code_review(language: str, code: str, model: Optional[str] = None) -> CodeReviewOut:
    """Run AI code review via Ollama with strict JSON validation and fallback."""
    settings = get_settings()
    target_model = await _resolve_model(model)
    url = f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/generate"

    prompt = (
        f"You are a senior software engineer reviewing {language} code.\n"
        "Analyze for bugs, security vulnerabilities, performance, maintainability, and best practices.\n"
        "Respond ONLY with valid JSON matching this exact schema:\n"
        "{\n"
        '  "overall_assessment": "string",\n'
        '  "quality_score": 0-100 integer,\n'
        '  "issues": [{"title": "string", "category": "string", "severity": "minor|moderate|major|critical", "explanation": "string", "suggestion": "string"}],\n'
        '  "suggested_improvements": ["string"],\n'
        '  "improved_code": "string"\n'
        "}\n\n"
        f"Code:\n```{language}\n{code}\n```"
    )

    try:
        async with httpx.AsyncClient(timeout=float(settings.OLLAMA_TIMEOUT_SECONDS)) as client:
            resp = await client.post(
                url,
                json={
                    "model": target_model,
                    "prompt": prompt,
                    "stream": False,
                    "format": "json",
                    "keep_alive": "10m",
                },
            )
            resp.raise_for_status()
            raw_response = resp.json().get("response", "")
            parsed = _extract_json_block(raw_response)

            findings = [
                CodeReviewFinding(
                    title=str(item.get("title", "Code Finding")),
                    category=str(item.get("category", "quality")),
                    severity=str(item.get("severity", "moderate")),
                    explanation=str(item.get("explanation", "")),
                    suggestion=str(item.get("suggestion", "")),
                )
                for item in parsed.get("issues", [])
                if isinstance(item, dict)
            ]

            return CodeReviewOut(
                overall_assessment=str(parsed.get("overall_assessment", "Review completed.")),
                quality_score=max(0, min(100, int(parsed.get("quality_score", 75)))),
                issues=findings,
                suggested_improvements=[str(s) for s in parsed.get("suggested_improvements", [])],
                improved_code=str(parsed.get("improved_code", code)),
                model_used=target_model,
                is_fallback=False,
                disclaimer=ADVISORY_DISCLAIMER,
            )
    except Exception as exc:
        return _heuristic_code_review(language, code, f"Ollama unavailable: {type(exc).__name__}")


async def run_debug_assistant(
    language: str,
    error_message: str,
    stack_trace: str,
    code_snippet: str,
    model: Optional[str] = None,
) -> DebugAssistantOut:
    """Run AI debugging diagnosis via Ollama with strict JSON validation and fallback."""
    settings = get_settings()
    target_model = await _resolve_model(model)
    url = f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/generate"

    prompt = (
        f"You are a senior debugging engineer analyzing a {language} failure.\n"
        "Respond ONLY with valid JSON matching this exact schema:\n"
        "{\n"
        '  "error_explanation": "string",\n'
        '  "likely_causes": ["string"],\n'
        '  "debugging_steps": ["string"],\n'
        '  "possible_fixes": ["string"],\n'
        '  "corrected_code": "string"\n'
        "}\n\n"
        f"Error: {error_message}\n"
        f"Stack trace:\n{stack_trace}\n"
        f"Code snippet:\n{code_snippet}"
    )

    try:
        async with httpx.AsyncClient(timeout=float(settings.OLLAMA_TIMEOUT_SECONDS)) as client:
            resp = await client.post(
                url,
                json={
                    "model": target_model,
                    "prompt": prompt,
                    "stream": False,
                    "format": "json",
                    "keep_alive": "10m",
                },
            )
            resp.raise_for_status()
            raw_response = resp.json().get("response", "")
            parsed = _extract_json_block(raw_response)

            return DebugAssistantOut(
                error_explanation=str(parsed.get("error_explanation", error_message)),
                likely_causes=[str(x) for x in parsed.get("likely_causes", [])] or ["Check inputs."],
                debugging_steps=[str(x) for x in parsed.get("debugging_steps", [])] or ["Reproduce locally."],
                possible_fixes=[str(x) for x in parsed.get("possible_fixes", [])] or ["Add validation."],
                corrected_code=str(parsed.get("corrected_code", code_snippet)),
                model_used=target_model,
                is_fallback=False,
                disclaimer=ADVISORY_DISCLAIMER,
            )
    except Exception as exc:
        return _heuristic_debug_assistant(
            language,
            error_message,
            stack_trace,
            code_snippet,
            f"Ollama unavailable: {type(exc).__name__}",
        )
