#!/usr/bin/env python3
"""Loopback data bridge behind the existing owner-only Cloudflare linked-app route."""
import argparse
import base64
import json
import math
import threading
import time
import urllib.request
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit

from cryptography.hazmat.primitives.asymmetric import rsa,padding
from cryptography.hazmat.primitives import hashes
from store import atomic_write
from future_api import FutureAPI


class AuthError(ValueError):
    pass


def decode(value):
    if not isinstance(value,str) or not value or len(value)>22000:
        raise AuthError('INVALID_ENCODING')
    import re
    if not re.fullmatch('[A-Za-z0-9_-]+',value):raise AuthError('INVALID_ENCODING')
    return base64.urlsafe_b64decode(value+'='*(-len(value)%4))


class AccessVerifier:
    def __init__(self,config,fetch_keys=None,clock=time.time):
        self.issuer=config['issuer'].rstrip('/')
        parsed=urlsplit(self.issuer)
        if parsed.scheme!='https' or not parsed.hostname or not parsed.hostname.endswith('.cloudflareaccess.com') or parsed.username or parsed.password or parsed.port or parsed.path or parsed.query or parsed.fragment:
            raise AuthError('INVALID_ISSUER_CONFIG')
        self.audience=config['audience'];self.owner=config['owner'].casefold()
        if not isinstance(self.audience,str) or not self.audience or '@' not in self.owner:raise AuthError('INVALID_ACCESS_CONFIG')
        self.fetch_keys=fetch_keys or self._download
        self.clock=clock;self.keys={};self.expires=0;self.fetched_at=0;self.lock=threading.Lock()

    def _download(self):
        # Fixed, validated team origin. No redirects or caller-controlled URL.
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self,*args,**kwargs):return None
        opener=urllib.request.build_opener(NoRedirect)
        with opener.open(self.issuer+'/cdn-cgi/access/certs',timeout=5) as response:
            content=response.read(65537)
            if len(content)>65536:raise AuthError('KEY_RESPONSE_TOO_LARGE')
            return json.loads(content)

    def _load_keys(self,now):
        raw=self.fetch_keys()
        if not isinstance(raw,dict) or not isinstance(raw.get('keys'),list) or not 1<=len(raw['keys'])<=16:raise AuthError('INVALID_KEYS')
        keys={}
        for value in raw['keys']:
            if value.get('kty')!='RSA' or value.get('alg','RS256')!='RS256' or value.get('use','sig')!='sig':continue
            kid=value.get('kid')
            if not isinstance(kid,str) or not 1<=len(kid)<=256 or kid in keys:raise AuthError('INVALID_KEY_ID')
            n=int.from_bytes(decode(value['n']),'big');e=int.from_bytes(decode(value['e']),'big')
            key=rsa.RSAPublicNumbers(e,n).public_key()
            if key.key_size<2048:raise AuthError('WEAK_KEY')
            keys[kid]=key
        if not keys:raise AuthError('NO_VALID_KEYS')
        self.keys=keys;self.expires=now+300;self.fetched_at=now

    def verify(self,token):
        try:
            if not isinstance(token,str) or len(token)>16384:raise AuthError('ASSERTION_REQUIRED')
            parts=token.split('.')
            if len(parts)!=3:raise AuthError('INVALID_ASSERTION')
            head=json.loads(decode(parts[0]));claims=json.loads(decode(parts[1]))
            if not isinstance(head,dict) or not isinstance(claims,dict):raise AuthError('INVALID_ASSERTION')
            if head.get('alg')!='RS256' or not isinstance(head.get('kid'),str) or len(head['kid'])>256 or 'crit' in head or 'b64' in head:raise AuthError('INVALID_HEADER')
            now=self.clock();aud=claims.get('aud');aud=aud if isinstance(aud,list) else [aud]
            exp=claims.get('exp');iat=claims.get('iat');nbf=claims.get('nbf')
            if claims.get('iss')!=self.issuer or self.audience not in aud or not isinstance(claims.get('email'),str) or claims['email'].casefold()!=self.owner:
                raise AuthError('WRONG_OWNER_OR_AUDIENCE')
            if type(exp) is not int or type(iat) is not int or exp<=now or iat>now+30 or iat>=exp or (nbf is not None and (type(nbf) is not int or nbf>now+30)):
                raise AuthError('INVALID_TIMES')
            with self.lock:
                if now>=self.expires or head['kid'] not in self.keys and now-self.fetched_at>=30:self._load_keys(now)
                key=self.keys.get(head['kid'])
            if key is None:raise AuthError('KEY_NOT_FOUND')
            key.verify(decode(parts[2]),(parts[0]+'.'+parts[1]).encode(),padding.PKCS1v15(),hashes.SHA256())
            return claims
        except AuthError:raise
        except Exception as error:raise AuthError('INVALID_SIGNATURE_OR_KEYS') from error


