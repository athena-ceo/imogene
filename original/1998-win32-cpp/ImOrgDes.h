// imorgdes.h : header file
// Copyright 1993 by Harley Davis

/////////////////////////////////////////////////////////////////////////////
// CImOrgDescDlg dialog

class CImOrgDescDlg : public CDialog
{
// Construction
public:
	CImOrgDescDlg(CWnd* pParent = NULL);	// standard constructor

// Dialog Data
	//{{AFX_DATA(CImOrgDescDlg)
	enum { IDD = IDD_ORG_DESC };
	long	m_lComplexity;
	int		m_nFitness;
	CString	m_sFormula;
	//}}AFX_DATA

// Implementation
protected:
	virtual void DoDataExchange(CDataExchange* pDX);	// DDX/DDV support

	// Generated message map functions
	//{{AFX_MSG(CImOrgDescDlg)
		// NOTE: the ClassWizard will add member functions here
	//}}AFX_MSG
	DECLARE_MESSAGE_MAP()
};
