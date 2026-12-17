' Table-specific media settings. Keep these outside the generated GLF snapshot.
' Set debug True to attach to an already running GMC project instead of launch.
Sub ConfigureExampleBcp()
    Set glf_bcpTransportFactory = GetRef("CreateExampleBcpTransport")
    bcpDebug = False
    bcpPort = 5050
    bcpLocalPathToGodot = "C:\Users\Matt\development\vpx-example-glf\build\godot-editor\Godot_v4.8-stable_win64.exe"
    bcpLocalPathToProject = "C:\Users\Matt\development\vpx-example-glf\godot\GMCDisplay"

    bcpDisplaySettings.RemoveAll
    bcpDisplaySettings.Add "name", "DefaultDisplay"
    bcpDisplaySettings.Add "width", 1280
    bcpDisplaySettings.Add "height", 720
    bcpDisplaySettings.Add "id", 0
    bcpDisplaySettings.Add "dmdstyle", False
End Sub

' GLF retains the BCP protocol in both modes. Only its native transport changes.
' The production table builder also changes the flasher's serialized display link.
Function CreateExampleBcpTransport()
    If glf_production_mode Then
        Set CreateExampleBcpTransport = CreatePluginObject("GMC.Controller")
    Else
        Set CreateExampleBcpTransport = CreatePluginObject("BCP.Controller")
    End If
End Function
