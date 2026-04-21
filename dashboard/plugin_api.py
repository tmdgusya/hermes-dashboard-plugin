"""Hermes Dashboard plugin — backend API routes.

Mounted at /api/plugins/hermes-dashboard/ by the dashboard plugin system.

Adds endpoints for:
  - profiles listing + active highlight (GET /profiles)
  - memory read / write / delete (GET|PUT|DELETE /memories)
"""

from __future__ import annotations

import json
import os
import shutil
import sys
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter()


def _hermes_home() -> Path:
    try:
        from hermes_constants import get_hermes_home  # type: ignore
        return get_hermes_home()
    except Exception:
        return Path(os.path.expanduser("~/.hermes"))


def _default_hermes_home() -> Path:
    return Path(os.path.expanduser("~/.hermes"))


def _profiles_root() -> Path:
    return _default_hermes_home() / "profiles"


def _active_profile_name() -> str:
    """Best-effort: return the currently active profile name.

    Strategy:
      1. If `hermes_cli.profiles.get_active_profile_name` is importable, use it.
         (That infers from $HERMES_HOME.)
      2. Else, read `~/.hermes/active_profile` sticky file if present.
      3. Else, fall back to "default".
    """
    try:
        from hermes_cli.profiles import get_active_profile_name  # type: ignore
        return get_active_profile_name() or "default"
    except Exception:
        sticky = _default_hermes_home() / "active_profile"
        if sticky.exists():
            name = sticky.read_text(encoding="utf-8").strip()
            return name or "default"
        return "default"


def _count_json_list(path: Path) -> int:
    """Return len(json_list) for a JSON file that contains a list; 0 otherwise."""
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return 0
    if isinstance(data, list):
        return len(data)
    if isinstance(data, dict):
        return len(data)
    return 0


def _describe_profile(profile_dir: Path, name: str, is_default: bool) -> dict:
    auth_exists = (profile_dir / "auth.json").exists()
    # channel_directory.json may be a dict keyed by platform.
    channel_count = _count_json_list(profile_dir / "channel_directory.json")
    discord_count = _count_json_list(profile_dir / "discord_threads.json")
    skills_dir = profile_dir / "skills"
    skill_count = 0
    if skills_dir.is_dir():
        for md in skills_dir.rglob("SKILL.md"):
            s = str(md)
            if "/.hub/" in s or "/.git/" in s:
                continue
            skill_count += 1
    sessions_dir = profile_dir / "sessions"
    session_count = 0
    if sessions_dir.is_dir():
        try:
            session_count = sum(1 for p in sessions_dir.iterdir() if p.suffix == ".jsonl")
        except Exception:
            session_count = 0
    return {
        "name": name,
        "path": str(profile_dir),
        "is_default": is_default,
        "auth": auth_exists,
        "channel_count": channel_count,
        "discord_thread_count": discord_count,
        "skill_count": skill_count,
        "session_count": session_count,
    }


@router.get("/profiles")
async def list_profiles():
    """List all Hermes profiles with metadata + active flag."""
    active = _active_profile_name()
    results = []

    default_home = _default_hermes_home()
    if default_home.is_dir():
        info = _describe_profile(default_home, "default", True)
        info["active"] = (active == "default")
        results.append(info)

    root = _profiles_root()
    if root.is_dir():
        try:
            entries = sorted(p for p in root.iterdir() if p.is_dir())
        except Exception:
            entries = []
        for entry in entries:
            name = entry.name
            if name.startswith("."):
                continue
            info = _describe_profile(entry, name, False)
            info["active"] = (active == name)
            results.append(info)

    return {"active": active, "profiles": results}


# ---------------------------------------------------------------------------
# Memory (MEMORY.md + USER.md under ~/.hermes/memories/)
# ---------------------------------------------------------------------------

_ALLOWED_MEMORY_FILES = {"memory": "MEMORY.md", "user": "USER.md"}


def _memory_dir() -> Path:
    return _hermes_home() / "memories"


