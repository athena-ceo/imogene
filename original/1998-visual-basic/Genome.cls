VERSION 1.0 CLASS
BEGIN
  MultiUse = -1  'True
  Persistable = 0  'NotPersistable
  DataBindingBehavior = 0  'vbNone
  DataSourceBehavior  = 0  'vbNone
  MTSTransactionMode  = 0  'NotAnMTSObject
END
Attribute VB_Name = "Genome"
Attribute VB_GlobalNameSpace = False
Attribute VB_Creatable = True
Attribute VB_PredeclaredId = False
Attribute VB_Exposed = False
Option Explicit

' Private Const maxmul As Long = 255 * 255

Private pb As PictureBox
Private maxplus As Long
Private maxmul As Long
Private maxx As Double

Public Property Set Ctrl(c As PictureBox)
  Set pb = c
  With pb
    maxplus = .ScaleHeight + .ScaleWidth
    maxmul = .ScaleHeight * .ScaleWidth
    maxx = CDbl(.ScaleWidth)
  End With
End Property

Public Sub Eval(x As Long, y As Long, _
                ByRef r As Integer, _
                ByRef g As Integer, _
                ByRef b As Integer)
  r = lscale(x + y, maxplus, 255)
  g = lscale(x * y, maxmul, 255)
  b = Abs(Sin(x / maxx) * 255)
End Sub

' Copy this genome into a new one
Public Function Copy() As Genome
End Function

' Initialize the genome to a certain depth
' \\ This stupid language sucks.
Public Sub InitRandom(gm As GenomeManager, maxdepth As Long, depth As Long)
End Sub

' Return a given argument
Public Property Get Arg(i As Long) As Genome
End Property

' Set a given argument
Public Property Set Arg(i As Long, NewArg As Genome)
End Property

' Return the # of arguments
Public Property Get ArgCount() As Long
End Property
            

