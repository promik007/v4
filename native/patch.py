import pathlib, shutil

main = pathlib.Path("android/app/src/main")
# only these two files (an old AutoSendService.java left in the repo is ignored)
for name in ["MainActivity.java", "NativeSendPlugin.java"]:
    shutil.copy(f"native/{name}", main / "java/com/parthosaha/hourlysms" / name)

perms = "".join(f'<uses-permission android:name="android.permission.{p}"/>' for p in ["SEND_SMS", "USE_EXACT_ALARM"])
perms += '<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" android:maxSdkVersion="32"/>'
perms += '<uses-feature android:name="android.hardware.telephony" android:required="false"/>'
manifest = main / "AndroidManifest.xml"
manifest.write_text(manifest.read_text().replace("</manifest>", perms + "</manifest>"))

with open("android/app/build.gradle", "a") as gradle:
    gradle.write("\nandroid { buildTypes { debug { debuggable false } } }\n")