def _memory_path(name: str) -> Path:
    if name not in _ALLOWED_MEMORY_FILES:
        raise HTTPException(status_code=404, detail=f"Unknown memory file: {name}")
    return _memory_dir() / _ALLOWED_MEMORY_FILES[name]


def _lock_path(p: Path) -> Path:
    return p.with_suffix(p.suffix + ".lock")


def _read_memory_file(p: Path) -> tuple[str, bool]:
    """Return (content, locked)."""
    locked = _lock_path(p).exists()
    if not p.exists():
        return "", locked
    try:
        return p.read_text(encoding="utf-8"), locked
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Read failed: {exc}")


@router.get("/memory")
async def get_memory():
    """Return current contents of MEMORY.md and USER.md plus lock status."""
    mdir = _memory_dir()
    mdir.mkdir(parents=True, exist_ok=True)
    mem_path = _memory_path("memory")
    usr_path = _memory_path("user")
    mem, mem_locked = _read_memory_file(mem_path)
    usr, usr_locked = _read_memory_file(usr_path)
    return {
        "memory": mem,
        "user": usr,
        "memory_locked": mem_locked,
        "user_locked": usr_locked,
        "memory_path": str(mem_path),
        "user_path": str(usr_path),
    }


class MemoryWrite(BaseModel):
    content: str


@router.put("/memory/{name}")
async def write_memory(name: str, body: MemoryWrite):
    """Overwrite a memory file after creating `.bak`. Returns 409 if locked."""
    p = _memory_path(name)
    if _lock_path(p).exists():
        raise HTTPException(
            status_code=409,
            detail=(
                f"{p.name} is locked by a Hermes process. "
                "Try again in a moment; your edits are preserved in the editor."
            ),
        )
    p.parent.mkdir(parents=True, exist_ok=True)
    if p.exists():
        bak = p.with_suffix(p.suffix + ".bak")
        try:
            shutil.copy2(p, bak)
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Backup failed: {exc}")
    tmp = p.with_suffix(p.suffix + ".tmp")
    try:
        tmp.write_text(body.content, encoding="utf-8")
        tmp.replace(p)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Write failed: {exc}")
    return {"ok": True, "bytes": len(body.content.encode("utf-8")), "backup": True}


@router.delete("/memory/{name}")
async def delete_memory(name: str):
    """Delete a memory file after creating `.bak`. Returns 409 if locked."""
    p = _memory_path(name)
    if _lock_path(p).exists():
        raise HTTPException(status_code=409, detail=f"{p.name} is locked.")
    if not p.exists():
        return {"ok": True, "deleted": False}
    bak = p.with_suffix(p.suffix + ".bak")
    try:
        shutil.copy2(p, bak)
        p.unlink()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Delete failed: {exc}")
    return {"ok": True, "deleted": True, "backup": True}


# ---------------------------------------------------------------------------
# Skill detail — read SKILL.md and directory listing for a named skill.
# ---------------------------------------------------------------------------

