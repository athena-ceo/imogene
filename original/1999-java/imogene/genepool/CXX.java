/********
 CXX: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class CXX extends imogene.TerminalGenome {

    private int _rk;

    public CXX() {
        _rk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = _rk;
        result[1] = x;
        result[2] = x;
    }

    public void copyFrom(Genome oldGene) {
        CXX og = (CXX)oldGene;
        _rk = og._rk;
    }

    public String toString() {
        return "#<CXX" + " " + _rk + ">";
    }
}
