"""
Todo state management and persistence
"""

import json
import time
from typing import List, Dict, Any, Optional
from pathlib import Path


class TodoManager:
    """Manages todo list state with persistence"""
    
    def __init__(self, state_file: str = ".agent_todos.json"):
        self.state_file = state_file
        self.todos: Dict[str, Dict[str, Any]] = {}
        self.load_state()
    
    def load_state(self):
        """Load todos from state file"""
        try:
            p = Path(self.state_file)
            if not p.exists():
                # Important: switching sessions should not retain previous session's todos
                self.todos = {}
                return
            with open(self.state_file, 'r') as f:
                self.todos = json.load(f)
        except Exception:
            self.todos = {}

    def save_state(self):
        """Save todos to state file"""
        try:
            with open(self.state_file, 'w') as f:
                json.dump(self.todos, f, indent=2)
        except Exception:
            pass

    def set_state_file(self, state_file: str):
        """Switch persistence file (used to scope todos per session) and reload."""
        try:
            self.state_file = state_file
            # Ensure parent dir exists if this is a nested path
            p = Path(self.state_file)
            if p.parent and str(p.parent) not in (".", ""):
                p.parent.mkdir(parents=True, exist_ok=True)
        except Exception:
            pass
        # Clear current state before loading the new file to avoid cross-session bleed.
        self.todos = {}
        self.load_state()

    def set_todos_from_list(self, todos_list: List[Dict[str, Any]], persist: bool = True):
        """Replace current todos from a list of todo dicts (e.g. loaded from session file)."""
        try:
            next_map: Dict[str, Dict[str, Any]] = {}
            for t in (todos_list or []):
                if not isinstance(t, dict):
                    continue
                tid = t.get("id")
                if not tid:
                    continue
                next_map[str(tid)] = dict(t)
            self.todos = next_map
            if persist:
                self.save_state()
        except Exception:
            pass
    
    def add_todo(self, todo_id: str, content: str, status: str = "pending", estimated_time_minutes: Optional[int] = None):
        """Add a new todo with optional time estimation"""
        self.todos[todo_id] = {
            "id": todo_id,
            "content": content,
            "status": status,
            "estimated_time_minutes": estimated_time_minutes,
            "started_at": None,
            "completed_at": None,
            "actual_time_minutes": None
        }
        self.save_state()
    
    def _get_child_todos(self, parent_id: str) -> List[str]:
        """Get all child todo IDs for a parent todo (hierarchical numbering)"""
        children = []
        parent_prefix = parent_id + "."
        for todo_id in self.todos.keys():
            if todo_id.startswith(parent_prefix):
                # Check if it's a direct child (no intermediate dots after parent prefix)
                # e.g., "1." matches "1.1" but not "1.1.1" (unless we want all descendants)
                # For now, get all descendants - we'll check direct children separately if needed
                children.append(todo_id)
        return children
    
    def _get_parent_todos(self, todo_id: str) -> List[str]:
        """Get all parent todo IDs for a child todo (hierarchical numbering)
        For example, "3.3.2" returns ["3", "3.3"]
        """
        parents = []
        parts = todo_id.split(".")
        # Build parent IDs by combining parts
        # "3.3.2" -> ["3", "3.3"]
        for i in range(1, len(parts)):
            parent_id = ".".join(parts[:i])
            if parent_id in self.todos:
                parents.append(parent_id)
        return parents
    
    def _has_incomplete_children(self, parent_id: str) -> bool:
        """Check if a parent todo has any incomplete children"""
        children = self._get_child_todos(parent_id)
        if not children:
            return False  # No children, so no incomplete children
        
        for child_id in children:
            child = self.todos.get(child_id)
            if child:
                child_status = child.get("status", "pending")
                # If child is not completed or cancelled, parent cannot be completed
                if child_status not in ("completed", "cancelled"):
                    return True
                # Recursively check if child has incomplete descendants
                if self._has_incomplete_children(child_id):
                    return True
        
        return False  # All children (and their descendants) are complete
    
    def update_todo(self, todo_id: str, content: Optional[str] = None, status: Optional[str] = None, estimated_time_minutes: Optional[int] = None):
        """Update an existing todo with hierarchical validation and time tracking"""
        if todo_id in self.todos:
            current_time = time.time()
            current_status = self.todos[todo_id].get("status", "pending")
            
            # If trying to mark as completed, check if all children are complete
            if status == "completed":
                if self._has_incomplete_children(todo_id):
                    # Don't allow marking parent as complete if children are incomplete
                    return
            
            # Track time when status changes
            if status is not None and status != current_status:
                # Starting work on a todo
                if status == "in_progress" and current_status != "in_progress":
                    if self.todos[todo_id].get("started_at") is None:
                        self.todos[todo_id]["started_at"] = current_time
                    
                    # Automatically mark all parent todos as in_progress
                    parent_todos = self._get_parent_todos(todo_id)
                    for parent_id in parent_todos:
                        parent = self.todos.get(parent_id)
                        if parent and parent.get("status") != "in_progress":
                            # Only update if not already in_progress to avoid resetting started_at
                            if parent.get("started_at") is None:
                                parent["started_at"] = current_time
                            parent["status"] = "in_progress"
                
                # Completing a todo
                if status == "completed" and current_status != "completed":
                    # Set completed_at timestamp
                    self.todos[todo_id]["completed_at"] = current_time
                    
                    # Calculate actual time spent
                    started_at = self.todos[todo_id].get("started_at")
                    if started_at:
                        actual_seconds = current_time - started_at
                        actual_minutes = round(actual_seconds / 60, 1)
                        self.todos[todo_id]["actual_time_minutes"] = actual_minutes
                    else:
                        # If started_at wasn't tracked, estimate from creation or mark as unknown
                        self.todos[todo_id]["actual_time_minutes"] = None
            
            # Update fields
            if content is not None:
                self.todos[todo_id]["content"] = content
            if status is not None:
                self.todos[todo_id]["status"] = status
            if estimated_time_minutes is not None:
                self.todos[todo_id]["estimated_time_minutes"] = estimated_time_minutes
            
            self.save_state()
    
    def get_todo(self, todo_id: str) -> Optional[Dict[str, Any]]:
        """Get a specific todo"""
        return self.todos.get(todo_id)
    
    def get_all_todos(self) -> List[Dict[str, Any]]:
        """Get all todos as a list"""
        return list(self.todos.values())
    
    def clear_todos(self):
        """Clear all todos"""
        self.todos = {}
        self.save_state()
    
    def get_stats(self) -> Dict[str, Any]:
        """Get todo statistics including time tracking"""
        stats = {
            "total": len(self.todos),
            "pending": 0,
            "in_progress": 0,
            "completed": 0,
            "cancelled": 0,
            "time_stats": {
                "total_estimated_minutes": 0,
                "total_actual_minutes": 0,
                "completed_with_time": 0,
                "in_progress_time_minutes": 0
            }
        }
        
        current_time = time.time()
        
        for todo in self.todos.values():
            status = todo.get("status", "pending")
            if status in stats:
                stats[status] += 1
            
            # Time tracking stats
            estimated = todo.get("estimated_time_minutes")
            if estimated:
                stats["time_stats"]["total_estimated_minutes"] += estimated
            
            actual = todo.get("actual_time_minutes")
            if actual:
                stats["time_stats"]["total_actual_minutes"] += actual
                stats["time_stats"]["completed_with_time"] += 1
            
            # Track time for in-progress todos
            if status == "in_progress":
                started_at = todo.get("started_at")
                if started_at:
                    elapsed_minutes = (current_time - started_at) / 60
                    stats["time_stats"]["in_progress_time_minutes"] += elapsed_minutes
        
        return stats
    
    def get_time_summary(self) -> Dict[str, Any]:
        """Get a summary of time estimates vs actuals for completed todos"""
        summary = {
            "completed_todos": [],
            "in_progress_todos": [],
            "total_estimated_minutes": 0,
            "total_actual_minutes": 0,
            "accuracy_notes": []
        }
        
        current_time = time.time()
        
        for todo in self.todos.values():
            status = todo.get("status", "pending")
            estimated = todo.get("estimated_time_minutes")
            actual = todo.get("actual_time_minutes")
            
            if estimated:
                summary["total_estimated_minutes"] += estimated
            
            if status == "completed" and actual is not None:
                summary["total_actual_minutes"] += actual
                summary["completed_todos"].append({
                    "id": todo.get("id"),
                    "content": todo.get("content", "")[:50],  # Truncate for readability
                    "estimated_minutes": estimated,
                    "actual_minutes": actual,
                    "variance": round(actual - (estimated or 0), 1) if estimated else None,
                    "variance_percent": round(((actual - (estimated or 0)) / (estimated or 1)) * 100, 1) if estimated else None
                })
            elif status == "in_progress":
                started_at = todo.get("started_at")
                elapsed_minutes = None
                if started_at:
                    elapsed_minutes = round((current_time - started_at) / 60, 1)
                
                summary["in_progress_todos"].append({
                    "id": todo.get("id"),
                    "content": todo.get("content", "")[:50],
                    "estimated_minutes": estimated,
                    "elapsed_minutes": elapsed_minutes,
                    "remaining_estimate": round((estimated or 0) - (elapsed_minutes or 0), 1) if estimated and elapsed_minutes else None
                })
        
        # Add accuracy insights
        if summary["completed_todos"]:
            variances = [t["variance_percent"] for t in summary["completed_todos"] if t["variance_percent"] is not None]
            if variances:
                avg_variance = sum(variances) / len(variances)
                summary["accuracy_notes"].append(f"Average estimation variance: {round(avg_variance, 1)}%")
        
        return summary

