/**
* Got this formula from http://www.cs.rit.edu/~ncs/color/t_convert.html
**/

package imogene.genepool;

import imogene.*;

public class RGBToHSV extends imogene.NonterminalGenome
{
    public void eval(int result[], int x, int y) {
        getArg(0).eval(result, x, y);
        int r = result[0];
        int g = result[1];
        int b = result[2];
        int min = Math.min(r, Math.min(g, b));
	    int max = Math.max(r, Math.max(g, b));
	    int v = max;				// v
	    int s = 0;
	    int h = -1;
	    int delta = max - min;
	    if( max == 0 ) {
		    // r = g = b = 0		// s = 0, v is undefined
		    s = 0;
		    h = -1;
	    } else {
		    s = (int)((double)delta / (double)max);		// s
 	        if( r == max ) {
		        h = (int)((double)( g - b ) / (double)delta);		// between yellow & magenta
	        } else if (g == max) {
		        h = 2 + (int)((double)( b - r ) / (double)delta);	// between cyan & yellow
	        } else {
		        h = 4 + (int)((double)( r - g ) / (double)delta);	// between magenta & cyan
		    }
	        h *= 60;				// degrees
	        if( h < 0 ) {
		        h = (h+360) % Population.MAXRES;
		    }
		}
		result[0] = h;
		result[1] = s;
		result[2] = v;
	}
	
	public String toString() {
	    return "#<RGBToHSV " + getArg(0).toString() + ">";
	}
	
    public int chooseNArgs()
    {
        return 1;
    }
	
}
