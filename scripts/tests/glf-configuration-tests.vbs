Const cGameName = "VPXExampleGLF"
Const tnob = 5
Dim gameTime: gameTime = 0
Dim fso, stream, assertions, group, i, count, transport, monitorTransport, useMonitor, client, messages
assertions = 0: useMonitor = False
Set fso = CreateObject("Scripting.FileSystemObject")
For Each group In Array("ball_seg", "p1_seg", "p2_seg", "p3_seg", "p4_seg")
    count = 120
    If group = "ball_seg" Then count = 30
    For i = 1 To count
        ExecuteGlobal "Dim " & group & i & ": Set " & group & i & " = New Light"
    Next
Next
Set stream = fso.OpenTextFile(WScript.Arguments(0))
ExecuteGlobal stream.ReadAll
stream.Close
ConfigureExampleBcp
ConfigureGlfDevices
Check glf_modes.Exists("base"), "base mode configured"
Check glf_modes.Exists("multiball"), "multiball mode configured"
Check glf_modes.Exists("attract"), "attract mode configured"
Check glf_modes.Count >= 16, "all example modes configured"
Check glf_ball_devices.Count = 3, "plunger and both physical locks configured"
Check glf_drop_targets.Count = 6, "drop targets configured"
Check glf_standup_targets.Count = 4, "standup targets configured"
Check glf_segment_displays.Count = 7, "all segment displays configured"
Check glf_shows.Count > 10, "shows configured"
Check glf_sounds.Count > 0, "sounds configured"
Check bcpPort = 5050, "media port retained"
Check bcpDisplaySettings("name") = "DefaultDisplay", "stream name retained"
Check bcpDisplaySettings("width") = 1280 And bcpDisplaySettings("height") = 720, "display size retained"
Check InStr(bcpLocalPathToProject, "godot\GMCDisplay") > 0, "project path configured"
ConfigureExampleBcp
Check bcpDisplaySettings.Count = 5, "configuration can be reapplied"
Set client = CreateVpxBcpController()
Check client.ApiVersion = 1, "standalone BCP available in table"
Set transport = New NativeTransport
Glf_ConnectToBCPMediaController Null
Check useBcp, "GLF connects through native plugin"
Check transport.Port = 5050, "project connection port"
Check transport.Godot = bcpLocalPathToGodot, "Godot path forwarded"
Check transport.Project = bcpLocalPathToProject, "project path forwarded"
Check transport.Display = "DefaultDisplay|1280|720|0|False", "display registered"
Glf_BcpSendEvent "smoke_test", Null
Check transport.LastMessage = "trigger?name=smoke_test", "GLF event reaches standalone client"
Glf_BcpUpdate
bcpController.Disconnect
Check Not useBcp, "GLF disconnect behavior retained"
Check transport.Disconnects = 1, "native transport disconnected"
Set monitorTransport = New NativeMonitorTransport
useMonitor = True
Set client = (New GlfMonitorBcpController)(5051, "glf_monitor.exe")
messages = client.GetMessages()
Check IsArray(messages), "monitor uses native message adapter"
Check UBound(messages) = -1, "native monitor empty queue supported"
client.Disconnect
WScript.Echo assertions & " assertions; 0 failures."

Sub Check(condition, label)
    assertions = assertions + 1
    If Not condition Then WScript.Echo "FAIL " & label: WScript.Quit 1
End Sub
Function CreatePluginObject(name)
    Check name = "BCP.Controller", "explicit native plugin name"
    If useMonitor Then
        Set CreatePluginObject = monitorTransport
    Else
        Set CreatePluginObject = transport
    End If
End Function
Class Light
End Class
Class NativeTransport
    Public Port, Godot, Project, Display, LastMessage, Disconnects
    Private Sub Class_Initialize(): Disconnects = 0: End Sub
    Public Sub EnableLogging(): End Sub
    Public Sub Connect(value, executable, directory)
        Port = value: Godot = executable: Project = directory
    End Sub
    Public Sub RegisterDisplay(name, width, height, id, style)
        Display = name & "|" & width & "|" & height & "|" & id & "|" & style
    End Sub
    Public Sub Send(message): LastMessage = message: End Sub
    Public Function ReadMessage(): Set ReadMessage = Nothing: End Function
    Public Sub Disconnect(): Disconnects = Disconnects + 1: End Sub
End Class
Class NativeMonitorTransport
    Public Sub Connect(port, command): End Sub
    Public Function ReadMessage(): Set ReadMessage = Nothing: End Function
    Public Sub Disconnect(): End Sub
End Class
