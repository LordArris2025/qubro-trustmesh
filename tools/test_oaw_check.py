"""Smoke tests for oaw_check.py. Run: python3 -I tools/test_oaw_check.py"""
import subprocess, sys, os, json, tempfile, shutil
HERE = os.path.dirname(os.path.abspath(__file__))
TOOL = os.path.join(HERE, "oaw_check.py")
def run(folder, *extra):
    out = os.path.join(tempfile.mkdtemp(), "r.json")
    r = subprocess.run([sys.executable, "-I", TOOL, folder, "--json", out, *extra], capture_output=True, text=True)
    return r.returncode, json.load(open(out)), r.stdout
def main():
    rc, data, _ = run(os.path.join(HERE, ".."))
    assert rc == 0, "the project itself must pass Stage 1"
    d = tempfile.mkdtemp()
    rc, data, out = run(d)
    assert rc == 1, "an empty folder must fail Stage 1"
    d2 = tempfile.mkdtemp()
    os.makedirs(os.path.join(d2, "deploy", "x"))
    open(os.path.join(d2, "deploy", "x", "k.txt"), "w").write("-----BEGIN " + "PRIVATE KEY-----\nabc")
    rc, _, out = run(d2)
    assert rc == 1 and "1.10" in out
    shutil.rmtree(d); shutil.rmtree(d2)
    print("oaw_check tests passed (3)")
main()
