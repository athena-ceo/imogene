// imogene.h : main header file for the IMOGENE application
// Copyright 1993 by Harley Davis

#ifndef __AFXWIN_H__
	#error include 'stdafx.h' before including this file for PCH
#endif

#include "resource.h"		// main symbols

/////////////////////////////////////////////////////////////////////////////
// CImApp:
// See imogene.cpp for the implementation of this class
//

class CImApp : public CWinApp
{
public:
	CImApp();
	~CImApp();
	
// fields
	BOOL m_bComputing;	// are we computing a generation?
	
// Overrides
	virtual BOOL InitInstance();

// Implementation

	//{{AFX_MSG(CImApp)
	afx_msg void OnAppAbout();
	afx_msg void OnFileNew();
	afx_msg void OnHelpIndex();
	afx_msg void OnHelpUsing();
	//}}AFX_MSG
	DECLARE_MESSAGE_MAP()

};

extern CImApp* pTheApp;


/////////////////////////////////////////////////////////////////////////////
