import shutil

path = "/root/Napcat/opt/QQ/resources/app/app_launcher/napcat/napcat.mjs"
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
