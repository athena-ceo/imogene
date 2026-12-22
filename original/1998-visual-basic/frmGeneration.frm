VERSION 5.00
Begin VB.Form frmGeneration 
   Caption         =   "Generation"
   ClientHeight    =   7968
   ClientLeft      =   48
   ClientTop       =   336
   ClientWidth     =   7980
   LinkTopic       =   "Form1"
   MDIChild        =   -1  'True
   ScaleHeight     =   664
   ScaleMode       =   3  'Pixel
   ScaleWidth      =   665
   Begin VB.PictureBox picPheno 
      Height          =   2532
      Index           =   8
      Left            =   5280
      ScaleHeight     =   207
      ScaleMode       =   3  'Pixel
      ScaleWidth      =   227
      TabIndex        =   8
      Top             =   5520
      Width           =   2772
   End
   Begin VB.PictureBox picPheno 
      Height          =   2412
      Index           =   7
      Left            =   2640
      ScaleHeight     =   197
      ScaleMode       =   3  'Pixel
      ScaleWidth      =   217
      TabIndex        =   7
      Top             =   5520
      Width           =   2652
   End
   Begin VB.PictureBox picPheno 
      Height          =   2412
      Index           =   6
      Left            =   0
      ScaleHeight     =   197
      ScaleMode       =   3  'Pixel
      ScaleWidth      =   217
      TabIndex        =   6
      Top             =   5520
      Width           =   2652
   End
   Begin VB.PictureBox picPheno 
      Height          =   2532
      Index           =   5
      Left            =   5280
      ScaleHeight     =   207
      ScaleMode       =   3  'Pixel
      ScaleWidth      =   227
      TabIndex        =   5
      Top             =   3000
      Width           =   2772
   End
   Begin VB.PictureBox picPheno 
      Height          =   2532
      Index           =   4
      Left            =   2640
      ScaleHeight     =   207
      ScaleMode       =   3  'Pixel
      ScaleWidth      =   217
      TabIndex        =   4
      Top             =   3000
      Width           =   2652
   End
   Begin VB.PictureBox picPheno 
      Height          =   2532
      Index           =   3
      Left            =   0
      ScaleHeight     =   207
      ScaleMode       =   3  'Pixel
      ScaleWidth      =   217
      TabIndex        =   3
      Top             =   3000
      Width           =   2652
   End
   Begin VB.PictureBox picPheno 
      Height          =   3012
      Index           =   2
      Left            =   5280
      ScaleHeight     =   247
      ScaleMode       =   3  'Pixel
      ScaleWidth      =   227
      TabIndex        =   2
      Top             =   0
      Width           =   2772
   End
   Begin VB.PictureBox picPheno 
      Height          =   3012
      Index           =   1
      Left            =   2640
      ScaleHeight     =   247
      ScaleMode       =   3  'Pixel
      ScaleWidth      =   217
      TabIndex        =   1
      Top             =   0
      Width           =   2652
   End
   Begin VB.PictureBox picPheno 
      Height          =   3012
      Index           =   0
      Left            =   0
      ScaleHeight     =   247
      ScaleMode       =   3  'Pixel
      ScaleWidth      =   217
      TabIndex        =   0
      Top             =   0
      Width           =   2652
   End
End
Attribute VB_Name = "frmGeneration"
Attribute VB_GlobalNameSpace = False
Attribute VB_Creatable = False
Attribute VB_PredeclaredId = True
Attribute VB_Exposed = False
Option Explicit
Public Evolution As Evolution


Private Sub Form_Load()
    Set Evolution = New Evolution
    Set Evolution.GenForm = Me
End Sub


Private Sub Form_Resize()
  Dim i%, j%, pb As PictureBox, h%, w%
  h% = ScaleHeight / 3
  w% = ScaleWidth / 3
  For i% = 0 To 2
    For j% = 0 To 2
      Dim Index%
      Index% = i% * 3 + j%
      Set pb = picPheno(Index%)
      pb.Height = h%
      pb.Width = w%
      pb.Top = i% * h%
      pb.Left = j% * w%
    Next j%
  Next i%
  Refresh
End Sub

Public Sub Recompute()
  Evolution.Recompute
End Sub

