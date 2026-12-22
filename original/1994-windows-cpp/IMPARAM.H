// imparam.h : header file for Set Parameters dialog
// Copyright 1993 by Harley Davis

/////////////////////////////////////////////////////////////////////////////
// CImParameters dialog

class CImParameters : public CDialog
{
// Construction
public:
	CImParameters(CWnd* pParent = NULL);	// standard constructor

// Dialog Data
	//{{AFX_DATA(CImParameters)
	enum { IDD = IDD_PARAMETERS };
	int		m_nCrossoverPct;
	int		m_nMutationPct;
	int		m_nMaxCom;
	//}}AFX_DATA

// Implementation
protected:
	virtual void DoDataExchange(CDataExchange* pDX);	// DDX/DDV support

	// Generated message map functions
	//{{AFX_MSG(CImParameters)
		// NOTE: the ClassWizard will add member functions here
	//}}AFX_MSG
	DECLARE_MESSAGE_MAP()
};
