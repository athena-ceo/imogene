/********
 CYX: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class CYX extends imogene.TerminalGenome {

    private int _rk;

    public CYX() {
        _rk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = _rk;
        result[1] = y;
        result[2] = x;
    }

    public void copyFrom(Genome oldGene) {
        CYX og = (CYX)oldGene;
        _rk = og._rk;
    }

    public String toString() {
        return "#<CYX" + " " + _rk + ">";
    }
}
