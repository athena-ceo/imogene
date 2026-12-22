// imshowge.h : header file for Show Generation dialog
// Copyright 1993 by Harley Davis

/////////////////////////////////////////////////////////////////////////////
// CImShowGenDlg dialog

class CImShowGenDlg : public CDialog
{
protected:
	int m_nMaxGen;	// the maximum generation allowed.
	
// Construction
public:
	CImShowGenDlg(CWnd* pParent = NULL);	// standard constructor
	void SetMaxGen(int nMaxGen) { m_nMaxGen = nMaxGen; }

// Dialog Data
	//{{AFX_DATA(CImShowGenDlg)
	enum { IDD = IDD_SHOW_GEN_N };
	int		m_nGen;
	//}}AFX_DATA

// Implementation
protected:

	virtual void DoDataExchange(CDataExchange* pDX);	// DDX/DDV support

	// Generated message map functions
	//{{AFX_MSG(CImShowGenDlg)
		// NOTE: the ClassWizard will add member functions here
	//}}AFX_MSG
	DECLARE_MESSAGE_MAP()
};
