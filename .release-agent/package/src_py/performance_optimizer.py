# Auto-injected by Mini CLI to provide a robust no-op optimizer

class _NoopTokenCounter:
    def count_conversation_tokens(self, conversation):
        try:
            return sum(len(str(m.get('content','') or '')) for m in conversation)
        except Exception:
            return 0

class _NoopDatabase:
    def upsert_session(self, *args, **kwargs):
        pass
    def update_last_accessed(self, *args, **kwargs):
        pass
    def list_sessions(self):
        return []

class _NoopOptimizer:
    def __init__(self):
        self.database = _NoopDatabase()
        self.token_counter = _NoopTokenCounter()
    def optimize_conversation_context(self, conversation):
        return conversation
    def record_function_call(self, latency_seconds: float):
        pass
    def load_conversation(self, session_id):
        return []
    def save_conversation(self, session_id, conversation):
        pass
    def record_token_count(self, count):
        pass
    def check_memory_usage(self):
        pass
    def record_api_call(self, latency_seconds: float):
        pass
    def get_performance_stats(self):
        return {}
    def print_performance_summary(self):
        pass
    def clear_all_caches(self):
        pass

def create_performance_optimizer(config_path: str = None):
    return _NoopOptimizer()
