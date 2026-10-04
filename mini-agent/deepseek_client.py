"""
DeepSeek API Client with function calling support
Supports both direct API access and billing relay mode
Also supports OpenRouter for other models
"""

from typing import List, Dict, Any, Optional, Iterator, Union
import os
# ⚡ Hafif istemci: ağır `openai` SDK yerine mini_openai (başlangıç 9s -> ~0.2s)
from mini_openai import LightOpenAI as OpenAI
ChatCompletion = object          # tip ipuçları için (SDK tipleri yerine)
ChatCompletionChunk = object


class DeepSeekClient:
    @staticmethod
    def _sanitize_messages(messages: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Many parts of the CLI store extra metadata on messages (e.g. ts/timestamp).
        Some providers (notably Fireworks) reject unknown fields. Strip to an OpenAI-compatible shape.
        """
        sanitized: List[Dict[str, Any]] = []
        for m in messages or []:
            if not isinstance(m, dict):
                continue
            role = m.get("role")
            if not role:
                continue
            out: Dict[str, Any] = {"role": role}
            # Common OpenAI message fields
            if "content" in m:
                out["content"] = m.get("content")
            if "name" in m:
                out["name"] = m.get("name")
            # Tool calling fields (OpenAI-compatible)
            if "tool_calls" in m and m.get("tool_calls") is not None:
                out["tool_calls"] = m.get("tool_calls")
            if "tool_call_id" in m and m.get("tool_call_id") is not None:
                out["tool_call_id"] = m.get("tool_call_id")
            # Fireworks reasoning interleaving/preservation:
            # include reasoning_content if present so the model can continue reasoning across tool calls/turns.
            if "reasoning_content" in m and m.get("reasoning_content") is not None:
                out["reasoning_content"] = m.get("reasoning_content")
            sanitized.append(out)
        return sanitized

    def __init__(
        self, 
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        use_relay: bool = False,
        provider: str = "deepseek",
        model: Optional[str] = None,
        timeout: Optional[float] = 300.0,
        max_retries: int = 2,
    ):
        """
        Initialize API client (supports DeepSeek, OpenRouter, etc.).
        
        Args:
            api_key: API key (DeepSeek API key, OpenRouter API key, or billing token for relay mode)
            base_url: Base URL for API. Defaults based on provider
            use_relay: If True, use billing relay instead of direct API
            provider: Provider name ('deepseek', 'openrouter', etc.)
            model: Model name override (e.g., 'meta-llama/llama-4-maverick' for OpenRouter)
        """
        self.use_relay = use_relay
        self.provider = provider
        # Model variant for relay mode: Flash only. The Pro variant has been
        # removed entirely (was gated behind Pro/Max plans; every plan now
        # runs on Flash, matching what the relay actually serves).
        self.model_variant = "flash"
        self.flash_model: Optional[str] = None
        self.pro_model: Optional[str] = None
        self.allowed_model_variants: List[str] = ["flash"]
        
        # Set defaults based on provider
        if base_url is None:
            if provider == "openrouter":
                base_url = "https://openrouter.ai/api/v1"
            elif provider == "fireworks":
                # Fireworks provides an OpenAI-compatible Chat Completions endpoint at:
                # https://api.fireworks.ai/inference/v1/chat/completions
                base_url = "https://api.fireworks.ai/inference/v1"
            elif provider == "miniai":
                # Mini AI'nin kendi backend'i (yerel OpenAI-uyumlu proxy -> /api/chatrequest)
                base_url = os.environ.get("MINIAI_BASE_URL", "http://127.0.0.1:8799/v1")
            elif provider == "local":
                base_url = "http://localhost:8765"
            else:
                base_url = "https://api.deepseek.com"
        
        if api_key is None:
            raise ValueError("API key is required")
        
        # For OpenRouter, we need to set HTTP-Referer header
        headers = {}
        if provider == "openrouter":
            headers["HTTP-Referer"] = "https://github.com/mini-agent"  # Optional but recommended
            headers["X-Title"] = "Mini Agent"  # Optional
        
        self.client = OpenAI(
            api_key=api_key,
            base_url=base_url,
            default_headers=headers if headers else None,
            timeout=timeout,
            max_retries=max(0, int(max_retries or 0)),
        )
        
        # Set model name
        if model:
            self.model = model
        elif provider == "nebius":
            self.model = "deepseek-ai/DeepSeek-R1"  # Default Nebius model
        elif provider == "openrouter":
            self.model = "meta-llama/llama-4-maverick"  # Default OpenRouter model
        elif provider == "fireworks":
            # Fireworks model naming (per Fireworks docs)
            # Default to v3p2 for reasoning_content support (if enabled/available on Fireworks).
            self.model = "accounts/fireworks/models/deepseek-v3p2"
        elif provider == "miniai":
            self.model = os.environ.get("MINIAI_MODEL", "fast")
        elif provider == "local":
            self.model = "mlx-community/Qwen3.5-35B-A3B-4bit"
        else:
            # DeepSeek V4 (released 2026-04-24): 1M context, 384K max output, dual
            # thinking/non-thinking modes. `deepseek-v4-pro` is the flagship for
            # complex coding/agentic work; `deepseek-v4-flash` is the cheap variant.
            # Legacy `deepseek-chat` and `deepseek-reasoner` auto-route to v4-flash
            # until 2026-07-24 when they're retired.
            self.model = "deepseek-v4-pro"
    
    @classmethod
    def from_billing(cls, mini_client):
        """
        Create a DeepSeekClient using billing relay.
        
        Args:
            mini_client: MiniClient instance
        """
        token = mini_client.get_token()
        if not token:
            raise ValueError("Not authenticated with billing server")
        
        relay_url = mini_client.get_relay_api_url()
        relay_cfg = mini_client.get_relay_config()
        provider = relay_cfg.get('provider') or 'deepseek'
        model = relay_cfg.get('model')
        client = cls(
            api_key=token,
            base_url=relay_url,
            use_relay=True,
            provider=provider,
            model=model,
        )
        flash_model = relay_cfg.get('flash_model')
        if flash_model:
            client.flash_model = flash_model
        # Pro model variant removed — always Flash, regardless of what the
        # relay advertises (belt-and-suspenders in case an older relay
        # response still includes 'pro').
        client.allowed_model_variants = ['flash']
        client.model_variant = 'flash'
        return client
    
    def chat(
        self, 
        messages: List[Dict[str, Any]], 
        tools: Optional[List[Dict[str, Any]]] = None,
        temperature: float = 1.0,
        max_tokens: Optional[int] = None,
        stream: bool = False,
        timeout: Optional[float] = None,
        extra_body: Optional[Dict[str, Any]] = None,
        model_variant: Optional[str] = None,
    ) -> Union[ChatCompletion, Iterator[ChatCompletionChunk]]:
        """
        Send a chat completion request with optional function calling
        Supports both streaming and non-streaming modes.
        For DeepSeek reasoning-capable models (`deepseek-v4-pro`,
        `deepseek-v4-flash`, legacy `deepseek-reasoner`), thinking mode is
        enabled explicitly via extra_body.
        
        Args:
            extra_body: Optional dict merged into extra_body before
                provider-specific defaults (so callers can override thinking,
                reasoning_effort, etc.).
        """
        effective_variant = model_variant or self.model_variant
        active_model = self.model
        if effective_variant == "flash" and self.flash_model:
            active_model = self.flash_model
        kwargs: Dict[str, Any] = {
            "model": active_model,
            "messages": self._sanitize_messages(messages),
            "temperature": temperature,
            "stream": stream,
        }
        # Hint for the billing relay's variant routing (ignored by direct APIs).
        if self.use_relay and effective_variant == "flash":
            existing = dict(kwargs.get("extra_body") or {})
            existing.setdefault("mini_model", "flash")
            kwargs["extra_body"] = existing
        
        # Merge caller-provided extra_body early so setdefault logic below
        # respects caller overrides (e.g. disabling thinking for compaction).
        if extra_body:
            existing = dict(kwargs.get("extra_body") or {})
            existing.update(extra_body)
            kwargs["extra_body"] = existing
        
        if tools:
            kwargs["tools"] = tools
            # Force strict one-tool-call-per-turn behavior. The OpenAI-compatible API
            # defaults this to True, which lets the model batch several tool_calls into
            # a single assistant message. DeepSeek V4 exercises that capability much more
            # aggressively than V3, which broke our UI's one-tile-at-a-time invariant
            # (Rich Live regions can't safely overlap in the same terminal). Disable it
            # so the agent always emits exactly one tool call per turn, matching the
            # historical behavior users expect.
            kwargs["parallel_tool_calls"] = False
        if timeout is not None:
            kwargs["timeout"] = timeout
        
        # Billing relay (OpenAI-compatible) can include token usage in streaming responses.
        # Some OpenAI client versions/providers may reject stream_options; we add it with a safe fallback.
        if stream and self.use_relay:
            kwargs["stream_options"] = {"include_usage": True}
        
        # Set max_tokens (use provided value, or reasonable default)
        if max_tokens:
            kwargs["max_tokens"] = max_tokens
        elif self.provider == "fireworks":
            # Fireworks docs example uses 20480. Callers can override (and main.py often does).
            kwargs["max_tokens"] = 20480
        elif self.provider == "local":
            # Local server has max_tokens limit of 2048
            kwargs["max_tokens"] = 2048
        elif self.provider == "deepseek":
            # Sensible default cap for DeepSeek (v4 family supports up to 384K
            # output, but main.py recomputes a safer cap based on remaining
            # context window via _calculate_safe_max_tokens).
            kwargs["max_tokens"] = 16384

        # Enable thinking mode for DeepSeek direct/reasoning-capable models.
        # Skip when using the billing relay with a non-DeepSeek upstream (e.g. Fireworks).
        if (
            not self.use_relay
            and self.provider == "deepseek"
            and (
                self.model in ("deepseek-reasoner",)
                or str(self.model or "").startswith("deepseek-v4")
            )
        ):
            extra = dict(kwargs.get("extra_body") or {})
            thinking_env = os.environ.get("DEEPSEEK_THINKING", "").strip().lower()
            thinking_enabled = thinking_env not in ("0", "false", "off", "no", "disabled")
            extra.setdefault(
                "thinking",
                {"type": "enabled" if thinking_enabled else "disabled"},
            )
            reff = os.environ.get("DEEPSEEK_REASONING_EFFORT", "").strip().lower()
            if reff in ("low", "medium", "high"):
                extra.setdefault("reasoning_effort", reff)
            kwargs["extra_body"] = extra

        # Fireworks supports additional parameters (e.g. top_k) that are not part of the OpenAI schema.
        # Pass them via extra_body so the OpenAI client can forward unknown fields.
        if self.provider == "fireworks":
            kwargs.setdefault("top_p", 1)
            kwargs.setdefault("presence_penalty", 0)
            kwargs.setdefault("frequency_penalty", 0)
            extra = dict(kwargs.get("extra_body") or {})
            extra.setdefault("top_k", 40)
            # Optional Fireworks reasoning controls (see Fireworks docs).
            # These are only sent if set (or if you choose to set defaults via env vars).
            # Examples:
            #   export FIREWORKS_REASONING_EFFORT=medium
            #   export FIREWORKS_REASONING_HISTORY=preserved
            reff = os.environ.get("FIREWORKS_REASONING_EFFORT", "").strip()
            rhist = os.environ.get("FIREWORKS_REASONING_HISTORY", "").strip()
            if reff:
                extra["reasoning_effort"] = reff
            if rhist:
                extra["reasoning_history"] = rhist
            kwargs["extra_body"] = extra
        
        def _is_unsupported_param_error(exc: Exception) -> bool:
            """Detect server-side rejection of a request param (e.g. 400 with
            'unknown' / 'unsupported' in the message). Used to retry without
            optional kwargs that some non-OpenAI-strict providers don't accept."""
            msg = str(exc).lower()
            for needle in ("unknown", "unsupported", "not supported", "extra inputs are not permitted", "invalid_request_error"):
                if needle in msg:
                    return True
            return False

        try:
            return self.client.chat.completions.create(**kwargs)
        except TypeError as e:
            # Client-side: SDK doesn't know one of these kwargs.
            retried = False
            if "parallel_tool_calls" in kwargs:
                kwargs.pop("parallel_tool_calls", None)
                retried = True
            if "stream_options" in kwargs:
                kwargs.pop("stream_options", None)
                retried = True
            if retried:
                return self.client.chat.completions.create(**kwargs)
            raise
        except Exception as e:
            # Server-side: some providers (or older relay routes) 400 on params
            # they don't recognize. Retry once with the optional ones removed.
            if not _is_unsupported_param_error(e):
                raise
            retried = False
            if "parallel_tool_calls" in kwargs:
                kwargs.pop("parallel_tool_calls", None)
                retried = True
            if "stream_options" in kwargs:
                kwargs.pop("stream_options", None)
                retried = True
            if not retried:
                raise
            return self.client.chat.completions.create(**kwargs)

