"""
Configuration management for Mini! CLI.
"""

import os
import json
try:
    import yaml
    _YamlError = yaml.YAMLError
except ImportError:
    # pyyaml isn't in requirements.txt (see requirements.txt fix), so a clean
    # install can genuinely be missing it. Previously this made the whole
    # `import config` fail, which main.py's `except ImportError` silently
    # caught by substituting a bundled fallback CLIConfig class that has NO
    # env-var override support at all — meaning things like
    # MINI_MAX_CONTEXT_TOKENS silently did nothing on affected installs, with
    # no error to say why. Degrade gracefully instead: YAML config files
    # become unavailable (JSON config files and env vars still work fully),
    # rather than losing the entire config system over one missing package.
    yaml = None
    class _YamlError(Exception):
        pass
from dataclasses import dataclass, field, asdict
from datetime import datetime
from pathlib import Path
from typing import Dict, Any, Optional, List, Union


def _load_config_file(file_path: Path) -> Optional[Dict[str, Any]]:
    """
    Load configuration from a YAML or JSON file.
    
    Args:
        file_path: Path to the configuration file
        
    Returns:
        Dictionary with configuration or None if file doesn't exist or has errors
    """
    if not file_path.exists():
        return None
    
    try:
        with open(file_path, 'r') as f:
            content = f.read().strip()
            if not content:
                return {}
            
            if file_path.suffix.lower() in ['.yaml', '.yml']:
                if yaml is None:
                    print(f"Warning: {file_path} is a YAML config file but pyyaml isn't installed — skipping. Run: pip install pyyaml")
                    return None
                return yaml.safe_load(content) or {}
            elif file_path.suffix.lower() == '.json':
                return json.loads(content) or {}
            else:
                # Try to guess format based on content
                if content.startswith('{'):
                    return json.loads(content) or {}
                elif yaml is None:
                    print(f"Warning: {file_path} looks like YAML but pyyaml isn't installed — skipping. Run: pip install pyyaml")
                    return None
                else:
                    return yaml.safe_load(content) or {}
    except (_YamlError, json.JSONDecodeError) as e:
        print(f"Warning: Failed to parse config file {file_path}: {e}")
        return None
    except Exception as e:
        print(f"Warning: Failed to load config file {file_path}: {e}")
        return None


def _find_config_files() -> List[Path]:
    """
    Find configuration files in standard locations.
    
    Returns:
        List of configuration file paths in order of precedence (highest first)
    """
    config_files = []
    
    # Project-specific config (current directory)
    project_configs = [
        Path(".mini/config.yaml"),
        Path(".mini/config.yml"),
        Path(".mini/config.json"),
        Path("mini.config.yaml"),
        Path("mini.config.yml"),
        Path("mini.config.json"),
    ]
    
    # User-specific config (home directory)
    home = Path.home()
    user_configs = [
        home / ".mini" / "cli" / "config.yaml",
        home / ".mini" / "cli" / "config.yml",
        home / ".mini" / "cli" / "config.json",
        home / ".minirc.yaml",
        home / ".minirc.yml",
        home / ".minirc.json",
    ]
    
    # System-wide config
    system_configs = [
        Path("/etc/mini/cli/config.yaml"),
        Path("/etc/mini/cli/config.yml"),
        Path("/etc/mini/cli/config.json"),
    ]
    
    # Check all paths, add existing files to the list
    for config_path in project_configs + user_configs + system_configs:
        if config_path.exists():
            config_files.append(config_path)
    
    return config_files


