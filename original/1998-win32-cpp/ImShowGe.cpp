// imshowge.cpp : implementation file for Show Generation dialog
// Copyright 1993 by Harley Davis

#include "stdafx.h"
#include "imogene.h"
#include "imshowge.h"

#ifdef _DEBUG
#undef THIS_FILE
static char BASED_CODE THIS_FILE[] = __FILE__;
#endif

/////////////////////////////////////////////////////////////////////////////
// CImShowGenDlg dialog

CImShowGenDlg::CImShowGenDlg(CWnd* pParent /*=NULL*/)
	: CDialog(CImShowGenDlg::IDD, pParent)
{
	//{{AFX_DATA_INIT(CImShowGenDlg)
	m_nGen = 0;
	//}}AFX_DATA_INIT
}

void CImShowGenDlg::DoDataExchange(CDataExchange* pDX)
{
	CDialog::DoDataExchange(pDX);
	//{{AFX_DATA_MAP(CImShowGenDlg)
	DDX_Text(pDX, IDC_WHICH_GEN, m_nGen);
	//}}AFX_DATA_MAP
	DDV_MinMaxInt(pDX, m_nGen, 0, m_nMaxGen);
}

BEGIN_MESSAGE_MAP(CImShowGenDlg, CDialog)
	//{{AFX_MSG_MAP(CImShowGenDlg)
		// NOTE: the ClassWizard will add message map macros here
	//}}AFX_MSG_MAP
END_MESSAGE_MAP()

/////////////////////////////////////////////////////////////////////////////
// CImShowGenDlg message handlers