class BridgeServer(ThreadingHTTPServer):
    daemon_threads=True
    request_queue_size=16


def handler(config):
    verifier=AccessVerifier(config)
    data_dir=Path(config['data_dir']).resolve()
    class Handler(BaseHTTPRequestHandler):
        protocol_version='HTTP/1.1'
        def setup(self):
            super().setup();self.connection.settimeout(10)
        def log_message(self,*args):pass
        def respond(self,data,status=200):
            content=json.dumps(data,ensure_ascii=False,allow_nan=False).encode()
            self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8')
            self.send_header('Content-Length',str(len(content)));self.send_header('Cache-Control','no-store')
            self.send_header('X-Content-Type-Options','nosniff');self.send_header('Connection','close')
            self.close_connection=True;self.end_headers();self.wfile.write(content)
        def authenticated(self):
            if self.headers.get('Origin') or len(self.headers.get_all('Cf-Access-Jwt-Assertion',[]))!=1:return False
            try:verifier.verify(self.headers.get('Cf-Access-Jwt-Assertion'));return True
            except AuthError:return False
        def do_GET(self):
            if self.path!='/future/v1/health':return self.respond(dict(ok=False,error='NOT_FOUND'),404)
            if not self.authenticated():return self.respond(dict(ok=False,error='OWNER_ACCESS_REQUIRED'),403)
            self.respond(dict(ok=True,component='future',transport='existing_octord_linked_app'))
        def do_POST(self):
            if self.path!='/future/v1/tools':return self.respond(dict(ok=False,error='NOT_FOUND'),404)
            if not self.authenticated():return self.respond(dict(ok=False,error='OWNER_ACCESS_REQUIRED'),403)
            api=None
            try:
                if self.headers.get('Transfer-Encoding') or len(self.headers.get_all('Content-Length',[]))!=1 or self.headers.get_content_type()!='application/json':raise ValueError('JSON_REQUIRED')
                length=int(self.headers.get('Content-Length','0'))
                if not 1<=length<=1048576:raise ValueError('REQUEST_TOO_LARGE')
                raw=self.rfile.read(length)
                if len(raw)!=length:raise ValueError('INCOMPLETE_REQUEST')
                request=json.loads(raw)
                if not isinstance(request,dict) or set(request)!={'tool','arguments'}:raise ValueError('INVALID_REQUEST')
                api=FutureAPI(data_dir);result=api.call(request['tool'],request['arguments'])
                if result.get('ok'):
                    atomic_write(data_dir/'future-bridge-status.json',json.dumps(dict(last_verified_call=time.time(),tool=request['tool'],via='octord',schema='dear-my-future.bridge.v1')).encode())
                self.respond(result)
            except (ValueError,TypeError,KeyError):self.respond(dict(ok=False,component='future',error='INVALID_REQUEST'),400)
            except Exception:self.respond(dict(ok=False,component='future',error='LOCAL_STORAGE_UNAVAILABLE'),503)
            finally:
                if api:api.close()
    return Handler


def main():
    parser=argparse.ArgumentParser(description='Dear My Future data bridge through existing Octord')
    parser.add_argument('--config',type=Path,required=True)
    args=parser.parse_args();config=json.loads(args.config.read_text())
    port=config.get('port',8797)
    if type(port) is not int or not 1024<=port<=65535:raise ValueError('INVALID_PORT')
    with BridgeServer(('127.0.0.1',port),handler(config)) as server:server.serve_forever(poll_interval=.5)


if __name__=='__main__':main()
