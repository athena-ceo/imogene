/********
 CCY: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class CCY extends imogene.TerminalGenome {

    private int _rk;
    private int _gk;

    public CCY() {
        _rk = (int)(Math.random() * Population.MAXRES);
        _gk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = _rk;
        result[1] = _gk;
        result[2] = y;
    }

    public void copyFrom(Genome oldGene) {
        CCY og = (CCY)oldGene;
        _rk = og._rk;
        _gk = og._gk;
    }

    public String toString() {
        return "#<CCY" + " " + _rk + " " + _gk + ">";
    }
}