def _merge_configs(configs: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Merge multiple configuration dictionaries.
    
    Args:
        configs: List of configuration dictionaries in order of precedence
                 (first item has highest precedence)
    
    Returns:
        Merged configuration dictionary
    """
    merged = {}
    
    # Reverse the list so we apply lower precedence first,
    # then overwrite with higher precedence
    for config in reversed(configs):
        if config:
            # Simple merge (not deep for nested dicts - but we don't have nested configs)
            merged.update(config)
    
    return merged


@dataclass
class CLIConfig:
    """Configuration settings for CLI behavior."""
    
    # UI settings
    live_refresh_per_second: int = 20
    live_min_update_interval: float = 0.04  # debounce Live updates to reduce flicker/CPU
    debug_ui: bool = False  # Debug output disabled
    # When true, prefer showing reasoning (streamed) and tool tiles, and suppress printing the final
    # assistant response content to avoid redundant output (useful for reasoning-capable models).
    #
    # Default is False because most users expect to see BOTH the reasoning stream (when available)
    # and the final assistant response (and some terminals clear Live regions, which can otherwise
    # cause reasoning to disappear).
    ui_reasoning_only: bool = False
    
    # Context management
    # Soft limit for compaction trigger. Keep this below the true model window to leave room for:
    # - tool definitions / system overhead
    # - completion tokens
    # - safety margin
    #
    # Soft compaction trigger. DeepSeek V4 (v4-pro / v4-flash) supports a
    # 1,048,576-token context window. The trigger used to sit at ~91%
    # (~950k), but the char-count token estimate this is checked against
    # (_estimate_messages_tokens) can undercount real usage on code/JSON-heavy
    # conversations by ~9-10% even with its 1.6x safety multiplier — measured
    # on a real stuck session: estimate said 943,779 (under budget) while the
    # API's actual count was 1,032,267 (over the hard limit once completion
    # tokens were added). Set the trigger at ~71% (~750k) so that error band,
    # plus completion tokens and tool-definition overhead, can never push a
    # request over the real ceiling. Override via MINI_MAX_CONTEXT_TOKENS env var.
    # Legacy DeepSeek v3.x is ~128k total — if using v3, set this to ~110k.
    max_context_tokens: int = 750_000
    
    # Compaction settings
    # When compaction triggers (rare with 900k threshold), compress to a
    # compact resume prompt so long-running sessions can continue seamlessly.
    compaction_target_tokens: int = 24000
    # Compaction strategy:
    # - "resume_prompt": single LLM call that produces a compact "resume prompt" and resets history
    #   (recommended: preserves long-horizon state in a single bootstrap message)
    compaction_mode: str = "resume_prompt"
    # Max tokens for the compaction summary/resume prompt model call.
    # Raised from 2500 to 4000 — thinking is now disabled during compaction
    # so the full budget goes to the compressed output.
    compaction_summary_max_tokens: int = 4000
    
    # Timeboxing settings
    # Default timebox duration in seconds (0 means no time limit)
    default_timebox_seconds: int = 3600
    # Show warning when time remaining is below this threshold (seconds)
    timebox_warning_threshold_seconds: int = 300
    # Enable timebox notifications in UI
    enable_timebox_notifications: bool = True
    # Custom timebox prompt template (optional)
    # Available placeholders: {anchor_date}, {remaining_min}, {remaining_sec}
    # Whole-minute granularity on purpose: rapid re-injection within the same minute
    # produces an identical prompt string, which dedupes conversation-history bloat
    # if the agent turn loops faster than expected.
    timebox_prompt_template: str = (
        "Timebox: keep working continuously until the goal time elapses "
        "(started on {anchor_date}; ~{remaining_min}m remaining)."
    )
    # No-time-limit prompt template
    no_time_limit_prompt_template: str = (
        "Timebox: keep working continuously (no time limit; started on {anchor_date})."
    )
    
    # Loaded config files (for debugging/inspection)
    loaded_config_files: List[str] = field(default_factory=list, init=False)
    
    def __post_init__(self):
        """Load configuration from files and environment variables after initialization."""
        self._load_configuration()
    
    def _load_configuration(self):
        """Load configuration from all sources with proper precedence."""
        # Step 1: Load from config files
        config_files = _find_config_files()
        self.loaded_config_files = [str(f) for f in config_files]
        
        file_configs = []
        for config_file in config_files:
            config = _load_config_file(config_file)
            if config is not None:
                file_configs.append(config)
        
        # Merge file configurations (project config has highest precedence)
        merged_file_config = _merge_configs(file_configs) if file_configs else {}
        
        # Step 2: Apply file configurations
        for key, value in merged_file_config.items():
            if hasattr(self, key):
                setattr(self, key, value)
        
        # Step 3: Apply environment variables (override file configs)
        self._apply_environment_variables()
    
    def _apply_environment_variables(self):
        """Apply environment variable overrides."""
        # UI settings
        if "MINI_LIVE_REFRESH_PER_SECOND" in os.environ:
            self.live_refresh_per_second = int(os.environ["MINI_LIVE_REFRESH_PER_SECOND"])
        if "MINI_LIVE_MIN_UPDATE_INTERVAL" in os.environ:
            self.live_min_update_interval = float(os.environ["MINI_LIVE_MIN_UPDATE_INTERVAL"])
        if "MINI_DEBUG_UI" in os.environ:
            self.debug_ui = os.environ["MINI_DEBUG_UI"].lower() == "true"
        if "MINI_UI_REASONING_ONLY" in os.environ:
            self.ui_reasoning_only = os.environ["MINI_UI_REASONING_ONLY"].strip().lower() in ("1", "true", "yes", "y", "on")
        
        # Context management
        if "MINI_MAX_CONTEXT_TOKENS" in os.environ:
            self.max_context_tokens = int(os.environ["MINI_MAX_CONTEXT_TOKENS"])
        
        # Compaction settings
        if "MINI_COMPACTION_TARGET_TOKENS" in os.environ:
            self.compaction_target_tokens = int(os.environ["MINI_COMPACTION_TARGET_TOKENS"])
        if "MINI_COMPACTION_MODE" in os.environ:
            mode = os.environ["MINI_COMPACTION_MODE"].strip()
            self.compaction_mode = mode if mode else "iterative"
        if "MINI_COMPACTION_SUMMARY_MAX_TOKENS" in os.environ:
            self.compaction_summary_max_tokens = int(os.environ["MINI_COMPACTION_SUMMARY_MAX_TOKENS"])
        
        # Timeboxing settings
        if "MINI_DEFAULT_TIMEBOX_SECONDS" in os.environ:
            self.default_timebox_seconds = int(os.environ["MINI_DEFAULT_TIMEBOX_SECONDS"])
        if "MINI_TIMEBOX_WARNING_THRESHOLD_SECONDS" in os.environ:
            self.timebox_warning_threshold_seconds = int(os.environ["MINI_TIMEBOX_WARNING_THRESHOLD_SECONDS"])
        if "MINI_ENABLE_TIMEBOX_NOTIFICATIONS" in os.environ:
            self.enable_timebox_notifications = os.environ["MINI_ENABLE_TIMEBOX_NOTIFICATIONS"].lower() == "true"
        if "MINI_TIMEBOX_PROMPT_TEMPLATE" in os.environ:
            self.timebox_prompt_template = os.environ["MINI_TIMEBOX_PROMPT_TEMPLATE"]
        if "MINI_NO_TIME_LIMIT_PROMPT_TEMPLATE" in os.environ:
            self.no_time_limit_prompt_template = os.environ["MINI_NO_TIME_LIMIT_PROMPT_TEMPLATE"]
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert configuration to dictionary."""
        return asdict(self)
    
    def save_to_file(self, file_path: Union[str, Path], format: str = "yaml"):
        """
        Save configuration to a file.
        
        Args:
            file_path: Path to save configuration to
            format: Output format ("yaml" or "json")
        """
        config_dict = self.to_dict()
        # Remove the loaded_config_files field for cleaner output
        config_dict.pop("loaded_config_files", None)
        
        path = Path(file_path)
        path.parent.mkdir(parents=True, exist_ok=True)
        
        try:
            with open(path, 'w') as f:
                if format.lower() == "json" or yaml is None:
                    if yaml is None and format.lower() != "json":
                        print("Warning: pyyaml isn't installed — saving as JSON instead. Run: pip install pyyaml")
                    json.dump(config_dict, f, indent=2)
                else:  # yaml
                    yaml.dump(config_dict, f, default_flow_style=False)
        except Exception as e:
            print(f"Error saving configuration to {file_path}: {e}")
            raise
    
    @classmethod
    def from_file(cls, file_path: Union[str, Path]) -> "CLIConfig":
        """
        Create configuration from a file.
        
        Args:
            file_path: Path to configuration file
            
        Returns:
            CLIConfig instance
        """
        config_dict = _load_config_file(Path(file_path))
        if config_dict is None:
            config_dict = {}
        
        # Create instance with defaults, then update with file config
        instance = cls()
        for key, value in config_dict.items():
            if hasattr(instance, key):
                setattr(instance, key, value)
        
        # Apply environment variables (to match normal initialization behavior)
        instance._apply_environment_variables()
        
        return instance
    
    def get_autopilot_prompt(self, anchor_date: str, remaining_seconds: int) -> str:
        """
        Generate the autopilot user prompt for timeboxed work.
        
        Args:
            anchor_date: The date when timebox started (YYYY-MM-DD)
            remaining_seconds: Remaining seconds, negative means no time limit
            
        Returns:
            Formatted user prompt string
        """
        if remaining_seconds < 0:
            timebox_line = self.no_time_limit_prompt_template.format(
                anchor_date=anchor_date
            )
        else:
            # Round to the nearest whole minute so consecutive re-injections
            # in the same minute produce an identical string (dedupe-friendly).
            remaining_seconds = max(0, int(remaining_seconds))
            remaining_min = (remaining_seconds + 30) // 60
            # Back-compat: template may still reference {remaining_sec}; always pass 0.
            timebox_line = self.timebox_prompt_template.format(
                anchor_date=anchor_date,
                remaining_min=remaining_min,
                remaining_sec=0,
            )
        
        return (
            "Continue working autonomously.\n\n"
            f"{timebox_line}\n\n"
            "IMPORTANT:\n"
            "- Continue from the CURRENT conversation state. Do NOT reset context.\n"
            "- If you asked the user any questions, answer them yourself with the best reasonable assumptions and proceed.\n"
            "- If multiple reasonable options exist, pick one and state the assumption briefly.\n"
            "- Do not pause for confirmation; keep making progress and using tools as needed.\n"
        )