// imgene.h:  Real gene classes
// Copyright 1993 by Harley Davis and Nitsan Seniak (for byte code methods)

#define BC_ADD                                    \
  {                                               \
    long arg2 = StackPop(sp);                     \
    StackSet(sp, lEvResult(StackTop(sp) + arg2)); \
	  break;                                        \
  }

#define BC_SUB                                    \
  {                                               \
    long arg2 = StackPop(sp);                     \
    StackSet(sp, labs(StackTop(sp) - arg2));      \
    break;                                        \
  }

#define BC_MUL                            \
  {                                       \
    long arg2 = StackPop(sp);             \
   	long arg1 = StackTop(sp);             \
	 	StackSet(sp, lEvResult(arg1 * arg2)); \
	 	break;                                \
  }

#define BC_DIV                                  \
  {                                             \
    long arg2 = StackPop(sp)+1;                 \
    long arg1 = StackTop(sp)+1;									\
    if (arg1 < arg2)                            \
      StackSet(sp, (arg1*lResultMax_1)/arg2);   \
    else                                        \
      StackSet(sp, (arg2*lResultMax_1)/arg1);   \
    break;                                      \
  }

#define BC_AND                            \
  {                                       \
    long arg2 = StackPop(sp);             \
    StackSet(sp, (StackTop(sp) & arg2));	\
    break;                                \
  }                                       

#define BC_OR                             \
  {                                       \
    long arg2 = StackPop(sp);             \
    StackSet(sp, (StackTop(sp) | arg2));  \
    break;                                \
  }

#define BC_XOR                            \
  {                                       \
    long arg2 = StackPop(sp);             \
    StackSet(sp, (StackTop(sp) ^ arg2));  \
    break;                                \
  }

#define BC_X            \
  {                     \
    StackPush(sp, x);   \
    break;              \
  }

#define BC_Y            \
  {                     \
    StackPush(sp, y);   \
	  break;              \
  }

#define BC_RAND                             \
  {                                         \
    long arg = StackTop(sp);                \
  	long r = (rand() % 200) - 100;          \
  	StackSet(sp, lEvResult(labs(arg+r)));   \
  	break;                                  \
  }

#define BC_MAX                                \
  {                                           \
    long arg2 = StackPop(sp);                 \
    long arg1 = StackTop(sp);                 \
    StackSet(sp, arg1 > arg2 ? arg1 : arg2);  \
    break;                                    \
  }

#define BC_MIN                                \
  {                                           \
    long arg2 = StackPop(sp);                 \
    long arg1 = StackTop(sp);                 \
    StackSet(sp, arg1 < arg2 ? arg1 : arg2);  \
    break;                                    \
  }

#define BC_AVG                              \
  {                                         \
    long arg2 = StackPop(sp);               \
	  StackSet(sp, (arg2 + StackTop(sp))/2);  \
	  break;                                  \
  }

#define BC_DISTXY                               \
  {                                             \
    long nx = ByteCodeData(pCurByte);			      \
		long ny = ByteCodeData(pCurByte);         	\
		long dy = StackPop(sp) - ny;              	\
		long dx = StackTop(sp) - nx;              	\
		double dist = sqrt(double(dx*dx + dy*dy)); 	\
		StackSet(sp, lEvResult(long(dist)));        \
		break;                                      \
  }
				  	
#define BC_MDISTXY                        \
  {                                       \
    long nx = ByteCodeData(pCurByte);			\
		long ny = ByteCodeData(pCurByte);     \
		long dy = labs(StackPop(sp) - ny);    \
		long dx = labs(StackTop(sp) - nx);    \
		StackSet(sp, (dx+dy)/2); 			      	\
		break;                                \
  }

#define BC_CONST                            \
  {                                         \
    StackPush(sp, ByteCodeData(pCurByte));  \
	 	break;                                  \
  }

#define BC_SIN                          \
  {                                     \
    StackSet(sp, lsin(StackTop(sp)));   \
    break;                              \
  }
				  
