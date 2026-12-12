import os,subprocess,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
import install
class BoardInstallTests(unittest.TestCase):
 def test_isolated_package_can_import_future_api_with_its_board_projection(self):
  with tempfile.TemporaryDirectory() as d:
   home=Path(d);share=home/'share';target=share/'app'
   with patch.multiple(install,HOME_DIR=home,SHARE=share,TARGET=target),patch.object(install.shutil,'which',return_value=None):install.install()
   result=subprocess.run(['/usr/bin/python3','-c','import future_api; print(len(future_api.TOOLS))'],cwd=target,env={'PATH':os.environ['PATH']},capture_output=True,text=True,timeout=5)
   self.assertEqual(result.returncode,0,result.stderr);self.assertEqual(result.stdout.strip(),'7')
if __name__=='__main__':unittest.main()
