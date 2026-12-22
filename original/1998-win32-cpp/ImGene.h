// imgene.h:  Real gene classes
// Copyright 1993 by Harley Davis and Nitsan Seniak (for byte code methods)

class CImAddGene : public CImGene2
{
	protected:
		DECLARE_DYNCREATE(CImAddGene)
	public:
		virtual const char* Name() { return "+"; }
		virtual long Eval(long x, long y, CBitmap* pBitmap);
		virtual Byte GeneByte() { return GN_ADD; };		
};

class CImSubGene : public CImGene2
{
	protected:
		DECLARE_DYNCREATE(CImSubGene)
	public:
		virtual const char* Name() { return "-"; }
		virtual long Eval(long x, long y, CBitmap* pBitmap);
		virtual Byte GeneByte() { return GN_SUB; };
};

class CImMulGene : public CImGene2
{
	protected:
		DECLARE_DYNCREATE(CImMulGene)
	public:
		virtual const char* Name() { return "*"; }
		virtual long Eval(long x, long y, CBitmap* pBitmap);
		virtual Byte GeneByte() { return GN_MUL; };
};

class CImDivGene : public CImGene2
{
	protected:
		DECLARE_DYNCREATE(CImDivGene)
	public:
		virtual const char* Name() { return "/"; }
		virtual long Eval(long x, long y, CBitmap* pBitmap);
		virtual Byte GeneByte() { return GN_DIV; };
};

class CImAndGene : public CImGene2
{
	protected:
		DECLARE_DYNCREATE(CImAndGene)
	public:
		virtual const char* Name() { return "&"; }
		virtual long Eval(long x, long y, CBitmap* pBitmap);
		virtual Byte GeneByte() { return GN_AND; };
};

class CImOrGene : public CImGene2
{
	protected:
		DECLARE_DYNCREATE(CImOrGene)
	public:
		virtual const char* Name() { return "|"; }
		virtual long Eval(long x, long y, CBitmap* pBitmap);
		virtual Byte GeneByte() { return GN_OR; };
};

class CImXorGene : public CImGene2
{
	protected:
		DECLARE_DYNCREATE(CImXorGene)
	public:
		virtual const char* Name() { return "^"; }
		virtual long Eval(long x, long y, CBitmap* pBitmap);
		virtual Byte GeneByte() { return GN_XOR; };
};

class CImXGene : public CImGene0
{
	protected:
		DECLARE_DYNCREATE(CImXGene)
	public:
		virtual const char* Name() { return "x"; }
		virtual long Eval(long x, long, CBitmap* pBitmap) { return x; }
		virtual Byte GeneByte() { return GN_X; };
}; 

class CImYGene : public CImGene0
{
	protected:
		DECLARE_DYNCREATE(CImYGene)
	public:
		virtual const char* Name() { return "y"; }
		virtual long Eval(long, long y, CBitmap*) { return y; }
		virtual Byte GeneByte() { return GN_Y; };
};

class CImRandGene : public CImGene1
{
	protected:
		DECLARE_DYNCREATE(CImRandGene)
	public:
		virtual const char* Name() { return "rand"; }
		virtual long Eval(long, long, CBitmap*);
		virtual Byte GeneByte() { return GN_RAND; };
};

class CImFiltGene : public CImGene1
{
	protected:
		DECLARE_DYNCREATE(CImFiltGene)
		long nCorner, nEdge, nCenter, nSum;
	public:
		virtual const char* Name() { return "filt"; }
		virtual long Eval(long, long, CBitmap*);
		virtual long Complexity();
		CImFiltGene() 
		{

			nCorner = rand()%3; 
			nEdge = rand()%6; 
			nCenter = rand()%10; 
			nSum = nCorner+nEdge+nCenter;
			// TRACE("Made filt: %ld, %ld, %ld: %ld", nCorner, nEdge, nCenter, nSum);
		}
};

class CImMaxGene : public CImGene2
{
	protected:
		DECLARE_DYNCREATE(CImMaxGene)
	public:
		virtual const char* Name() { return "max"; }
		virtual long Eval(long x, long y, CBitmap* pBitmap);
		virtual Byte GeneByte() { return GN_MAX; };
};

class CImMinGene : public CImGene2
{
	protected:
		DECLARE_DYNCREATE(CImMinGene)
	public:
		virtual const char* Name() { return "min"; }
		virtual long Eval(long x, long y, CBitmap* pBitmap);
		virtual Byte GeneByte() { return GN_MIN; };
};

class CImAvgGene : public CImGene2
{
	protected:
		DECLARE_DYNCREATE(CImAvgGene)
	public:
		virtual const char* Name() { return "avg"; }
		virtual long Eval(long x, long y, CBitmap* pBitmap);
		virtual Byte GeneByte() { return GN_AVG; };
};

class CImDistxyGene : public CImGene2
{
	protected:
		DECLARE_DYNCREATE(CImDistxyGene)
		long nX, nY;
		virtual long LocalComplexity() { return 3; }
	public:
		virtual const char* Name() { return "dxy"; }
		virtual long Eval(long, long, CBitmap*);
		CImDistxyGene();             
		virtual Byte GeneByte() { return GN_DISTXY; };
		virtual void Compile(ByteCodeProgram *);
};
 		  	
class CImMdistxyGene : public CImDistxyGene
{
	protected:
		DECLARE_DYNCREATE(CImMdistxyGene)
	public:
		virtual const char* Name() { return "mdxy"; }
		virtual long Eval(long, long, CBitmap*);
		CImMdistxyGene() {};
		virtual Byte GeneByte() { return GN_MDISTXY; }
};

