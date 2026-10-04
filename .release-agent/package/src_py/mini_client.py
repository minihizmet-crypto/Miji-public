"""
Mini Billing Client
Handles authentication and API calls through the billing server.
"""

import json
import os
import webbrowser
from pathlib import Path
from typing import Optional, Dict, Any

import requests


class MiniClient:
    """Client for Mini billing server authentication and API relay."""
    
    def __init__(self):
        self.config_dir = Path.home() / '.mini'
        self.config_file = self.config_dir / 'config.json'
        self.config = self._read_config()
        
        # Check for npm package env vars
        self.env_token = os.environ.get('MINI_BILLING_TOKEN')
        self.env_api_base = os.environ.get('MINI_BILLING_API')
        
    def _read_config(self) -> Dict[str, Any]:
        """Read configuration from ~/.mini/config.json"""
        if not self.config_file.exists():
            return {}
        try:
            with open(self.config_file, 'r') as f:
                return json.load(f)
        except:
            return {}
    
    def _write_config(self, config: Dict[str, Any]):
        """Write configuration to ~/.mini/config.json"""
        self.config_dir.mkdir(parents=True, exist_ok=True)
        with open(self.config_file, 'w') as f:
            json.dump(config, f, indent=2)
    
    def get_api_base(self) -> str:
        """Get the billing API base URL."""
        # Check npm package env var first
        if self.env_api_base:
            return self.env_api_base
            
        # Check environment variable
        if api_base := os.environ.get('MINI_BILLING_API'):
            return api_base
        
        # Check config
        billing_config = self.config.get('billing', {})
        api_base = billing_config.get('apiBase', 'https://billing.minicli.com')
        
        # Migrate legacy URLs to canonical domain
        if any(legacy in api_base for legacy in ['167.172.236.171', 'billing.mini.run']):
            api_base = 'https://billing.minicli.com'
            billing_config['apiBase'] = api_base
            self.config['billing'] = billing_config
            try:
                self._write_config(self.config)
            except:
                pass
        
        return api_base
    
    def get_token(self) -> Optional[str]:
        """Get the stored authentication token."""
        # Check env var first (set by npm package)
        if self.env_token:
            return self.env_token
        return self.config.get('billing', {}).get('token')

    def get_cached_email(self) -> Optional[str]:
        """Get cached billing email if known."""
        # Optional env override for packaged flows.
        env_email = os.environ.get('MINI_BILLING_EMAIL')
        if env_email:
            return env_email
        email = self.config.get('billing', {}).get('email')
        if isinstance(email, str) and email.strip():
            return email.strip()
        return None
    
    def is_authenticated(self) -> bool:
        """Check if user is authenticated."""
        return self.get_token() is not None

    def _save_session(self, api_base: str, token: str, email: Optional[str] = None) -> None:
        """Persist billing token (and optional email) to ~/.mini/config.json."""
        self.config['billing'] = {
            'apiBase': api_base,
            'token': token,
        }
        if email:
            self.config['billing']['email'] = email
        self._write_config(self.config)
        self.config = self._read_config()

    def _billing_page_url(self, api_base: str) -> str:
        """Public billing page used for browser login."""
        base = (api_base or self.get_api_base()).rstrip('/')
        # Prefer the marketing/billing site when API is on billing.minicli.com
        if 'billing.minicli.com' in base:
            return 'https://billing.minicli.com/billing.html'
        return f'{base}/billing.html'

    def login(self, api_base: Optional[str] = None) -> bool:
        """
        Browser → one-time code → terminal login.

        Opens billing.html?login=1 so the user can sign in (email OTP or
        Google/GitHub). The page displays a short code; the CLI exchanges it
        via /billing/cli-exchange for a JWT.
        """
        if api_base is None:
            api_base = self.get_api_base()

        login_url = f'{self._billing_page_url(api_base)}?login=1'
        print('Opening browser to sign in…')
        print(f'If it does not open, visit:\n  {login_url}\n')
        try:
            webbrowser.open(login_url)
        except Exception:
            pass

        print('Sign in on the billing page (email, Google, or GitHub).')
        print('When it shows a CLI login code, paste it here.\n')

        code = input('Enter CLI code: ').strip().upper()
        if not code:
            print('No code entered.')
            return False

        try:
            response = requests.post(
                f'{api_base.rstrip("/")}/billing/cli-exchange',
                json={'code': code},
                timeout=15,
            )
            if not response.ok:
                try:
                    err = response.json().get('error') or response.text
                except Exception:
                    err = response.text or 'Exchange failed'
                print(f'Sign-in failed: {err}')
                return False

            data = response.json() if response.content else {}
            token = data.get('token')
            if not token:
                print('No token received from server.')
                return False

            self._save_session(api_base, token, data.get('email'))
            email = data.get('email')
            if email:
                print(f'✅ Signed in as {email}')
            else:
                print('✅ Signed in successfully!')
            return True
        except requests.RequestException as e:
            print(f'Error exchanging code: {e}')
            return False

    def get_account_info(self) -> Dict[str, Any]:
        """
        Resolve authenticated account info from billing server.
        Returns: {ok, email?, user_id?, apiBase?, message?}
        """
        token = self.get_token()
        if not token:
            return {'ok': False, 'message': 'Not signed in'}

        api_base = self.get_api_base()
        candidates = [api_base]
        if api_base.startswith('https://'):
            candidates.append(api_base.replace('https://', 'http://'))
        if 'http://167.172.236.171:8787' not in candidates:
            candidates.append('http://167.172.236.171:8787')
        if 'https://billing.mini.run' not in candidates:
            candidates.append('https://billing.mini.run')

        for base in candidates:
            try:
                response = requests.get(
                    f'{base}/billing/verify-token',
                    headers={'Authorization': f'Bearer {token}'},
                    timeout=10,
                )
                if not response.ok:
                    continue
                data = response.json() if response.content else {}
                email = data.get('email') or self.get_cached_email()
                # Persist email for quick local display in future sessions.
                if email:
                    billing_cfg = self.config.get('billing', {})
                    if billing_cfg.get('email') != email:
                        billing_cfg['email'] = email
                        self.config['billing'] = billing_cfg
                        try:
                            self._write_config(self.config)
                        except:
                            pass
                return {
                    'ok': True,
                    'email': email,
                    'user_id': data.get('user_id'),
                    'apiBase': base,
                }
            except requests.RequestException:
                continue

        return {
            'ok': False,
            'message': f'Unable to verify account at {api_base}.',
            'email': self.get_cached_email(),
            'apiBase': api_base,
        }
    
    def check_and_reserve(self, estimated_minutes: int = 5) -> Dict[str, Any]:
        """
        Check balance and reserve credits for a session.
        Returns dict with 'ok' and optional 'message' keys.
        """
        token = self.get_token()
        if not token:
            api_base = self.get_api_base()
            return {
                'ok': False,
                'message': f'Not signed in. Run `python agent.py login` or visit {api_base}/billing.html to sign in and load credits.'
            }
        
        api_base = self.get_api_base()
        
        # Try multiple candidates for resiliency
        candidates = [api_base]
        
        # Add http fallback if using https
        if api_base.startswith('https://'):
            candidates.append(api_base.replace('https://', 'http://'))
        
        # Legacy fallbacks
        if 'http://167.172.236.171:8787' not in candidates:
            candidates.append('http://167.172.236.171:8787')
        if 'https://billing.mini.run' not in candidates:
            candidates.append('https://billing.mini.run')
        
        # Try each candidate
        for base in candidates:
            try:
                response = requests.post(
                    f'{base}/billing/reserve',
                    json={'minutes': estimated_minutes},
                    headers={
                        'Content-Type': 'application/json',
                        'Authorization': f'Bearer {token}'
                    },
                    timeout=10
                )
                
                if response.ok:
                    return {'ok': True, 'apiBase': base}
                
                message = response.text or 'Request failed'
                return {'ok': False, 'message': message, 'apiBase': base}
                
            except requests.RequestException:
                continue
        
        # All attempts failed
        return {
            'ok': False,
            'message': f'Unable to reach billing at {api_base}.',
            'apiBase': api_base
        }
    
    def report_usage(self, event: Dict[str, Any]):
        """Report usage event to billing server."""
        token = self.get_token()
        if not token:
            return
        
        api_base = self.get_api_base()
        
        try:
            requests.post(
                f'{api_base}/billing/usage-event',
                json=event,
                headers={
                    'Content-Type': 'application/json',
                    'Authorization': f'Bearer {token}'
                },
                timeout=5
            )
        except:
            pass  # Best effort

    def get_plan_state(self) -> Dict[str, Any]:
        """
        Fetch account plan / balance state from the billing server (same payload
        the billing web UI uses). Used by the CLI wrap card to show tier.

        Returns {} when unauthenticated or on failure. Shape is server-defined but
        commonly includes balance_cents, access_enabled, subscription fields,
        etc.
        """
        token = self.get_token()
        if not token:
            return {}
        api_base = self.get_api_base()
        candidates = [api_base]
        if api_base.startswith("https://"):
            candidates.append(api_base.replace("https://", "http://"))
        if "http://167.172.236.171:8787" not in candidates:
            candidates.append("http://167.172.236.171:8787")
        if "https://billing.mini.run" not in candidates:
            candidates.append("https://billing.mini.run")

        for base in candidates:
            try:
                response = requests.get(
                    f'{base.rstrip("/")}/billing/plan',
                    headers={"Authorization": f"Bearer {token}"},
                    timeout=10,
                )
                if not response.ok:
                    continue
                data = response.json() if response.content else {}
                if isinstance(data, dict):
                    data["_apiBase"] = base
                    return data
            except requests.RequestException:
                continue
        return {}

    def get_relay_api_url(self) -> str:
        """Get the relay API URL for LLM calls."""
        api_base = self.get_api_base()
        return f'{api_base.rstrip("/")}/v1'

    def get_relay_config(self) -> Dict[str, Any]:
        """
        Fetch relay provider/model from the billing server.
        The CLI always calls through the billing relay; this tells us which
        upstream provider the server will use so we can avoid sending incompatible
        request fields (e.g. DeepSeek thinking params to Fireworks).
        """
        token = self.get_token()
        if not token:
            return {}
        api_base = self.get_api_base()
        try:
            response = requests.get(
                f'{api_base.rstrip("/")}/billing/model-credentials',
                headers={'Authorization': f'Bearer {token}'},
                timeout=10,
            )
            if not response.ok:
                return {}
            data = response.json() if response.content else {}
            if not isinstance(data, dict):
                return {}
            out: Dict[str, Any] = {}
            provider = str(data.get('provider') or '').strip().lower()
            if provider:
                out['provider'] = provider
            model = str(data.get('model') or '').strip()
            if model:
                out['model'] = model
            flash_model = str(data.get('flash_model') or '').strip()
            if flash_model:
                out['flash_model'] = flash_model
            pro_model = str(data.get('pro_model') or '').strip()
            if pro_model:
                out['pro_model'] = pro_model
            allowed = data.get('allowed_model_variants')
            if isinstance(allowed, list):
                out['allowed_model_variants'] = [str(x).strip().lower() for x in allowed if str(x).strip()]
            default_variant = str(data.get('default_model_variant') or '').strip().lower()
            if default_variant in ('flash', 'pro'):
                out['default_model_variant'] = default_variant
            if 'pro_model_allowed' in data:
                out['pro_model_allowed'] = bool(data.get('pro_model_allowed'))
            return out
        except requests.RequestException:
            return {}
    
    # -----------------------
    # Agent messaging (threads + inbox)
    # -----------------------
    def _agent_request(self, method: str, path: str, *, params: Optional[Dict[str, Any]] = None, body: Optional[Dict[str, Any]] = None, timeout: int = 10) -> Dict[str, Any]:
        token = self.get_token()
        if not token:
            return {'ok': False, 'error': 'Not signed in'}
        api_base = self.get_api_base().rstrip('/')
        try:
            response = requests.request(
                method,
                f'{api_base}{path}',
                params=params,
                json=body,
                headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'},
                timeout=timeout,
            )
            if not response.ok:
                return {'ok': False, 'error': f'HTTP {response.status_code}: {response.text[:200]}'}
            data = response.json() if response.content else {}
            if isinstance(data, dict):
                data['ok'] = True
                return data
            return {'ok': True, 'data': data}
        except requests.RequestException as e:
            return {'ok': False, 'error': str(e)}

    def agent_heartbeat(self, channel_id: str, *, kind: str = 'cli', label: str = '', status: str = '', wake_at: int = 0, model_variant: str = '') -> Dict[str, Any]:
        # Empty status/model_variant = keepalive (server preserves existing values).
        return self._agent_request('POST', '/agent/heartbeat', body={
            'channel_id': channel_id, 'kind': kind, 'label': label,
            'status': status, 'wake_at': wake_at, 'model_variant': model_variant,
        })

    def list_agent_threads(self) -> Dict[str, Any]:
        return self._agent_request('GET', '/agent/threads')

    def create_agent_thread(self, title: str, content: str = '', alert: bool = False, channel_id: str = '') -> Dict[str, Any]:
        body: Dict[str, Any] = {'title': title, 'content': content, 'alert': bool(alert)}
        if channel_id:
            body['channel_id'] = channel_id
        return self._agent_request('POST', '/agent/threads', body=body)

    def update_agent_thread(self, thread_id: int, *, title: str = '', status: str = '') -> Dict[str, Any]:
        body: Dict[str, Any] = {}
        if title:
            body['title'] = title
        if status:
            body['status'] = status
        return self._agent_request('PATCH', f'/agent/threads/{thread_id}', body=body)

    def get_agent_messages(self, *, thread_id: int = 0, after_id: int = 0, unconsumed: bool = False, consume: bool = False) -> Dict[str, Any]:
        params: Dict[str, Any] = {}
        if thread_id:
            params['thread_id'] = thread_id
        if after_id:
            params['after_id'] = after_id
        if unconsumed:
            params['unconsumed'] = '1'
        if consume:
            params['consume'] = '1'
        return self._agent_request('GET', '/agent/messages', params=params)

    def post_agent_message(self, thread_id: int, content: str, role: str = 'agent', alert: bool = False, consumed: bool = False) -> Dict[str, Any]:
        body = {'thread_id': thread_id, 'role': role, 'content': content, 'alert': bool(alert)}
        if consumed:
            body['consumed'] = True
        return self._agent_request('POST', '/agent/messages', body=body)

    def post_agent_activity(self, channel_id: str, kind: str, text: str) -> Dict[str, Any]:
        return self._agent_request('POST', '/agent/activity', body={'channel_id': channel_id, 'kind': kind, 'text': text})

    def list_sessions(self) -> Dict[str, Any]:
        return self._agent_request('GET', '/sessions')

    def create_session(self, title: str = '', compute: str = '') -> Dict[str, Any]:
        return self._agent_request('POST', '/sessions', body={'title': title, 'compute': compute})

    def get_session(self, session_id: int) -> Dict[str, Any]:
        return self._agent_request('GET', f'/sessions/{session_id}')

    def patch_session(self, session_id: int, *, title: Optional[str] = None, status: Optional[str] = None, compute: Optional[str] = None) -> Dict[str, Any]:
        body: Dict[str, Any] = {}
        if title is not None: body['title'] = title
        if status is not None: body['status'] = status
        if compute is not None: body['compute'] = compute
        return self._agent_request('PATCH', f'/sessions/{session_id}', body=body)

    def create_relay_headers(self) -> Dict[str, str]:
        """Create headers for relay API calls."""
        token = self.get_token()
        if not token:
            raise ValueError('Not authenticated. Please run login first.')
        
        return {
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json'
        }


def get_mini_client() -> MiniClient:
    """Get or create the global billing client instance."""
    return MiniClient()

