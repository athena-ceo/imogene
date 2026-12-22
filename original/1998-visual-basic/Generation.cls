VERSION 1.0 CLASS
BEGIN
  MultiUse = -1  'True
  Persistable = 0  'NotPersistable
  DataBindingBehavior = 0  'vbNone
  DataSourceBehavior  = 0  'vbNone
  MTSTransactionMode  = 0  'NotAnMTSObject
END
Attribute VB_Name = "Generation"
Attribute VB_GlobalNameSpace = False
Attribute VB_Creatable = True
Attribute VB_PredeclaredId = False
Attribute VB_Exposed = False
Option Explicit

Private mIndividuals(9) As Individual
Private mGenIndex As Long
Private mPrevGen As Generation
Private mGenForm As frmGeneration

Public Property Set GenForm(frm As frmGeneration)
  Set mGenForm = frm
  Dim i As Long
  For i = 0 To 8
    Dim pb As PictureBox
    Set pb = mGenForm.picPheno(i)
    If pb Is Nothing Then
      MsgBox "pb is nothing at i = " & i
    End If
    Set mIndividuals(i).PicBox = pb
    If pb.Index <> i Then
      MsgBox "Picbox index is not i: " & pb.Index & " i: " & i
    End If
  Next i
End Property

Public Property Get Individual(i As Long) As Individual
  Individual = mIndividuals(i)
End Property

Public Property Get GenIndex() As Long
  GenIndex = mGenIndex
End Property

Public Property Let GenIndex(i As Long)
  mGenIndex = i
End Property

Public Property Get PrevGeneration() As Generation
  PrevGeneration = mPrevGen
End Property

Public Property Set PrevGeneration(gen As Generation)
  Set mPrevGen = gen
End Property

Public Sub Ontogenize(i As Long)
  mIndividuals(i).Ontogenize
End Sub

Private Sub Class_Initialize()
  Dim i As Long
  For i = 0 To 8
    Dim ind As Individual
    Set ind = New Individual
    ind.Index = i
    Set mIndividuals(i) = ind
  Next i
End Sub
