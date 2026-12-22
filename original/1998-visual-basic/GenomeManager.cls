VERSION 1.0 CLASS
BEGIN
  MultiUse = -1  'True
  Persistable = 0  'NotPersistable
  DataBindingBehavior = 0  'vbNone
  DataSourceBehavior  = 0  'vbNone
  MTSTransactionMode  = 0  'NotAnMTSObject
END
Attribute VB_Name = "GenomeManager"
Attribute VB_GlobalNameSpace = False
Attribute VB_Creatable = True
Attribute VB_PredeclaredId = False
Attribute VB_Exposed = False
Option Explicit

' ********************
'
' GenomeManager class
'   This class is responsible for managing the computed creation of genomes.
'   Each genome class has a member function here, and has to add a line
'   in the member function "Class_Initialize" to add a reference to that
'   member function in the appropriate collection - either Terminals or
'   Nodes.  Terminals are genes that take no arguments.  Nodes are the
'   others.
'
'   The member function "CreateRandomNode" chooses a random node from
'   the Nodes collection and instantiates it but does not initialize it.
'   The member function "CreateRandomTerminal" chooses a random terminal
'   from the Terminals collection and instantiates it.
'
' *******************

' These collections map genome class names onto the local creation functions.
Private Terminals As Collection
Private Nodes As Collection

Private Function ComputeCreatorName(ClassName As String) As String
    ComputeCreatorName = ClassName & "Create"
End Function

Public Sub AddTerminal(GenomeClassName As String)
    Terminals.Add ComputeCreatorName(GenomeClassName), GenomeClassName
End Sub

Public Sub AddNode(GenomeClassName As String)
    Nodes.Add ComputeCreatorName(GenomeClassName), GenomeClassName
End Sub

Private Function CreateRandomGenome(Col As Collection) As Genome
    Dim Creator As String
    Creator = Col.Item(lrand(Col.Count))
    CreateRandomGenome = CallByName(Me, Creator, VbMethod)
End Function

Public Function CreateRandomTerminal() As Genome
    CreateRandomTerminal = CreateRandomGenome(Terminals)
End Function

Public Function CreateRandomNode() As Genome
    CreateRandomNode = CreateRandomGenome(Nodes)
End Function

Public Function GeneXCreator() As Genome
  Set GeneXCreator = New GeneX
End Function

Public Function GeneAddCreator() As Genome
  Set GeneAddCreator = New GeneAdd
End Function

Private Sub Class_Initialize()
  ' Add a line for each genome class
  AddTerminal "GeneX"
  
  AddNode "GeneAdd"
End Sub
