import base64
import json
import tempfile
import unittest
import threading
import http.client
from pathlib import Path

from cryptography.hazmat.primitives.asymmetric import rsa,padding
from cryptography.hazmat.primitives import hashes
from future_bridge import AccessVerifier,AuthError,BridgeServer,handler
from future_api import FutureAPI
from store import Store
from agent_api import Agent

def encoded(value):
    value=json.dumps(value,separators=(',',':')).encode() if isinstance(value,dict) else value
    return base64.urlsafe_b64encode(value).decode().rstrip('=')

class AccessTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
        public=cls.key.public_key().public_numbers()
        integer=lambda n:n.to_bytes((n.bit_length()+7)//8,'big')
        cls.jwks={'keys':[dict(kty='RSA',kid='key-one',alg='RS256',use='sig',n=encoded(integer(public.n)),e=encoded(integer(public.e)))]}

    def token(self,patch=None):
        claims=dict(iss='https://example.cloudflareaccess.com',aud=['downstream-aud'],email='owner@example.com',iat=900,exp=1100,sub='owner-id')
        claims.update(patch or {})
        body=encoded(dict(alg='RS256',kid='key-one'))+'.'+encoded(claims)
        signature=self.key.sign(body.encode(),padding.PKCS1v15(),hashes.SHA256())
        return body+'.'+encoded(signature)

    def verifier(self):
        return AccessVerifier(dict(issuer='https://example.cloudflareaccess.com',audience='downstream-aud',owner='owner@example.com'),fetch_keys=lambda:self.jwks,clock=lambda:1000)

    def test_accepts_actual_owner_signature_and_rejects_wrong_identity_audience_expiry(self):
        self.assertEqual(self.verifier().verify(self.token())['email'],'owner@example.com')
        for patch in [dict(email='other@example.com'),dict(aud=['other']),dict(exp=999),dict(iss='https://evil.example'),dict(iat=1200)]:
            with self.subTest(patch=patch),self.assertRaises(AuthError):self.verifier().verify(self.token(patch))

    def test_rejects_modified_signature_and_unsigned_token(self):
        token=self.token();head,body,signature=token.split('.')
        claims=json.loads(base64.urlsafe_b64decode(body+'='*(-len(body)%4)));claims['email']='other@example.com'
        with self.assertRaises(AuthError):self.verifier().verify(head+'.'+encoded(claims)+'.'+signature)
        with self.assertRaises(AuthError):self.verifier().verify(encoded(dict(alg='none'))+'.'+body+'.')

class APITests(unittest.TestCase):
    def test_paginates_all_projects_and_preserves_large_legal_project_fields(self):
        with tempfile.TemporaryDirectory() as d:
            db=Store(Path(d)/'future.sqlite3');agent=Agent(db)
            for start in range(0,101,50):
                agent.apply(dict(requestId='seed-'+str(start),expectedRevision=start//50,actor='GO',operations=[dict(type='project.create',id='p'+str(i),title='งาน'+str(i),description='ก'*(10000 if i<20 else 0),milestone='ข'*(10000 if i<20 else 0)) for i in range(start,min(start+50,101))]))
            fields=[dict(id='f'+str(i),label='ข้อความ',type='text',value='ค'*10000) for i in range(40)]
            agent.apply(dict(requestId='fields',expectedRevision=3,actor='GO',operations=[dict(type='project.update',projectId='p100',patch=dict(fields=fields))]));db.close()
            api=FutureAPI(d)
            try:
                page=api.call('future_list_projects',dict(limit=100))['data']
                self.assertEqual(page['total'],101);self.assertEqual(page['next_offset'],100)
                self.assertLess(len(json.dumps(page,ensure_ascii=False).encode()),1048576)
                final=api.call('future_list_projects',dict(offset=100))['data']
                self.assertEqual(len(final['projects']),1);self.assertIsNone(final['next_offset'])
                detail=api.call('future_get_project',dict(project_id='p100'))
                self.assertEqual(detail['data']['project']['fields'],fields)
                self.assertGreater(len(json.dumps(detail,ensure_ascii=False).encode()),1048576)
                self.assertLess(len(json.dumps(detail,ensure_ascii=False).encode()),6*1048576)
            finally:api.close()

    def test_http_rejects_unsigned_requests_without_reading_or_changing_data(self):
        with tempfile.TemporaryDirectory() as d:
            config=dict(issuer='https://example.cloudflareaccess.com',audience='aud',owner='owner@example.com',data_dir=d)
            with BridgeServer(('127.0.0.1',0),handler(config)) as server:
                thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
                try:
                    for method,path in [('GET','/future/v1/health'),('POST','/future/v1/tools')]:
                        conn=http.client.HTTPConnection('127.0.0.1',server.server_port,timeout=2)
                        conn.request(method,path,headers={'Connection':'close'})
                        response=conn.getresponse();self.assertEqual(response.status,403)
                        self.assertEqual(json.loads(response.read())['error'],'OWNER_ACCESS_REQUIRED');conn.close()
                    self.assertFalse((Path(d)/'future.sqlite3').exists())
                finally:server.shutdown();thread.join(2)

    def test_actual_project_read_update_receipt_replay(self):
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/'future.sqlite3';db=Store(path)
            Agent(db).apply(dict(requestId='seed',expectedRevision=0,actor='GO',operations=[dict(type='project.create',id='actual',title='งานของบิ๊ก')]))
            db.close()
            api=FutureAPI(Path(d))
            try:
                listed=api.call('future_list_projects',{})
                self.assertEqual(listed['data']['projects'][0]['title'],'งานของบิ๊ก')
                args=dict(request_id='from-octord',expected_revision=1,operations=[dict(type='project.update',projectId='actual',patch={'milestone':'โกอัปเดตผ่านหมึก'})])
                first=api.call('future_apply_changes',args);self.assertTrue(first['ok'])
                self.assertEqual(first['data']['revision'],2)
                self.assertTrue(api.call('future_apply_changes',args)['data']['replayed'])
                self.assertEqual(api.call('future_get_project',dict(project_id='actual'))['data']['project']['milestone'],'โกอัปเดตผ่านหมึก')
                self.assertEqual(api.call('future_get_receipt',dict(request_id='from-octord'))['data']['receipt']['status'],'APPLIED')
                bad=api.call('future_apply_changes',dict(request_id='stale',expected_revision=1,operations=args['operations']))
                self.assertFalse(bad['ok']);self.assertEqual(bad['error'],'CONFLICT')
            finally:api.close()
