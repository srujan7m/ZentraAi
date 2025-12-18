"""
JSON Schema validator with auto-repair attempts.
"""

import json
import re
from pathlib import Path
from typing import Any
from jsonschema import validate, ValidationError, Draft7Validator


# Load schemas from files
SCHEMAS_DIR = Path(__file__).parent.parent / "schemas"


def load_schema(schema_name: str) -> dict[str, Any]:
    """Load a JSON schema by name."""
    schema_path = SCHEMAS_DIR / f"{schema_name}.schema.json"
    if not schema_path.exists():
        raise FileNotFoundError(f"Schema not found: {schema_name}")
    
    with open(schema_path, "r", encoding="utf-8") as f:
        return json.load(f)


def extract_json_from_text(text: str) -> dict[str, Any] | None:
    """
    Attempt to extract JSON from text that might contain extra content.
    Handles cases where model returns JSON with surrounding text or in code blocks.
    Also handles truncated code blocks where closing ``` is missing.
    """
    # First, try to strip markdown code fences if present
    # Handle complete code blocks: ```json ... ```
    code_block_match = re.search(r"```(?:json)?\s*\n?([\s\S]*?)\n?```", text)
    if code_block_match:
        try:
            return json.loads(code_block_match.group(1))
        except json.JSONDecodeError:
            pass
    
    # Handle truncated code blocks: ```json ... (no closing ```)
    # This is common when max_tokens cuts off the response
    truncated_block_match = re.search(r"```(?:json)?\s*\n?([\s\S]+)", text)
    if truncated_block_match:
        block_content = truncated_block_match.group(1)
        # Clean up any trailing incomplete content
        # Try to find the last complete JSON structure
        try:
            return json.loads(block_content)
        except json.JSONDecodeError:
            # Try to repair truncated JSON by finding last valid closing
            repaired = repair_truncated_json(block_content)
            if repaired:
                return repaired
    
    # Try to find standalone JSON object
    json_match = re.search(r"\{[\s\S]*\}", text)
    if json_match:
        try:
            return json.loads(json_match.group())
        except json.JSONDecodeError:
            # Try to repair truncated JSON
            repaired = repair_truncated_json(json_match.group())
            if repaired:
                return repaired
    
    # Try to find JSON array
    array_match = re.search(r"\[[\s\S]*\]", text)
    if array_match:
        try:
            return json.loads(array_match.group())
        except json.JSONDecodeError:
            pass
    
    return None


def repair_truncated_json(text: str) -> dict[str, Any] | None:
    """
    Attempt to repair truncated JSON by closing open brackets/braces.
    This handles cases where response was cut off due to max_tokens.
    """
    # Count open vs. closed brackets
    open_braces = text.count('{') - text.count('}')
    open_brackets = text.count('[') - text.count(']')
    
    # Remove any trailing incomplete string (cut off in middle of a string value)
    # Look for unclosed quotes
    in_string = False
    escape_next = False
    last_safe_pos = len(text)
    
    for i, char in enumerate(text):
        if escape_next:
            escape_next = False
            continue
        if char == '\\':
            escape_next = True
            continue
        if char == '"':
            in_string = not in_string
        if not in_string and char in ',]}':
            last_safe_pos = i + 1
    
    # If we ended in a string, truncate to last safe position
    if in_string:
        text = text[:last_safe_pos]
        # Recalculate brackets after truncation
        open_braces = text.count('{') - text.count('}')
        open_brackets = text.count('[') - text.count(']')
    
    # Add missing closing brackets/braces
    repaired = text.rstrip()
    
    # Remove trailing comma if any
    if repaired.endswith(','):
        repaired = repaired[:-1]
    
    # Close arrays first, then objects
    repaired += ']' * open_brackets
    repaired += '}' * open_braces
    
    try:
        return json.loads(repaired)
    except json.JSONDecodeError:
        return None


def validate_and_repair(
    data: dict[str, Any] | str,
    schema_name: str,
) -> tuple[dict[str, Any], list[str]]:
    """
    Validate data against schema and attempt repairs if needed.
    
    Args:
        data: Data to validate (dict or JSON string)
        schema_name: Name of schema file (without extension)
    
    Returns:
        Tuple of (validated_data, list_of_warnings)
    
    Raises:
        ValidationError: If validation fails after repair attempts
    """
    warnings: list[str] = []
    schema = load_schema(schema_name)
    
    # Parse if string
    if isinstance(data, str):
        try:
            parsed = json.loads(data)
        except json.JSONDecodeError:
            # Try to extract JSON from text
            parsed = extract_json_from_text(data)
            if parsed is None:
                raise ValidationError("Could not parse JSON from response")
            warnings.append("Extracted JSON from surrounding text")
        data = parsed
    
    # Validate
    validator = Draft7Validator(schema)
    errors = list(validator.iter_errors(data))
    
    if not errors:
        return data, warnings
    
    # Attempt repairs for common issues
    repaired_data = dict(data)
    
    for error in errors:
        path = list(error.absolute_path)
        
        # Missing required field - try to add default
        if error.validator == "required":
            missing = set(error.validator_value) - set(error.instance.keys())
            for field in missing:
                # Add empty defaults based on schema
                field_schema = schema.get("properties", {}).get(field, {})
                field_type = field_schema.get("type", "string")
                
                if field_type == "string":
                    repaired_data[field] = ""
                elif field_type == "array":
                    repaired_data[field] = []
                elif field_type == "object":
                    repaired_data[field] = {}
                elif field_type == "integer":
                    repaired_data[field] = 0
                elif field_type == "number":
                    repaired_data[field] = 0.0
                elif field_type == "boolean":
                    repaired_data[field] = False
                
                warnings.append(f"Added default for missing field: {field}")
    
    # Re-validate after repairs
    errors = list(validator.iter_errors(repaired_data))
    if errors:
        error_messages = [f"{e.path}: {e.message}" for e in errors[:5]]
        raise ValidationError(
            f"Schema validation failed: {'; '.join(error_messages)}"
        )
    
    return repaired_data, warnings


class SchemaValidationResult:
    """Result of schema validation."""
    
    def __init__(
        self,
        success: bool,
        data: dict[str, Any] | None = None,
        errors: list[str] | None = None,
        warnings: list[str] | None = None,
    ):
        self.success = success
        self.data = data
        self.errors = errors or []
        self.warnings = warnings or []


def safe_validate(
    data: dict[str, Any] | str,
    schema_name: str,
) -> SchemaValidationResult:
    """
    Safely validate data, catching all exceptions.
    
    Returns SchemaValidationResult instead of raising.
    """
    try:
        validated, warnings = validate_and_repair(data, schema_name)
        return SchemaValidationResult(
            success=True,
            data=validated,
            warnings=warnings,
        )
    except ValidationError as e:
        return SchemaValidationResult(
            success=False,
            errors=[str(e)],
        )
    except Exception as e:
        return SchemaValidationResult(
            success=False,
            errors=[f"Unexpected error: {str(e)}"],
        )
