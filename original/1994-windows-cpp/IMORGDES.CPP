// imorgdes.cpp : implementation file for organism description dialog
// Copyright 1993 by Harley Davis

#include "stdafx.h"
#include "imogene.h"
#include "imorgdes.h"

#ifdef _DEBUG
#undef THIS_FILE
static char BASED_CODE THIS_FILE[] = __FILE__;
#endif

/////////////////////////////////////////////////////////////////////////////
// CImOrgDescDlg dialog

CImOrgDescDlg::CImOrgDescDlg(CWnd* pParent /*=NULL*/)
	: CDialog(CImOrgDescDlg::IDD, pParent)
{
	//{{AFX_DATA_INIT(CImOrgDescDlg)
	m_lComplexity = 0;
	m_nFitness = 0;
	m_sFormula = "";
	//}}AFX_DATA_INIT
}

void CImOrgDescDlg::DoDataExchange(CDataExchange* pDX)
{
	CDialog::DoDataExchange(pDX);
	//{{AFX_DATA_MAP(CImOrgDescDlg)
	DDX_Text(pDX, IDC_COMPLEXITY, m_lComplexity);
	DDV_MinMaxLong(pDX, m_lComplexity, 0, 32768);
	DDX_Text(pDX, IDC_FITNESS, m_nFitness);
	DDV_MinMaxInt(pDX, m_nFitness, 0, 256);
	DDX_Text(pDX, IDC_FORMULA, m_sFormula);
	DDV_MaxChars(pDX, m_sFormula, 256);
	//}}AFX_DATA_MAP
}

BEGIN_MESSAGE_MAP(CImOrgDescDlg, CDialog)
	//{{AFX_MSG_MAP(CImOrgDescDlg)
		// NOTE: the ClassWizard will add message map macros here
	//}}AFX_MSG_MAP
END_MESSAGE_MAP()

/////////////////////////////////////////////////////////////////////////////
// CImOrgDescDlg message handlers
