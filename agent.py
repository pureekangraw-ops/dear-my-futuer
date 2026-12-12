#!/usr/bin/env python3
"""Local Codex/GO entry point; JSON stdin/stdout, no server or model calls."""
import argparse
import json
import os
import sqlite3
import sys
from pathlib import Path

from agent_api import Agent, catalog
from store import Store, ConflictError, ValidationError


def main():
    parser = argparse.ArgumentParser(description='GO ↔ Dear My Future local agent interface')
    parser.add_argument('--data-dir',type=Path,help='Explicit portable/test data directory')
    commands = parser.add_subparsers(dest='command',required=True)
    commands.add_parser('catalog')
    read = commands.add_parser('read')
    read.add_argument('--project-id')
    commands.add_parser('apply',help='Read one owner-authorized JSON request from stdin')
    receipt = commands.add_parser('receipt')
    receipt.add_argument('request_id')
    args = parser.parse_args()
    store = None
    try:
        if args.command == 'catalog':
            result = catalog()
        else:
            data_dir = args.data_dir or Path(os.environ.get('XDG_DATA_HOME',Path.home()/'.local/share'))/'dear-my-future'
            store = Store(data_dir/'future.sqlite3')
            agent = Agent(store)
            if args.command == 'read':
                result = dict(ok=True,**agent.read(args.project_id))
            elif args.command == 'receipt':
                saved = agent.receipt(args.request_id)
                result = dict(ok=True,found=saved is not None,receipt=saved)
            else:
                raw = sys.stdin.buffer.read(1024*1024+1)
                if len(raw)>1024*1024:
                    raise ValidationError('คำสั่งใหญ่เกิน 1 MB')
                result = agent.apply(json.loads(raw))
        print(json.dumps(result,ensure_ascii=False,allow_nan=False))
        return 0
    except (ConflictError,ValidationError,ValueError,KeyError,TypeError,RecursionError,OSError,sqlite3.Error) as exc:
        code = 'CONFLICT' if isinstance(exc,ConflictError) else 'VALIDATION' if isinstance(exc,(ValueError,KeyError,TypeError)) else 'IO'
        print(json.dumps(dict(ok=False,code=code,message=str(exc)),ensure_ascii=False))
        return 3 if code=='CONFLICT' else 2
    finally:
        if store:
            store.close()


if __name__ == '__main__':
    raise SystemExit(main())
