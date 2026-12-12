#!/usr/bin/env python3
"""Dear My Future: a single-instance native GTK window with a local-only WebKit UI."""
import argparse
import hashlib
import json
import mimetypes
import os
import sys
import threading
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

ROOT_DIR = Path(__file__).resolve().parent
try:
    import gi
    gi.require_version('Gtk', '3.0')
    gi.require_version('WebKit2', '4.1')
    from gi.repository import Gdk, Gio, GLib, Gtk, WebKit2
except (ImportError, ValueError):
    gi = None
    Gdk = Gio = GLib = Gtk = WebKit2 = None

from agent_api import Agent
from cantry_link import cantry_followup_job, cantry_job_result, cantry_send_job, cantry_status
from crystal_store import (
    crystal_delete_card,
    crystal_delete_summary,
    crystal_link_project,
    crystal_load,
    crystal_save_card,
    crystal_save_summary,
    crystal_toggle_memory,
)
from journal import read_progress
from store import Store, ValidationError, ConflictError, require, url
from go_commands import CommandStore
import codex_link

ROOT = Path(__file__).resolve().parent
UI_ORIGIN = 'future://app/'


_DesktopBase = Gtk.Application if Gtk is not None else object


class Desktop(_DesktopBase):
    def __init__(self, data_dir=None):
        self.data_dir = Path(data_dir or Path(os.environ.get('XDG_DATA_HOME', Path.home() / '.local/share')) / 'dear-my-future')
        suffix = hashlib.sha256(str(self.data_dir.resolve()).encode()).hexdigest()[:12]
        super().__init__(application_id='com.yggmetro.DearMyFuture.d' + suffix + '.v15',
                         flags=Gio.ApplicationFlags.FLAGS_NONE)
        self.window = None
        self.store = None
        self.dialogs = set()
        self.commands = None
        self.go_status = dict(state='unconfigured')

    def do_activate(self):
        if self.window:
            self.window.present()
            return
        try:
            self.store = Store(self.data_dir / 'future.sqlite3')
            self.store.load()
            self.commands = CommandStore(self.data_dir)
        except Exception as exc:
            dialog = Gtk.MessageDialog(message_type=Gtk.MessageType.ERROR, buttons=Gtk.ButtonsType.CLOSE,
                                       text='เปิดข้อมูล Dear My Future ไม่ได้', secondary_text=str(exc))
            dialog.run()
            dialog.destroy()
            self.quit()
            return
        self.window = Gtk.ApplicationWindow(application=self, title='Dear My Future')
        self.window.set_default_size(1240, 840)
        self.window.set_size_request(740, 560)
        self.window.set_icon_from_file(str(ROOT / 'assets/icon.svg'))
        self.window.set_wmclass('dear-my-future', 'Dear My Future')
        context = WebKit2.WebContext.new_ephemeral()
        context.register_uri_scheme('future', self.resource)
        security = context.get_security_manager()
        security.register_uri_scheme_as_secure('future')
        security.register_uri_scheme_as_local('future')
        security.register_uri_scheme_as_cors_enabled('future')
        manager = WebKit2.UserContentManager()
        manager.connect('script-message-received::native', self.message)
        manager.register_script_message_handler('native')
        self.view = WebKit2.WebView(web_context=context, user_content_manager=manager)
        self.view.get_settings().set_enable_developer_extras(False)
        self.view.get_settings().set_enable_html5_local_storage(False)
        self.view.connect('decide-policy', self.navigation)
        self.view.connect('context-menu', lambda *args: True)
        self.window.add(self.view)
        self.window.show_all()
        self.view.load_uri(UI_ORIGIN + 'index.html')

    def check_go(self):
        if self.go_status.get('state')=='checking':return
        if not (self.data_dir/'go-connection.json').is_file():
            self.go_status=dict(state='unconfigured',error='ยังไม่ได้ผูกแชต Codex');return
        self.go_status=dict(state='checking')
        def inspect():
            try:self.go_status=codex_link.check(self.data_dir)
            except Exception as error:self.go_status=dict(state='offline',error=str(error))
        threading.Thread(target=inspect,daemon=True,name='future-go-check').start()

    def bridge_status(self):
        result=dict(configured=(self.data_dir/'future-bridge.json').is_file())
        try:
            saved=json.loads((self.data_dir/'future-bridge-status.json').read_text())
            if saved.get('schema')=='dear-my-future.bridge.v1' and type(saved.get('last_verified_call')) in (int,float):
                result['lastVerifiedCall']=saved['last_verified_call']
        except (OSError,ValueError,TypeError):pass
        return result

    def resource(self, request):
        parsed = urlsplit(request.get_uri())
        name = parsed.path.lstrip('/')
        if parsed.netloc != 'app' or name not in ('index.html', 'style.css', 'app.js', 'model.js', 'crystal.js', 'cantry_panel.js', 'icon.svg'):
            request.finish_error(GLib.Error('Resource not found'))
            return
        path = (ROOT / 'assets/icon.svg') if name == 'icon.svg' else ROOT / 'ui' / name
        content = path.read_bytes()
        stream = Gio.MemoryInputStream.new_from_bytes(GLib.Bytes.new(content))
        request.finish(stream, len(content), mimetypes.guess_type(name)[0] or 'application/octet-stream')

    def navigation(self, view, decision, kind):
        if kind in (WebKit2.PolicyDecisionType.NAVIGATION_ACTION, WebKit2.PolicyDecisionType.NEW_WINDOW_ACTION):
            uri = decision.get_navigation_action().get_request().get_uri()
            if uri == UI_ORIGIN + 'index.html' and kind == WebKit2.PolicyDecisionType.NAVIGATION_ACTION:
                decision.use()
            else:
                decision.ignore()
            return True
        return False

    def reply(self, request_id, result=None, error=None, code=None):
        envelope = json.dumps(dict(id=request_id, result=result, error=error, code=code), ensure_ascii=True, allow_nan=False)
        self.view.evaluate_javascript('window.nativeReply(' + envelope + ')', -1, None, None, None, None, None)

    def message(self, manager, value):
        request_id = None
        try:
            require(self.view.get_uri() == UI_ORIGIN + 'index.html', 'หน้าต่างนี้ไม่มีสิทธิ์เข้าถึงข้อมูล')
            raw = value.get_js_value().to_string()
            require(len(raw) < 6 * 1024 * 1024)
            request = json.loads(raw)
            request_id = request['id']
            require(isinstance(request_id, str) and len(request_id) < 100)
            method, args = request['method'], request.get('args', {})
            require(isinstance(args, dict))
            if method == 'load':
                result = self.store.load()
                result['bridge'] = self.bridge_status()
            elif method == 'bridgeStatus':
                result = self.bridge_status()
            elif method == 'progressRead':
                Agent(self.store).read(args['projectId'])
                result=read_progress(self.store.db,args['projectId'],20,args.get('offset',0),args.get('taskId'))
            elif method == 'progressAdd':
                op=dict(type='progress.add',projectId=args['projectId'],text=args['text'])
                if args.get('taskId'):op['taskId']=args['taskId']
                receipt=Agent(self.store).apply(dict(requestId=args['requestId'],expectedRevision=args['revision'],actor='คุณ',operations=[op]))
                result=dict(receipt=receipt,loaded=self.store.load())
            elif method == 'save':
                result = self.store.save(args['data'], args['revision'])
            elif method == 'crystalLoad':
                result = crystal_load(self.store.db)
            elif method == 'crystalSaveCard':
                card = crystal_save_card(self.store.db, args)
                result = dict(card=card, crystal=crystal_load(self.store.db))
            elif method == 'crystalDeleteCard':
                crystal_delete_card(self.store.db, args['id'])
                result = dict(crystal=crystal_load(self.store.db))
            elif method == 'crystalSaveSummary':
                summary = crystal_save_summary(self.store.db, args)
                result = dict(summary=summary, crystal=crystal_load(self.store.db))
            elif method == 'crystalDeleteSummary':
                crystal_delete_summary(self.store.db, args['id'])
                result = dict(crystal=crystal_load(self.store.db))
            elif method == 'crystalToggleMemory':
                summary = crystal_toggle_memory(self.store.db, args['id'], args['published'])
                result = dict(summary=summary, crystal=crystal_load(self.store.db))
            elif method == 'crystalLinkProject':
                crystal_link_project(self.store.db, args['kind'], args['id'], args.get('projectId'))
                result = dict(crystal=crystal_load(self.store.db))
            elif method == 'cantryStatus':
                result = cantry_status(self.store.db, args.get('projectId'))
            elif method == 'cantrySend':
                result = cantry_send_job(self.store.db, args)
            elif method == 'cantryResult':
                result = cantry_job_result(args['jobId'])
            elif method == 'cantryFollowup':
                result = cantry_followup_job(self.store.db, args)
            elif method == 'goLoad':
                result = dict(commands=self.commands.list(args.get('projectId')),
                              connection=dict(self.go_status))
            elif method == 'goCheck':
                self.check_go()
                result = dict(connection=dict(self.go_status))
            elif method == 'goSend':
                require(False, 'ใช้งานโกผ่านหมึกจากแชตที่เชื่อมไว้ได้เลย')
                config=codex_link.configuration(self.data_dir)
                result=self.commands.create(args['id'],args['projectId'],args['prompt'],config['threadId'])
                if result['state']=='queued':
                    threading.Thread(target=codex_link.dispatch,args=(self.data_dir,result['id']),
                                     daemon=True,name='future-go-send').start()
            elif method == 'goReconcile':
                key=args['id']
                self.commands.get(key)
                threading.Thread(target=codex_link.reconcile,args=(self.data_dir,key),
                                 daemon=True,name='future-go-reconcile').start()
                result=True
            elif method == 'chooseFile':
                self.choose(request_id, 'attachment', args)
                return
            elif method in ('export', 'import'):
                self.choose(request_id, method, args)
                return
            elif method == 'openFile':
                path = self.store.attachment_path(args['id'], self.data_dir / 'opened')
                Gio.AppInfo.launch_default_for_uri(path.as_uri(), None)
                result = True
            elif method == 'openUrl':
                url(args['url'])
                require(bool(args['url']))
                Gio.AppInfo.launch_default_for_uri(args['url'], None)
                result = True
            elif method == 'clipboard':
                require(isinstance(args['text'], str) and len(args['text']) <= 50000)
                clipboard = Gtk.Clipboard.get(Gdk.SELECTION_CLIPBOARD)
                clipboard.set_text(args['text'], -1)
                clipboard.store()
                result = True
            elif method == 'openData':
                Gio.AppInfo.launch_default_for_uri(self.data_dir.resolve().as_uri(), None)
                result = True
            else:
                raise ValidationError('ไม่รองรับคำสั่งนี้')
            self.reply(request_id, result)
        except Exception as exc:
            self.reply(request_id, error=str(exc),code='CONFLICT' if isinstance(exc,ConflictError) else None)

    def choose(self, request_id, kind, args):
        save = kind == 'export'
        title = {'export':'สำรองข้อมูลทั้งหมด', 'import':'นำเข้าไฟล์สำรอง', 'attachment':'เลือกไฟล์แนบ (ไม่เกิน 10 MB)'}[kind]
        chooser = Gtk.FileChooserNative.new(title, self.window,
                    Gtk.FileChooserAction.SAVE if save else Gtk.FileChooserAction.OPEN,
                    'บันทึก' if save else 'เลือก', 'ยกเลิก')
        chooser.set_modal(True)
        if save:
            chooser.set_current_name('Dear-My-Future-' + datetime.now().strftime('%Y-%m-%d') + '.json')
            chooser.set_do_overwrite_confirmation(True)
        if kind != 'attachment':
            file_filter = Gtk.FileFilter()
            file_filter.set_name('Dear My Future backup (.json)')
            file_filter.add_pattern('*.json')
            chooser.add_filter(file_filter)
        self.dialogs.add(chooser)

        def selected(dialog, response):
            try:
                if response != Gtk.ResponseType.ACCEPT:
                    self.reply(request_id, None)
                    return
                path = dialog.get_filename()
                if kind == 'export':
                    result = self.store.export_file(path)
                elif kind == 'import':
                    result = self.store.import_file(path, args['revision'])
                else:
                    result = self.store.attach(path)
                self.reply(request_id, result)
            except Exception as exc:
                self.reply(request_id, error=str(exc))
            finally:
                self.dialogs.discard(dialog)
                dialog.destroy()
        chooser.connect('response', selected)
        chooser.show()

    def do_shutdown(self):
        if self.commands:
            self.commands.close()
        if self.store:
            self.store.close()
        Gtk.Application.do_shutdown(self)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Dear My Future — local desktop workspace')
    parser.add_argument('--data-dir', type=Path, help='Use a separate portable data directory')
    options = parser.parse_args()
    if Gtk is None:
        if options.data_dir:
            os.environ['DEAR_MY_FUTURE_DATA_DIR'] = str(options.data_dir)
        os.execvp('node', ['node', str(ROOT / 'server.js')])
    raise SystemExit(Desktop(options.data_dir).run([sys.argv[0]]))
