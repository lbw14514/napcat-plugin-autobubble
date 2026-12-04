import os
import shutil
import sys

# 路径给法 第一个命令行参数优先 没给就读 NAPCAT_HOME 环境变量 都没有用默认目录
home = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("NAPCAT_HOME", "/root/Napcat/opt/QQ")
path = os.path.join(home, "resources/app/app_launcher/napcat/napcat.mjs")
shutil.copyfile(path, path + ".bak")

with open(path, "r", encoding="utf-8") as f:
    s = f.read()

old = '  "napcat-plugin-qce"\n]'
new = '  "napcat-plugin-qce",\n  "napcat-plugin-autobubble"\n]'

if "napcat-plugin-autobubble" in s:
    print("already patched")
elif s.count(old) == 1:
    with open(path, "w", encoding="utf-8") as f:
        f.write(s.replace(old, new))
    print("patched")
else:
    print("pattern not found: " + str(s.count(old)))
