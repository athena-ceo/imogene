VERSION 1.0 CLASS
BEGIN
  MultiUse = -1  'True
  Persistable = 0  'NotPersistable
  DataBindingBehavior = 0  'vbNone
  DataSourceBehavior  = 0  'vbNone
  MTSTransactionMode  = 0  'NotAnMTSObject
END
Attribute VB_Name = "Evolution"
Attribute VB_GlobalNameSpace = False
Attribute VB_Creatable = True
Attribute VB_PredeclaredId = False
Attribute VB_Exposed = False
Option Explicit

Private mGenIndex As Long   ' Current generation #
Private mGenerations As New Collection ' Collection of generations
Private mGenForm As frmGeneration

Public Property Set GenForm(frm As frmGeneration)
  Set mGenForm = frm
End Property

Public Property Get GenIndex() As Long
  GenIndex = mGenIndex
End Property

Public Property Get Generation(i As Long)
  Generation = mGenerations(i)
End Property

Public Sub NewGeneration()
  Dim gen As Generation
  Set gen = New Generation
  mGenerations.Add gen, CStr(mGenIndex)
  gen.GenIndex = mGenIndex
  If mGenIndex > 0 Then
    Set gen.PrevGeneration = mGenerations(mGenIndex - 1)
  Else
    Set gen.PrevGeneration = Nothing
  End If
  Set gen.GenForm = mGenForm
  mGenIndex = mGenIndex + 1
End Sub

Public Sub Recompute()
  If mGenIndex = 0 Then
    NewGeneration
  End If
  Dim i As Long
  For i = 8 To 0 Step -1
    mGenerations(mGenIndex).Ontogenize i
  Next i
End Sub


