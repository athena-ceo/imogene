VERSION 1.0 CLASS
BEGIN
  MultiUse = -1  'True
  Persistable = 0  'NotPersistable
  DataBindingBehavior = 0  'vbNone
  DataSourceBehavior  = 0  'vbNone
  MTSTransactionMode  = 0  'NotAnMTSObject
END
Attribute VB_Name = "GeneAdd"
Attribute VB_GlobalNameSpace = False
Attribute VB_Creatable = True
Attribute VB_PredeclaredId = False
Attribute VB_Exposed = False
Option Explicit

Implements Genome

Private arg1 As Genome
Private arg2 As Genome


Private Property Set Genome_Arg(i As Long, RHS As Genome)
  If i = 0 Then
    Set arg1 = RHS
  ElseIf i = 1 Then
    Set arg2 = RHS
  Else
    Err.Raise 10000, "GenomeAdd::ArgSet(" & i & ")", _
      "Only two args allowed."
End Property

Private Property Get Genome_Arg(i As Long) As Genome
  If i = 0 Then
    Set Genome_Arg = arg1
  ElseIf i = 1 Then
    Set Genome_Arg = arg2
  Else
    Err.Raise 10000, "GenomeAdd::Arg(" & i & ")", "Only two args allowed."
  End If
End Property

Private Property Get Genome_ArgCount() As Long
  Genome_ArgCount = 2
End Property

Private Function Genome_Copy() As Genome
  Dim res As Genome
  res = New Genome
  Set res.Arg(0) = arg1
  Set res.Arg(1) = arg2
  Set Genome_Copy = res
End Function

Private Property Set Genome_Ctrl(RHS As PictureBox)

End Property

Private Sub Genome_Eval(x As Long, y As Long, r As Integer, g As Integer, b As Integer)
  Dim r1 As Long, r2 As Long
  Dim g1 As Long, g2 As Long
  Dim b1 As Long, b2 As Long
  arg1.Eval x, y, r1, g1, b1
  arg2.Eval x, y, r2, g2, b2
  r = (r1 + r2) / 2
  g = (g1 + g2) / 2
  b = (b1 + b2) / 2
End Sub


