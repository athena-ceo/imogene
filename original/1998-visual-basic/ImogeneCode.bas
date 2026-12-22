Attribute VB_Name = "ImogeneCode"
Option Explicit

Public fMainForm As frmMain

Private GenMan As GenomeManager


Sub Main()
    frmSplash.Show
    frmSplash.Refresh
    Set fMainForm = New frmMain
    Load fMainForm
    Unload frmSplash
    
    GenMan = New GenomeManager
    
    fMainForm.Show
End Sub

' Return a random number in (0, max]
Public Function lrand(ByVal max As Long) As Long
    lrand = Rnd() * max
End Function

' Given a value 'val' scaled between 0 and oldMax, return an equivalent
' value in the range 0 and newMax.
Public Function lscale(ByVal val As Long, ByVal oldMax As Long, ByVal newMax As Long) _
                As Long
  If oldMax = 0 Then
    lscale = 0
  Else
    lscale = newMax * val / oldMax
  End If
End Function


