"""Current bounded native smoke entry. Historical v1.1 script is reference evidence."""
import runpy
from pathlib import Path
runpy.run_path(str(Path(__file__).with_name('native_flow_smoke.py')),run_name='__main__')
