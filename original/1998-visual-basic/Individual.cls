VERSION 1.0 CLASS
BEGIN
  MultiUse = -1  'True
  Persistable = 0  'NotPersistable
  DataBindingBehavior = 0  'vbNone
  DataSourceBehavior  = 0  'vbNone
  MTSTransactionMode  = 0  'NotAnMTSObject
END
Attribute VB_Name = "Individual"
Attribute VB_GlobalNameSpace = False
Attribute VB_Creatable = True
Attribute VB_PredeclaredId = False
Attribute VB_Exposed = False
Option Explicit

Private mGenome As Genome
Private mParents As Collection
Private mPicBox As PictureBox
Private mIndex As Long

Public Event ColumnComplete()

Public Property Set PicBox(pb As PictureBox)
  Set mPicBox = pb
  Set mGenome.Ctrl = pb
End Property

Public Property Get PicBox() As PictureBox
  PicBox = mPicBox
End Property

Public Property Let Index(i As Long)
  mIndex = i
End Property

Public Property Get Index() As Long
  Index = mIndex
End Property

Public Sub Ontogenize()
  Dim i As Long, j As Long, _
      r As Integer, g As Integer, b As Integer
  For i = 0 To mPicBox.ScaleWidth - 1
    For j = 0 To mPicBox.ScaleHeight - 1
      mGenome.Eval i, j, r, g, b
      mPicBox.PSet (i, j), &H2000000 Or RGB(r, g, b)
    Next j
    DoEvents
  Next i
End Sub

Private Sub Class_Initialize()
  Set mGenome = New Genome
End Sub
