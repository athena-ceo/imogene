/********
 CCX: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class CCX extends imogene.TerminalGenome {

    private int _rk;
    private int _gk;

    public CCX() {
        _rk = (int)(Math.random() * Population.MAXRES);
        _gk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = _rk;
        result[1] = _gk;
        result[2] = x;
    }

    public void copyFrom(Genome oldGene) {
        CCX og = (CCX)oldGene;
        _rk = og._rk;
        _gk = og._gk;
    }

    public String toString() {
        return "#<CCX" + " " + _rk + " " + _gk + ">";
    }
}
