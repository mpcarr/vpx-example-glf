' Table-specific media settings. Keep these outside the generated GLF snapshot.
' Set debug True to attach to an already running GMC project instead of launch.
Sub ConfigureExampleBcp()
    bcpDebug = False
    bcpPort = 5050
    bcpLocalPathToGodot = "C:\Users\Matt\Downloads\Godot_v4.7.2-stable_win64.exe\Godot_v4.7.2-stable_win64.exe"
    bcpLocalPathToProject = "C:\Users\Matt\development\vpx-example-glf\godot\GMCDisplay"

    bcpDisplaySettings.RemoveAll
    bcpDisplaySettings.Add "name", "DefaultDisplay"
    bcpDisplaySettings.Add "width", 1280
    bcpDisplaySettings.Add "height", 720
    bcpDisplaySettings.Add "id", 0
    bcpDisplaySettings.Add "dmdstyle", False
End Sub
