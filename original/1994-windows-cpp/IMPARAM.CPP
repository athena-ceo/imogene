// imparam.cpp : implementation file for Set Parameters dialog
// Copyright 1993 by Harley Davis

#include "stdafx.h"
#include "imogene.h"
#include "imparam.h"

#ifdef _DEBUG
#undef THIS_FILE
static char BASED_CODE THIS_FILE[] = __FILE__;
#endif

/////////////////////////////////////////////////////////////////////////////
// CImParameters dialog

CImParameters::CImParameters(CWnd* pParent /*=NULL*/)
	: CDialog(CImParameters::IDD, pParent)
{
	//{{AFX_DATA_INIT(CImParameters)
	m_nCrossoverPct = 80;
	m_nMutationPct = 50;
	m_nMaxCom = 0;
	//}}AFX_DATA_INIT
}

void CImParameters::DoDataExchange(CDataExchange* pDX)
{
	CDialog::DoDataExchange(pDX);
	//{{AFX_DATA_MAP(CImParameters)
	DDX_Text(pDX, IDC_CROSSOVER_PCT, m_nCrossoverPct);
	DDV_MinMaxInt(pDX, m_nCrossoverPct, 0, 100);
	DDX_Text(pDX, IDC_MUTATION_PCT, m_nMutationPct);
	DDV_MinMaxInt(pDX, m_nMutationPct, 0, 100);
	DDX_Text(pDX, IDC_MAX_COM, m_nMaxCom);
	DDV_MinMaxInt(pDX, m_nMaxCom, 1, 10000);
	//}}AFX_DATA_MAP
}

BEGIN_MESSAGE_MAP(CImParameters, CDialog)
	//{{AFX_MSG_MAP(CImParameters)
		// NOTE: the ClassWizard will add message map macros here
	//}}AFX_MSG_MAP
END_MESSAGE_MAP()

/////////////////////////////////////////////////////////////////////////////
// CImParameters message handlers