class CImConstGene : public CImGene0
{
	protected:
		DECLARE_DYNCREATE(CImConstGene)
		long m_nConst;
		char* m_sConst;
	public:
		virtual const char* Name() { return (const char*)m_sConst; }
		virtual long Eval(long, long, CBitmap*) { return m_nConst; }
		virtual void CopyData(CImGene* pNewGene);
		virtual Byte GeneByte() { return GN_CONST; };
		virtual void Compile(ByteCodeProgram *);
		CImConstGene();
		~CImConstGene();
};

class CImSinGene : public CImGene1
{
	protected:
		DECLARE_DYNCREATE(CImSinGene)
		virtual long LocalComplexity() { return 2; }
	public:
		virtual const char* Name() { return "sin"; }
		virtual long Eval(long x, long y, CBitmap*);
		virtual Byte GeneByte() { return GN_SIN; };
};

class CImCosGene : public CImGene1
{
	protected:
		DECLARE_DYNCREATE(CImCosGene)
		virtual long LocalComplexity() { return 2; }
	public:
		virtual const char* Name() { return "cos"; }
		virtual long Eval(long x, long y, CBitmap*);
		virtual Byte GeneByte() { return GN_COS; };
};
		  
class CImLnGene : public CImGene1
{
	protected:
		DECLARE_DYNCREATE(CImLnGene)
		virtual long LocalComplexity() { return 2; }
	public:
		virtual const char* Name() { return "ln"; }
		virtual long Eval(long x, long y, CBitmap*);
		virtual Byte GeneByte() { return GN_LN; }
};

class CImNotGene : public CImGene1
{
	protected:
		DECLARE_DYNCREATE(CImNotGene)
	public:
		virtual const char* Name() { return "~"; }
		virtual long Eval(long x, long y, CBitmap*);
		virtual Byte GeneByte() { return GN_NOT; };
};

class CImInvGene : public CImGene1
{
	// Do Pickover's inversion.
	protected:
		DECLARE_DYNCREATE(CImInvGene)
	public:
		virtual const char* Name() { return "inv"; }
		virtual long Eval(long x, long y, CBitmap*);
		virtual Byte GeneByte() { return GN_INV; };
		virtual void Compile(ByteCodeProgram *);
};

class CImPolxGene : public CImGene1
{
	// polar to cartesian, where x is the radius.
	protected:
		DECLARE_DYNCREATE(CImPolxGene)
	public:
		virtual const char* Name() { return "polx"; }
		virtual long Eval(long x, long y, CBitmap*);
}; 

class CImPolyGene : public CImGene1
{
	// polar to cartesian, where y is the radius.
	protected:
		DECLARE_DYNCREATE(CImPolyGene)
	public:
		virtual const char* Name() { return "poly"; }
		virtual long Eval(long x, long y, CBitmap*);
};

class CImCircGene : public CImGene0
{
	protected:
		DECLARE_DYNCREATE(CImCircGene)
		long m_cx, m_cy;	// center of circle
		virtual long LocalComplexity() { return 2; }
	public:
		virtual const char* Name() { return "circ"; }
		virtual long Eval(long x, long y, CBitmap*);
		CImCircGene() { m_cx = rand()%lResultMax; m_cy = rand()%lResultMax; }
		virtual Byte GeneByte() { return GN_CIRC; }
		virtual void Compile(ByteCodeProgram *);
};
 			  
class CImManhGene : public CImCircGene
{
	protected:
		DECLARE_DYNCREATE(CImManhGene)
	public:
		virtual const char* Name() { return "manh"; }
		virtual long Eval(long x, long y, CBitmap*);
		CImManhGene() {};
		virtual Byte GeneByte() { return GN_MANH; }
};
				  
class CImBitmapGene : public CImGene0
{
	protected:
		DECLARE_DYNCREATE(CImBitmapGene)
		const char *m_sFile;
		long m_nWidth;
		long m_nHeight;
		HANDLE m_pBits;
	public:
		virtual const char* Name() { return m_sFile; }
		virtual long Eval(long x, long y, CBitmap*);
		virtual Byte GeneByte() { return GN_BITMAP; }
		virtual void Compile(ByteCodeProgram*);
		virtual void CreateRandom(CImEvolution*, int);
		virtual ~CImBitmapGene();
};

class CImAtanGene : public CImGene1
{
	protected:
		DECLARE_DYNCREATE(CImAtanGene)
		virtual long LocalComplexity() { return 2; }
	public:
		virtual const char* Name() { return "atan"; }
		virtual long Eval(long x, long y, CBitmap*);
};

class CImRandRangeGene : public CImGene2
{
	protected:
		DECLARE_DYNCREATE(CImRandRangeGene)
	public:
		virtual const char* Name() { return "rndr"; }
		virtual long Eval(long x, long y, CBitmap*);
		virtual Byte GeneByte() { return GN_RAND_RANGE; };
};

class CImPolarGene : public CImGene1
{
	protected:
		DECLARE_DYNCREATE(CImPolarGene)
		long m_dx, m_dy; 	// center point
		int m_bRhoX;     	// treat rho as new x, or as new y?
	public:
		virtual const char* Name() { return "polar"; }
		virtual long Eval(long x, long y, CBitmap*);
		virtual void Compile(ByteCodeProgram *);
		CImPolarGene();
};
