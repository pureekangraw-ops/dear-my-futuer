#!/usr/bin/env python3
"""Per-user installation. Uses system libraries; installs no dependencies or services."""
import os
import shlex
import shutil
import subprocess
from pathlib import Path

SOURCE = Path(__file__).resolve().parent
HOME_DIR = Path.home()
SHARE = Path(os.environ.get('XDG_DATA_HOME', HOME_DIR / '.local/share'))
TARGET = SHARE / 'dear-my-future-app'


def install():
    TARGET.mkdir(parents=True, exist_ok=True)
    for name in ('app.py', 'store.py', 'crystal_store.py', 'cantry_link.py', 'agent.py', 'agent_api.py', 'agent-protocol.json',
                 'codex_link.py','go_commands.py','go_cli.py','future_api.py','future_bridge.py','journal.py','project_board.py'):
        shutil.copy2(SOURCE / name, TARGET / name)
    for directory in ('ui', 'assets'):
        shutil.copytree(SOURCE / directory, TARGET / directory, dirs_exist_ok=True)
    launcher_dir = HOME_DIR / '.local/bin'
    launcher_dir.mkdir(parents=True, exist_ok=True)
    launcher = launcher_dir / 'dear-my-future'
    launcher.write_text('#!/bin/sh\nexec /usr/bin/python3 ' + shlex.quote(str(TARGET / 'app.py')) + ' "$@"\n')
    launcher.chmod(0o755)
    agent_launcher = launcher_dir / 'dear-my-future-agent'
    agent_launcher.write_text('#!/bin/sh\nexec /usr/bin/python3 ' + shlex.quote(str(TARGET / 'agent.py')) + ' "$@"\n')
    agent_launcher.chmod(0o755)
    go_launcher=launcher_dir/'dear-my-future-go'
    go_launcher.write_text('#!/bin/sh\nexec /usr/bin/python3 '+shlex.quote(str(TARGET/'go_cli.py'))+' "$@"\n')
    go_launcher.chmod(0o755)
    # Desktop Entry strings have their own escaping, independently of shell syntax.
    escaped = str(TARGET / 'app.py').replace('\\', '\\\\').replace('"', '\\"').replace('`', '\\`').replace('$', '\\$')
    entry = f'''[Desktop Entry]
Type=Application
Version=1.0
Name=Dear My Future
Comment=Build today. Live tomorrow. A personal Sun & Moon project sanctuary.
Comment[th]=พื้นที่วางแผนโปรเจกต์และเก็บความคืบหน้าของคุณ
Exec=/usr/bin/python3 "{escaped}"
Icon={TARGET / 'assets/icon.svg'}
Terminal=false
Categories=Office;ProjectManagement;
StartupNotify=true
StartupWMClass=Dear My Future
Keywords=project;roadmap;sun;moon;future;
'''
    applications = SHARE / 'applications'
    applications.mkdir(parents=True, exist_ok=True)
    desktop_file = applications / 'com.yggmetro.DearMyFuture.desktop'
    desktop_file.write_text(entry)
    desktop = HOME_DIR / 'Desktop'
    if shutil.which('xdg-user-dir'):
        found = subprocess.run(['xdg-user-dir', 'DESKTOP'], capture_output=True, text=True, check=False).stdout.strip()
        if found:
            desktop = Path(found)
    if desktop.is_dir() and desktop != HOME_DIR:
        shortcut = desktop / 'Dear My Future.desktop'
        shortcut.write_text(entry)
        shortcut.chmod(0o755)
        if shutil.which('gio'):
            subprocess.run(['gio','set',str(shortcut),'metadata::trusted','true'], capture_output=True, check=False)
    if shutil.which('update-desktop-database'):
        subprocess.run(['update-desktop-database',str(applications)], capture_output=True, check=False)
    print('Installed:', launcher)
    print('GO local entry:', agent_launcher)
    print('GO command results:', go_launcher)
    print('Application menu:', desktop_file)
    print('App files:', TARGET)
    print('Data will be stored separately in:', SHARE / 'dear-my-future')


if __name__ == '__main__':
    install()
