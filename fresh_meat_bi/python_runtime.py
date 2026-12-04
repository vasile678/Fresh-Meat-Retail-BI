#!/usr/bin/env python3
"""Run BI scripts with interpreter-compatible dependencies in writable app storage."""
import fcntl
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parent.parent
RUNTIME = ROOT / '.runtime' / (sys.implementation.cache_tag or 'python')
PACKAGES = RUNTIME / 'packages'
INSTALLER = RUNTIME / 'installer'
REQUIREMENTS = ROOT / 'fresh_meat_bi' / 'requirements.txt'


def pillow_available(env):
    result = subprocess.run([sys.executable, '-c', 'from PIL import Image, ImageDraw, ImageFont'],
                            env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                            timeout=15)
    return result.returncode == 0


def package_env():
    env = os.environ.copy()
    previous = env.get('PYTHONPATH', '')
    env['PYTHONPATH'] = str(PACKAGES) + (os.pathsep + previous if previous else '')
    return env


def ensure_runtime():
    env = package_env()
    if pillow_available(env):
        return env
    RUNTIME.mkdir(parents=True, exist_ok=True)
    # Concurrent requests share one installer and only see its completed installation.
    with (RUNTIME / 'install.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if pillow_available(env):
            return env
        print('[BI RUNTIME] Installing required Python image dependencies in app storage...', flush=True)
        installer_env = env.copy()
        installer_env['PYTHONPATH'] = str(INSTALLER) + os.pathsep + env['PYTHONPATH']
        installer_env['PIP_CONFIG_FILE'] = os.devnull
        installer_env['PIP_DISABLE_PIP_VERSION_CHECK'] = '1'
        installer_env.pop('PIP_EXTRA_INDEX_URL', None)
        installer_env['PIP_INDEX_URL'] = 'https://pypi.org/simple'
        probe = subprocess.run([sys.executable, '-m', 'pip', '--version'], env=installer_env,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=15)
        if probe.returncode:
            # Supported PyPA bootstrap; install pip locally, without changing system Python.
            with tempfile.TemporaryDirectory(prefix='pip-bootstrap-', dir=RUNTIME) as tmp:
                bootstrap = Path(tmp) / 'get-pip.py'
                with urllib.request.urlopen('https://bootstrap.pypa.io/get-pip.py', timeout=30) as response:
                    bootstrap.write_bytes(response.read())
                subprocess.run([sys.executable, str(bootstrap), '--target', str(INSTALLER),
                                '--no-warn-script-location', '--disable-pip-version-check'],
                               env=installer_env, check=True, timeout=120)
        PACKAGES.mkdir(parents=True, exist_ok=True)
        subprocess.run([sys.executable, '-m', 'pip', 'install', '--upgrade',
                        '--target', str(PACKAGES), '--only-binary=:all:',
                        '--no-warn-script-location', '-r', str(REQUIREMENTS)],
                       env=installer_env, check=True, timeout=120)
        if not pillow_available(env):
            raise RuntimeError('Pillow installation did not produce an importable image runtime')
        print('[BI RUNTIME] Python image runtime ready.', flush=True)
        return env


def main():
    env = ensure_runtime()
    if sys.argv[1:] == ['--check']:
        subprocess.run([sys.executable, '-c',
                        'from PIL import Image; print("Pillow runtime ready:", Image.__version__)'],
                       env=env, check=True)
        return
    if len(sys.argv) < 2:
        raise SystemExit('Usage: python_runtime.py SCRIPT [ARGS...] | --check')
    os.execve(sys.executable, [sys.executable, *sys.argv[1:]], env)


if __name__ == '__main__':
    main()