@router.get("/skill/{name:path}")
async def get_skill_detail(name: str):
    """Return SKILL.md body + file list for a skill by (relative) name.

    Searches the active Hermes home's skills/ directory plus external skill dirs
    from config (`skills.external_dirs`).
    """
    candidates: list[Path] = []
    home = _hermes_home()
    candidates.append(home / "skills")
    # Walk config for external skills.
    try:
        import yaml  # type: ignore
        cfg_path = home / "config.yaml"
        if cfg_path.exists():
            data = yaml.safe_load(cfg_path.read_text(encoding="utf-8")) or {}
            ext = ((data.get("skills") or {}).get("external_dirs") or [])
            for d in ext:
                candidates.append(Path(os.path.expanduser(str(d))))
    except Exception:
        pass

    # Normalize requested name — allow "category/name" or just "name".
    safe_name = name.strip().strip("/")
    if ".." in safe_name.split("/"):
        raise HTTPException(status_code=400, detail="Invalid skill name")

    found: Optional[Path] = None
    for root in candidates:
        if not root.is_dir():
            continue
        # Exact path match first.
        direct = root / safe_name
        if direct.is_dir() and (direct / "SKILL.md").exists():
            found = direct
            break
        # Fallback: search for any matching leaf dir with SKILL.md.
        for md in root.rglob("SKILL.md"):
            if md.parent.name == safe_name or str(md.parent.relative_to(root)) == safe_name:
                found = md.parent
                break
        if found:
            break

    if not found:
        raise HTTPException(status_code=404, detail=f"Skill not found: {safe_name}")

    skill_md = found / "SKILL.md"
    try:
        body = skill_md.read_text(encoding="utf-8") if skill_md.exists() else ""
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Read failed: {exc}")

    files: list[dict] = []
    try:
        for item in sorted(found.iterdir()):
            if item.name.startswith(".") or item.name == "__pycache__":
                continue
            files.append({
                "name": item.name,
                "is_dir": item.is_dir(),
                "size": item.stat().st_size if item.is_file() else None,
            })
    except Exception:
        pass

    return {
        "name": safe_name,
        "path": str(found),
        "body": body,
        "files": files,
    }


# ---------------------------------------------------------------------------
# Cron run history — list + read .md files under ~/.hermes/cron/output/<id>/
# (Hermes host exposes /api/cron/jobs but not the output filesystem.)
# ---------------------------------------------------------------------------

import re

_CRON_JOB_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
_CRON_RUN_NAME_RE = re.compile(r"^[A-Za-z0-9._-]{1,128}\.md$")
_CRON_RUNS_CAP = 50


def _cron_output_root() -> Path:
    return _default_hermes_home() / "cron" / "output"


def _cron_job_dir(job_id: str) -> Path:
    if not _CRON_JOB_ID_RE.match(job_id):
        raise HTTPException(status_code=400, detail="Invalid cron job id")
    root = _cron_output_root().resolve()
    candidate = (root / job_id).resolve()
    # Defense-in-depth: ensure resolved path is strictly inside root.
    try:
        candidate.relative_to(root)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid cron job id")
    return candidate


@router.get("/cron/{job_id}/runs")
async def list_cron_runs(job_id: str):
    """List .md run output files for a cron job, newest first, capped at 50."""
    job_dir = _cron_job_dir(job_id)
    if not job_dir.is_dir():
        return {"runs": []}
    entries: list[dict] = []
    try:
        for p in job_dir.iterdir():
            if not p.is_file() or p.suffix != ".md":
                continue
            try:
                st = p.stat()
            except OSError:
                continue
            entries.append({
                "filename": p.name,
                "mtime": st.st_mtime,
                "size": st.st_size,
            })
    except OSError as exc:
        raise HTTPException(status_code=500, detail=f"Listing failed: {exc}")
    entries.sort(key=lambda e: e["mtime"], reverse=True)
    return {"runs": entries[:_CRON_RUNS_CAP]}


@router.get("/cron/{job_id}/runs/{filename}")
async def read_cron_run(job_id: str, filename: str):
    """Return the markdown body + metadata for one run output file."""
    if not _CRON_RUN_NAME_RE.match(filename):
        raise HTTPException(status_code=400, detail="Invalid run filename")
    job_dir = _cron_job_dir(job_id)
    path = (job_dir / filename).resolve()
    try:
        path.relative_to(job_dir)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid run filename")
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Run not found")
    try:
        st = path.stat()
        content = path.read_text(encoding="utf-8")
    except OSError as exc:
        raise HTTPException(status_code=500, detail=f"Read failed: {exc}")
    return {
        "filename": path.name,
        "mtime": st.st_mtime,
        "size": st.st_size,
        "content": content,
    }


@router.get("/ping")
async def ping():
    """Sanity endpoint — confirms the router is mounted."""
    return {"ok": True, "plugin": "hermes-dashboard", "home": str(_hermes_home())}