#define BC_COS                          \
  {                                     \
    StackSet(sp, lcos(StackTop(sp)));   \
    break;                              \
  }

#define BC_LN                           \
  {                                     \
    StackSet(sp, lln(StackTop(sp)));    \
    break;                              \
  }

#define BC_NOT                          \
  {                                     \
    StackSet(sp, labs(~StackTop(sp)));	\
	  break;                              \
  }

#define BC_INV                                      \
  {                                                 \
    StackPush(sp, x);                              	\
	  StackPush(sp, y);                               \
	  double x2 = dScale(double(x), dResultMax, 2.0); \
	  double y2 = dScale(double(y), dResultMax, 2.0); \
	  double xy = (x2*x2) + (y2*y2);              		\
    if(xy != 0)                              			  \
    {                                      			    \
      if(x2<xy)                                 		\
        x = long(x2*dResultMax/xy);             		\
      else                                          \
        x = long(xy*dResultMax/x2);                 \
                                                    \
      if(y2<xy)                                  		\
        y = long(y2*dResultMax/xy);         			  \
      else                                  			  \
        y = long(xy*dResultMax/y2);         			  \
    }                                               \
		break;                                          \
  }

#define BC_CIRC                             \
  {                                         \
    long nx = ByteCodeData(pCurByte);				\
		long ny = ByteCodeData(pCurByte);       \
		double dy = double(y - ny);             \
		double dx = double(x - nx);             \
		double dist = hypot(dx, dy);  				  \
		StackPush(sp, lEvResult(long(dist)));  	\
		break;                                  \
  }

#define BC_MANH                               \
  {                                           \
    long nx = ByteCodeData(pCurByte);				  \
		long ny = ByteCodeData(pCurByte);         \
		StackPush(sp, (labs(y-ny)+labs(x-nx))/2); \
		break;                                    \
  }
 
#define BC_BITMAP                                                   \
  {                                                                 \
    long nw = ByteCodeData(pCurByte);                               \
    long nh = ByteCodeData(pCurByte);                               \
		HANDLE pBits = (HANDLE)ByteCodeData(pCurByte);                  \
		LPSTR bits = (LPSTR)GlobalLock(pBits);                          \
		StackPush(sp, bits[((x*nw)/lResultMax)+ ((y*nh)/lResultMax)]);  \
 		GlobalUnlock(pBits);                                            \
 		break;                                                          \
  } 

#define BC_RAND_RANGE                       \
  {                                         \
    long arg2 = StackPop(sp);               \
		long arg1 = StackTop(sp);               \
 		if (arg1 == arg2)                       \
      StackSet(sp, arg1);                   \
 		else                                    \
    {                                       \
      long min = arg1 < arg2 ? arg1 : arg2; \
	 	  long max = arg1 < arg2 ? arg2 : arg1; \
	 	  StackSet(sp, min+(rand()%(max-min))); \
    }                                       \
 		break;                                  \
  }

#define BC_POLAR_1                                \
  {                                               \
    StackPush(sp, x);								              \
		StackPush(sp, y);                   			    \
		double dx = double(x-ByteCodeData(pCurByte));	\
		double dy = double(y-ByteCodeData(pCurByte)); \
		double rho = hypot(dx, dy);                   \
		double theta = asin(dy/rho)+(pi/2); 			    \
		x = long(rho)*lMaxDist/lResultMax;            \
		y = long((theta * dResultMax)/pi);           	\
		break;                                        \
  }
				  	
#define BC_POLAR_2                                \
  {                                               \
    StackPush(sp, x);                           	\
		StackPush(sp, y);                            	\
		double dx = double(x-ByteCodeData(pCurByte)); \
	 	double dy = double(y-ByteCodeData(pCurByte)); \
		double rho = hypot(dx, dy);                  	\
	 	double theta = asin(dy/rho)+(pi/2);       		\
   	y = long(rho)*lMaxDist/lResultMax;         		\
  	x = long((theta * dResultMax)/pi);         		\
	  break;                                        \
  }
