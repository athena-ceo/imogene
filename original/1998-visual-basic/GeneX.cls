VERSION 1.0 CLASS
BEGIN
  MultiUse = -1  'True
  Persistable = 0  'NotPersistable
  DataBindingBehavior = 0  'vbNone
  DataSourceBehavior  = 0  'vbNone
  MTSTransactionMode  = 0  'NotAnMTSObject
END
Attribute VB_Name = "GeneX"
Attribute VB_GlobalNameSpace = False
Attribute VB_Creatable = True
Attribute VB_PredeclaredId = False
Attribute VB_Exposed = False
Option Explicit

Implements Genome

Private pb As PictureBox
Private maxx As Long

Private Property Get Genome_ArgCount() As Long
  Genome_ArgCount = 0
End Property

Private Property Set Genome_Ctrl(RHS As PictureBox)
  Set pb = RHS
  maxx = pb.ScaleHeight
End Property

Private Sub Genome_Eval(x As Long, y As Long, r As Integer, g As Integer, b As Integer)
  r = lscale(x, maxx, 255)
  g = lscale(x, maxx, 255)
  b = lscale(x, maxx, 255)
End Sub
