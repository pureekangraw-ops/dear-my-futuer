#!/usr/bin/env python3
"""GO acknowledgment/result endpoint for commands sent from the native app."""
import argparse
import json
import os
import sys
from pathlib import Path
from go_commands import CommandStore


def main():
    parser=argparse.ArgumentParser(description='Dear My Future in-app GO commands')
    parser.add_argument('--data-dir',type=Path)
    sub=parser.add_subparsers(dest='command',required=True)
    sub.add_parser('list')
    for name in ('get','start'):
        sub.add_parser(name).add_argument('id')
    finish=sub.add_parser('finish');finish.add_argument('id')
    finish.add_argument('--state',choices=['completed','needs_input','failed'],default='completed')
    finish.add_argument('--response-file',type=Path,required=True)
    args=parser.parse_args()
    directory=args.data_dir or Path(os.environ.get('XDG_DATA_HOME',Path.home()/'.local/share'))/'dear-my-future'
    db=CommandStore(directory)
    try:
        if args.command=='list':result=db.list()
        elif args.command=='get':result=db.get(args.id)
        elif args.command=='start':result=db.start(args.id)
        else:
            if args.response_file.stat().st_size>200000:raise ValueError('คำตอบใหญ่เกินกำหนด')
            result=db.finish(args.id,args.state,args.response_file.read_text())
        print(json.dumps(dict(ok=True,result=result),ensure_ascii=False))
        return 0
    except (ValueError,OSError) as error:
        print(json.dumps(dict(ok=False,error=str(error)),ensure_ascii=False));return 2
    finally:db.close()


if __name__=='__main__':raise SystemExit(main())
